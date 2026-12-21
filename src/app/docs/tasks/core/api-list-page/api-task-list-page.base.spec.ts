import { Dialog } from '@angular/cdk/dialog';
import { Component, signal } from '@angular/core';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Subject, delay, finalize, of, throwError } from 'rxjs';
import type { Observable } from 'rxjs';

import { AuthService } from '../../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { DocsContentPage } from '../../../models/docs.models';
import { ApiTaskListPageBase } from './api-task-list-page.base';
import { SafeCreateRecoveryService } from '../safe-create-recovery.service';

interface TestRow {
  seri?: string;
  sira?: number;
  durumu?: string | null;
}

@Component({
  standalone: true,
  template: ''
})
class DummyDialogComponent {}

@Component({
  standalone: true,
  template: ''
})
class TestListPageComponent extends ApiTaskListPageBase<TestRow> {
  protected readonly page: DocsContentPage = {
    id: 'test-task',
    title: 'Test Task',
    subtitle: 'Test page',
    baseRouteOrFile: '/api/test-task',
    highlights: [],
    listTitle: 'Test',
    items: []
  };
  protected readonly tableColumns = [{ key: 'seri', label: 'Seri' }] as const;
  protected readonly detailComponent = DummyDialogComponent;
  protected readonly createComponent = DummyDialogComponent;
  protected override readonly unknownStatusLabel = 'Bilinmiyor';
  readonly responses: Observable<TestRow[]>[] = [];

  protected override fetchRows(): Observable<TestRow[]> {
    return this.responses.shift() ?? throwError(() => new Error('Response tanimlanmadi'));
  }

}

@Component({
  standalone: true,
  template: ''
})
class CustomDateListPageComponent extends TestListPageComponent {
  protected override getInitialStartDate(): string {
    return '2026-03-15';
  }
}

describe('ApiTaskListPageBase', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [TestListPageComponent, CustomDateListPageComponent],
      providers: [
        {
          provide: Dialog,
          useValue: {
            open: jasmine.createSpy('open').and.returnValue({
              closed: of(undefined)
            })
          }
        },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({
              depoNo: 110,
              depoIsmi: 'Test Depo',
              permissions: [],
              sorumluluklar: []
            })
          }
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap({})
            }
          }
        },
        {
          provide: SafeCreateRecoveryService,
          useValue: {
            getOperationCode: () => null,
            recover: () => null
          }
        }
      ]
    });
  });

  it('loads rows on init and computes request metadata', () => {
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;

    component.responses.push(of([{ seri: 'A', sira: 1, durumu: 'Hazir' }]));
    fixture.detectChanges();

    expect(component.rows()).toEqual([{ seri: 'A', sira: 1, durumu: 'Hazir' }]);
    expect(component.totalCount()).toBe(1);
    expect(component.requestPath()).toContain('/api/test-task?StartDate=');
  });

  it('keeps the print scope bound to loaded rows until new filters have actually loaded', () => {
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;
    component.responses.push(of([{ seri: 'OLD', sira: 1 }]), of([{ seri: 'NEW', sira: 2 }]));
    fixture.detectChanges();
    const loaded = component.loadedQueryLabel();
    component.updateStartDate(component.getRelativeDate(-6));
    component.updateAdminWarehouseNo('120');
    expect(component.hasUnappliedQuery()).toBeTrue();
    expect(component.loadedQueryLabel()).toBe(loaded);
    expect(component.rows()[0].seri).toBe('OLD');
    component.loadRows();
    expect(component.hasUnappliedQuery()).toBeFalse();
    expect(component.loadedQueryLabel()).toContain(component.getRelativeDate(-6));
    expect(component.rows()[0].seri).toBe('NEW');
  });

  it('persists the requested filter snapshot rather than edits made during a slow request', () => {
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;
    const pending = new Subject<TestRow[]>();
    component.responses.push(of([]), pending);
    fixture.detectChanges();
    component.applyDatePreset('last7');
    const requestedDate = component.startDate();
    component.updateStartDate(component.getRelativeDate(-3));
    pending.next([{ seri: 'RESULT', sira: 1 }]);
    pending.complete();
    expect(component.loadedQuery().startDate).toBe(requestedDate);
    expect(component.hasUnappliedQuery()).toBeTrue();
    const stored = JSON.parse(sessionStorage.getItem(sessionStorage.key(0)!)!);
    expect(stored.startDate).toBe(requestedDate);
  });

  it('uses the standard date range for every list page', () => {
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;
    const today = component.formatAsInputDate(new Date());

    expect(component.startDate()).toBe(today);
    expect(component.endDate()).toBe(today);
  });

  it('allows a concrete list page to override its initial date', () => {
    const fixture = TestBed.createComponent(CustomDateListPageComponent);
    const component = fixture.componentInstance as any;

    expect(component.startDate()).toBe('2026-03-15');
  });

  it('uses date filters supplied by a dashboard route instead of persisted filters', () => {
    const authService = TestBed.inject(AuthService) as unknown as {
      currentUser: { set: (value: unknown) => void };
    };
    authService.currentUser.set({
      depoNo: 110,
      depoIsmi: 'Test Depo',
      roles: ['Admin'],
      permissions: [],
      sorumluluklar: []
    });
    sessionStorage.setItem(
      'furpa.list-filter.anonymous.test-task',
      JSON.stringify({
        startDate: '2026-12-10',
        endDate: '2026-12-11',
        adminWarehouseNo: '105',
        defaultStartDate: '2026-12-18',
        defaultEndDate: '2026-12-18'
      })
    );
    const activatedRoute = TestBed.inject(ActivatedRoute) as unknown as {
      snapshot: { queryParamMap: ReturnType<typeof convertToParamMap> };
    };
    activatedRoute.snapshot.queryParamMap = convertToParamMap({
      startDate: '2026-11-01',
      endDate: '2026-12-18'
    });
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;

    component.responses.push(of([]));
    fixture.detectChanges();

    expect(component.startDate()).toBe('2026-11-01');
    expect(component.endDate()).toBe('2026-12-18');
    expect(component.adminWarehouseNo()).toBe('');
  });

  it('ignores stale responses when a newer request is active', fakeAsync(() => {
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;

    component.responses.push(
      of([{ seri: 'OLD', sira: 1, durumu: 'Hazir' }]).pipe(delay(10)),
      of([{ seri: 'NEW', sira: 2, durumu: 'Tamamlandi' }]).pipe(delay(0))
    );
    fixture.detectChanges();

    component.updateStartDate('2026-04-01');
    component.updateEndDate('2026-04-09');
    component.loadRows();

    tick(0);
    expect(component.rows()).toEqual([{ seri: 'NEW', sira: 2, durumu: 'Tamamlandi' }]);

    tick(10);
    expect(component.rows()).toEqual([{ seri: 'NEW', sira: 2, durumu: 'Tamamlandi' }]);
  }));

  it('cancels the previous HTTP stream before starting a new list request', () => {
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;
    const firstRequestTeardown = jasmine.createSpy('firstRequestTeardown');

    component.responses.push(
      of([{ seri: 'OLD', sira: 1, durumu: 'Hazir' }]).pipe(
        delay(10_000),
        finalize(firstRequestTeardown)
      ),
      of([{ seri: 'NEW', sira: 2, durumu: 'Tamamlandi' }])
    );
    fixture.detectChanges();

    component.loadRows();

    expect(firstRequestTeardown).toHaveBeenCalledTimes(1);
    expect(component.rows()).toEqual([{ seri: 'NEW', sira: 2, durumu: 'Tamamlandi' }]);
  });

  it('blocks requests when the selected date range is invalid', () => {
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;

    fixture.detectChanges();

    component.updateStartDate('2026-04-10');
    component.updateEndDate('2026-04-01');
    component.loadRows();

    expect(component.responses.length).toBe(0);
    expect(component.errorMessage()).toBe('Baslangic tarihi bitis tarihinden buyuk olamaz.');
  });

  it('uses the fallback status label in the summary cards', () => {
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;

    component.responses.push(
      of([
        { seri: 'A', sira: 1, durumu: '' },
        { seri: 'B', sira: 2 }
      ])
    );
    fixture.detectChanges();

    expect(component.statusSummary()).toEqual([{ label: 'Bilinmiyor', count: 2 }]);
  });

  it('uses the directional task id for outgoing shipment and return create permissions', () => {
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;
    const scenarios = [
      {
        taskId: 'giden-depolar-arasi-sevkler',
        route: '/api/sevk-islemleri/depolar-arasi-sevkler/giden',
        permission: 'sevk-islemleri.giden-depolar-arasi-sevkler.create'
      },
      {
        taskId: 'giden-firma-sevkleri',
        route: '/api/sevk-islemleri/firma-sevkleri/giden',
        permission: 'sevk-islemleri.giden-firma-sevkleri.create'
      },
      {
        taskId: 'giden-depo-iadeleri',
        route: '/api/iade-islemleri/depo-iadeleri/giden',
        permission: 'iade-islemleri.giden-depo-iadeleri.create'
      }
    ];

    for (const scenario of scenarios) {
      component.page = {
        ...component.page,
        id: scenario.taskId,
        baseRouteOrFile: scenario.route
      };

      expect(component.buildActionPermissionCode('create')).toBe(scenario.permission);
    }
  });

  it('reloads the list after create dialog closes with a truthy result', () => {
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;
    const dialog = TestBed.inject(Dialog) as unknown as { open: jasmine.Spy };

    component.responses.push(of([]), of([{ seri: 'A', sira: 10, durumu: 'Hazir' }]));
    dialog.open.and.returnValue({
      closed: of({ created: true })
    });

    fixture.detectChanges();
    component.openCreate();

    expect(dialog.open).toHaveBeenCalled();
    expect(component.rows()).toEqual([{ seri: 'A', sira: 10, durumu: 'Hazir' }]);
  });

  it('persists custom query filters across page recreation and resets back to defaults', () => {
    const firstFixture = TestBed.createComponent(TestListPageComponent);
    const firstComponent = firstFixture.componentInstance as any;
    firstComponent.responses.push(of([]), of([{ seri: 'A', sira: 1, durumu: 'Tamamlandi' }]));
    firstFixture.detectChanges();

    firstComponent.updateStartDate('2026-04-01');
    firstComponent.updateEndDate('2026-04-05');
    firstComponent.loadRows();

    expect(firstComponent.hasCustomQueryFilters()).toBeTrue();

    const secondFixture = TestBed.createComponent(TestListPageComponent);
    const secondComponent = secondFixture.componentInstance as any;
    secondComponent.responses.push(of([]), of([]));
    secondFixture.detectChanges();

    expect(secondComponent.startDate()).toBe('2026-04-01');
    expect(secondComponent.endDate()).toBe('2026-04-05');

    secondComponent.resetQueryFilters();
    const today = secondComponent.formatAsInputDate(new Date());
    expect(secondComponent.startDate()).toBe(today);
    expect(secondComponent.endDate()).toBe(today);
    expect(secondComponent.hasCustomQueryFilters()).toBeFalse();
  });

  it('does not persist filters when a request fails or is cancelled while loading', () => {
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;
    const cancelSpy = jasmine.createSpy('cancelSpy');

    component.responses.push(
      of([]),
      of([{ seri: 'SLOW', sira: 1 }]).pipe(delay(60_000), finalize(cancelSpy)),
      throwError(() => new Error('Timeout'))
    );
    fixture.detectChanges();

    component.updateStartDate('2026-04-01');
    component.updateEndDate('2026-04-05');
    component.loadRows();
    expect(component.isLoading()).toBeTrue();

    component.cancelActiveRequest();
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(component.isLoading()).toBeFalse();
    expect(sessionStorage.length).toBe(0);

    component.loadRows();
    expect(sessionStorage.length).toBe(0);
  });

  it('asks confirmation for wide date ranges (>90 days) and never persists them', async () => {
    const confirmDialog = TestBed.inject(AppConfirmDialogService);
    const confirmSpy = spyOn(confirmDialog, 'confirm').and.resolveTo(false);
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;

    component.responses.push(of([]), of([{ seri: 'BIG', sira: 1 }]));
    fixture.detectChanges();

    component.updateStartDate('2025-01-01');
    component.updateEndDate('2026-12-01');
    await component.submitQueryFilters();

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(component.rows()).toEqual([]);

    confirmSpy.and.resolveTo(true);
    await component.submitQueryFilters();

    expect(component.rows()).toEqual([{ seri: 'BIG', sira: 1 }]);
    expect(sessionStorage.length).toBe(0);
  });

  it('uses yesterday for both bounds, including at a year boundary', () => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2027, 0, 1, 10));
    try {
      const fixture = TestBed.createComponent(TestListPageComponent);
      const component = fixture.componentInstance as any;
      component.responses.push(of([]), of([{ seri: 'DUN', sira: 1 }]));
      fixture.detectChanges();

      component.applyDatePreset('yesterday');

      expect(component.startDate()).toBe('2026-12-31');
      expect(component.endDate()).toBe('2026-12-31');
      expect(component.isDatePresetActive('yesterday')).toBeTrue();
      expect(component.isDatePresetActive('today')).toBeFalse();
      expect(component.rows()).toEqual([{ seri: 'DUN', sira: 1 }]);
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('aborts an in-flight slow request when applying a quick date preset', () => {
    const fixture = TestBed.createComponent(TestListPageComponent);
    const component = fixture.componentInstance as any;
    const abortSpy = jasmine.createSpy('abortSpy');

    component.responses.push(
      of([]),
      of([{ seri: 'SLOW', sira: 1 }]).pipe(delay(60_000), finalize(abortSpy)),
      of([{ seri: 'FAST', sira: 2 }])
    );
    fixture.detectChanges();

    component.loadRows();
    expect(component.isLoading()).toBeTrue();

    component.applyDatePreset('last7');
    expect(abortSpy).toHaveBeenCalledTimes(1);
    expect(component.isDatePresetActive('last7')).toBeTrue();
    expect(component.rows()).toEqual([{ seri: 'FAST', sira: 2 }]);
  });
});
