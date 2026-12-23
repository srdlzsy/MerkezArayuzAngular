import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import type { MonitoringOverviewDto } from '@interfaces';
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
  chooseTab(tab: 'workers' | 'safeWrites' | 'incidents'): void {
    this.setTab(tab);
  }
}

describe('Database monitoring refresh', () => {
  let api: jasmine.SpyObj<AyarIslemleriService>;
  let component: MonitorHarness;
  const response = (): MonitoringOverviewDto =>
    ({
      generatedAtUtc: new Date().toISOString(),
      overallStatus: 'healthy',
      workers: { generatedAtUtc: new Date().toISOString(), overallStatus: 'healthy', workers: [] },
      liveDatabase: {
        thresholds: { refreshSeconds: 20 },
        requests: [],
        blocking: [],
        openTransactions: [],
        recommendations: [],
      },
      safeWrites: {},
      incidents: {},
    }) as unknown as MonitoringOverviewDto;

  beforeEach(() => {
    api = jasmine.createSpyObj<AyarIslemleriService>('api', [
      'getDatabaseMonitoringOverview',
      'getWorkerMonitoringSnapshot',
      'getSafeWriteMonitoringItems',
      'getDatabaseMonitoringIncidents',
    ]);
    api.getDatabaseMonitoringOverview.and.callFake(() => of(response()));
    api.getWorkerMonitoringSnapshot.and.returnValue(of(response().workers));
    api.getSafeWriteMonitoringItems.and.returnValue(of([]));
    api.getDatabaseMonitoringIncidents.and.returnValue(of([]));
    TestBed.configureTestingModule({
      providers: [
        { provide: AyarIslemleriService, useValue: api },
        {
          provide: AuthService,
          useValue: {
            currentUser: () => ({
              permissions: [
                'ayar-islemleri.veritabani-izleme.list',
                'ayar-islemleri.veritabani-izleme.detail',
              ],
            }),
            getTaskPermissionCodes: () => [],
          },
        },
        { provide: AppConfirmDialogService, useValue: {} },
      ],
    });
    component = TestBed.runInInjectionContext(() => new MonitorHarness());
  });

  afterEach(() => TestBed.resetTestingModule());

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
