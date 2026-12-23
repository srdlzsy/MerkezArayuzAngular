import { TestBed, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import type { DatabaseActiveRequestDto, DatabaseOpenTransactionDto, MonitoringOverviewDto } from '@interfaces';
import { AyarIslemleriService } from '../../../../../core/api/module-services/ayar-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { VeritabaniIzlemeListComponent } from './veritabani-izleme-list.component';

class MonitorHarness extends VeritabaniIzlemeListComponent {
  readonly stale = this.monitoringIsStale;
  readonly overview = this.monitoringOverview;
  readonly error = this.refreshError;
  readonly visibleWorkers = this.filteredWorkers;
  readonly search = this.workerSearch;
  readonly filterForm = this.safeWriteFilterForm;
  readonly selected = this.selectedSession;
  readonly canTerminateCurrent = this.canTerminateSelected;
  readonly reasonForm = this.terminateForm;
  readonly rollbackId = this.rollbackSessionId;
  chooseRequest(request: DatabaseActiveRequestDto): void { this.selectRequest(request); }
  reload(): void { this.refresh(); }
  terminate(): Promise<void> { return this.terminateSelectedSession(); }
  chooseTab(tab: 'workers' | 'safeWrites' | 'incidents'): void {
    this.setTab(tab);
  }
}

describe('Database monitoring refresh', () => {
  let api: jasmine.SpyObj<AyarIslemleriService>;
  let component: MonitorHarness;
  let confirmDialog: jasmine.SpyObj<AppConfirmDialogService>;
  const request = {
    sessionId: 77, loginTime: '2026-12-23T10:00:00', hostProcessId: 1234,
    loginName: 'TEST', hostName: 'TEST', programName: 'TEST', databaseName: 'TEST_DB',
    sqlText: 'SELECT ORIGINAL', severity: 'warning', recommendation: 'Test', canTerminate: true,
  } as DatabaseActiveRequestDto;
  const response = (): MonitoringOverviewDto =>
    ({
      generatedAtUtc: new Date().toISOString(),
      overallStatus: 'healthy',
      overallStatusName: 'Normal',
      headline: 'Test monitoring overview',
      database: { status: 'healthy', activeRequestCount: 0, blockedRequestCount: 0,
        longRunningRequestCount: 0, openTransactionCount: 0 },
      workers: { generatedAtUtc: new Date().toISOString(), overallStatus: 'healthy', workers: [] },
      liveDatabase: {
        generatedAtUtc: new Date().toISOString(), serverName: 'TEST', databaseName: 'TEST_DB',
        overallStatus: 'healthy', activeRequestCount: 0, blockedRequestCount: 0,
        rootBlockerCount: 0, longRunningRequestCount: 0, openTransactionCount: 0,
        thresholds: { refreshSeconds: 20 },
        requests: [],
        blocking: [],
        openTransactions: [],
        recommendations: [],
      },
      safeWrites: { windowHours: 24, processingCount: 0, staleProcessingCount: 0,
        retryableFailureCount: 0, manualReviewCount: 0, unclassifiedFailureCount: 0, completedCount: 0 },
      incidents: { openCount: 0, criticalCount: 0, warningCount: 0, lastSeenAtUtc: null },
    }) as unknown as MonitoringOverviewDto;

  beforeEach(() => {
    api = jasmine.createSpyObj<AyarIslemleriService>('api', [
      'getDatabaseMonitoringOverview',
      'getWorkerMonitoringSnapshot',
      'getSafeWriteMonitoringItems',
      'getDatabaseMonitoringIncidents',
      'terminateDatabaseSession',
    ]);
    api.getDatabaseMonitoringOverview.and.callFake(() => of(response()));
    api.getWorkerMonitoringSnapshot.and.returnValue(of(response().workers));
    api.getSafeWriteMonitoringItems.and.returnValue(of([]));
    api.getDatabaseMonitoringIncidents.and.returnValue(of([]));
    confirmDialog = jasmine.createSpyObj<AppConfirmDialogService>('confirmDialog', ['confirm']);
    confirmDialog.confirm.and.resolveTo(true);
    TestBed.configureTestingModule({
      imports: [VeritabaniIzlemeListComponent],
      providers: [
        { provide: AyarIslemleriService, useValue: api },
        {
          provide: AuthService,
          useValue: {
            currentUser: () => ({
              permissions: [
                'ayar-islemleri.veritabani-izleme.list',
                'ayar-islemleri.veritabani-izleme.detail',
                'ayar-islemleri.veritabani-izleme.terminate-session',
              ],
            }),
            getTaskPermissionCodes: () => [],
          },
        },
        { provide: AppConfirmDialogService, useValue: confirmDialog },
      ],
    });
    component = TestBed.runInInjectionContext(() => new MonitorHarness());
  });

  afterEach(() => TestBed.resetTestingModule());

  function overviewWithSession(item = request): MonitoringOverviewDto {
    const overview = response();
    overview.liveDatabase.requests = [item];
    overview.liveDatabase.activeRequestCount = 1;
    overview.database.activeRequestCount = 1;
    return overview;
  }

  it('clears a disappeared session and its reason while retaining the rollback target', fakeAsync(() => {
    api.getDatabaseMonitoringOverview.and.returnValue(of(overviewWithSession()));
    component.ngOnInit();
    tick(0);
    component.chooseRequest(request);
    component.reasonForm.controls.reason.setValue('A sufficiently long review reason');
    expect(component.canTerminateCurrent()).toBeTrue();
    api.getDatabaseMonitoringOverview.and.returnValue(of(response()));
    component.reload();
    expect(component.selected()).toBeNull();
    expect(component.canTerminateCurrent()).toBeFalse();
    expect(component.reasonForm.controls.reason.value).toBe('');
    expect(component.rollbackId()).toBe(77);
    TestBed.resetTestingModule();
  }));

  it('keeps rollback controls available after the selected live session disappears', fakeAsync(() => {
    api.getDatabaseMonitoringOverview.and.returnValue(of(overviewWithSession()));
    const fixture = TestBed.createComponent(VeritabaniIzlemeListComponent);
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    (fixture.nativeElement.querySelectorAll('.tab-pill')[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.active-request-table tbody tr') as HTMLElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.terminate-form')).not.toBeNull();
    api.getDatabaseMonitoringOverview.and.returnValue(of(response()));
    (fixture.nativeElement.querySelector('.action-button-refresh') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.terminate-form')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('SELECT ORIGINAL');
    const rollback = fixture.nativeElement.querySelector('.session-panel button[title*="SPID 77"]') as HTMLButtonElement;
    expect(rollback).not.toBeNull();
    expect(rollback.disabled).toBeFalse();
    fixture.destroy();
    TestBed.resetTestingModule();
  }));

  it('invalidates the selection when the same SPID belongs to a new login', fakeAsync(() => {
    api.getDatabaseMonitoringOverview.and.returnValue(of(overviewWithSession()));
    component.ngOnInit();
    tick(0);
    component.chooseRequest(request);
    api.getDatabaseMonitoringOverview.and.returnValue(of(overviewWithSession({
      ...request, loginTime: '2026-12-23T11:00:00', sqlText: 'SELECT NEW_SESSION',
    })));
    component.reload();
    expect(component.selected()).toBeNull();
    expect(component.canTerminateCurrent()).toBeFalse();
    TestBed.resetTestingModule();
  }));

  it('updates the same live session without clearing the entered reason', fakeAsync(() => {
    api.getDatabaseMonitoringOverview.and.returnValue(of(overviewWithSession()));
    component.ngOnInit();
    tick(0);
    component.chooseRequest(request);
    component.reasonForm.controls.reason.setValue('Retain this review reason');
    api.getDatabaseMonitoringOverview.and.returnValue(of(overviewWithSession({
      ...request, sqlText: 'SELECT UPDATED', canTerminate: false,
    })));
    component.reload();
    expect(component.selected()?.sqlText).toBe('SELECT UPDATED');
    expect(component.canTerminateCurrent()).toBeFalse();
    expect(component.reasonForm.controls.reason.value).toBe('Retain this review reason');
    TestBed.resetTestingModule();
  }));

  it('retains a selected session that still has an open transaction', fakeAsync(() => {
    api.getDatabaseMonitoringOverview.and.returnValue(of(overviewWithSession()));
    component.ngOnInit();
    tick(0);
    component.chooseRequest(request);
    const overview = response();
    overview.liveDatabase.openTransactions = [{ ...request, lastSqlText: 'UPDATE STILL_OPEN' } as unknown as DatabaseOpenTransactionDto];
    api.getDatabaseMonitoringOverview.and.returnValue(of(overview));
    component.reload();
    expect(component.selected()?.sqlText).toBe('UPDATE STILL_OPEN');
    expect(component.canTerminateCurrent()).toBeTrue();
    TestBed.resetTestingModule();
  }));

  it('does not terminate a session that disappears while confirmation is open', fakeAsync(() => {
    api.getDatabaseMonitoringOverview.and.returnValue(of(overviewWithSession()));
    component.ngOnInit();
    tick(0);
    component.chooseRequest(request);
    component.reasonForm.controls.reason.setValue('A sufficiently long review reason');
    let confirm!: (value: boolean) => void;
    confirmDialog.confirm.and.returnValue(new Promise(resolve => { confirm = resolve; }));
    component.terminate();
    api.getDatabaseMonitoringOverview.and.returnValue(of(response()));
    component.reload();
    confirm(true);
    flushMicrotasks();
    expect(api.terminateDatabaseSession).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
  }));

  it('uses the API refresh interval and does not overlap pending requests', fakeAsync(() => {
    component.ngOnInit();
    tick(0);
    expect(api.getDatabaseMonitoringOverview).toHaveBeenCalledTimes(1);
    tick(19000);
    expect(api.getDatabaseMonitoringOverview).toHaveBeenCalledTimes(1);
    const pending = new Subject<MonitoringOverviewDto>();
    api.getDatabaseMonitoringOverview.and.returnValue(pending);
    tick(1000);
    expect(api.getDatabaseMonitoringOverview).toHaveBeenCalledTimes(2);
    tick(60000);
    expect(api.getDatabaseMonitoringOverview).toHaveBeenCalledTimes(2);
    expect(component.stale()).toBeTrue();
    pending.next(response());
    pending.complete();
    expect(component.stale()).toBeFalse();
    TestBed.resetTestingModule();
  }));

  it('marks retained healthy data as stale after an automatic refresh failure', fakeAsync(() => {
    component.ngOnInit();
    tick(0);
    api.getDatabaseMonitoringOverview.and.returnValue(throwError(() => new Error('Baglanti yok')));
    tick(20000);
    expect(component.overview()?.overallStatus).toBe('healthy');
    expect(component.stale()).toBeTrue();
    expect(component.error()).toContain('Baglanti yok');
    api.getDatabaseMonitoringOverview.and.callFake(() => of(response()));
    tick(20000);
    expect(component.stale()).toBeFalse();
    TestBed.resetTestingModule();
  }));

  it('refreshes the active list but does not auto-apply edited safe-write filters', fakeAsync(() => {
    component.ngOnInit();
    tick(0);
    component.chooseTab('safeWrites');
    expect(api.getSafeWriteMonitoringItems).toHaveBeenCalledTimes(1);
    tick(20000);
    expect(api.getSafeWriteMonitoringItems).toHaveBeenCalledTimes(2);
    component.filterForm.markAsDirty();
    tick(20000);
    expect(api.getSafeWriteMonitoringItems).toHaveBeenCalledTimes(2);
    component.chooseTab('incidents');
    tick(20000);
    expect(api.getDatabaseMonitoringIncidents).toHaveBeenCalledTimes(2);
    TestBed.resetTestingModule();
  }));
});
