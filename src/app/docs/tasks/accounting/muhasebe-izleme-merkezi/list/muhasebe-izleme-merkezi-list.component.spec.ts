import { TestBed } from '@angular/core/testing';
import type { WritableSignal } from '@angular/core';
import { Subject } from 'rxjs';
import type { TahsilatBankaMutabakatDto } from '@interfaces';
import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { MuhasebeIslemleriService } from '../../../../../core/api/module-services/muhasebe-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { MuhasebeIzlemeMerkeziListComponent } from './muhasebe-izleme-merkezi-list.component';

interface TestView {
  activeTab: WritableSignal<string>;
  selectedDate: WritableSignal<string>;
  warehouseNo: WritableSignal<number | null>;
  startDate: WritableSignal<string>;
  endDate: WritableSignal<string>;
  collectionsReport: WritableSignal<TahsilatBankaMutabakatDto | null>;
  loading: WritableSignal<boolean>;
  errorMessage: WritableSignal<string>;
  pavoReport: WritableSignal<unknown>;
  zReport: WritableSignal<unknown>;
  periodReport: WritableSignal<unknown>;
  activeLastQueriedLabel(): string;
  activeReportIncomplete(): boolean;
  loadCollections(): void;
  onDateChanged(value: string): void;
  onRangeChanged(kind: 'start' | 'end', value: string): void;
  onWarehouseSelected(value: number): void;
  selectTab(value: 'vat' | 'collections'): void;
  cancelActiveRequest(): void;
  queryActiveTab(): void;
  jumpFromChecklist(item: { targetTab: string }): void;
}

describe('MuhasebeIzlemeMerkeziListComponent', () => {
  function setup(): { component: MuhasebeIzlemeMerkeziListComponent; vm: TestView; api: jasmine.SpyObj<MuhasebeIslemleriService> } {
    const api = jasmine.createSpyObj<MuhasebeIslemleriService>('MuhasebeIslemleriService', ['getTahsilatBankaMutabakat']);
    TestBed.configureTestingModule({ providers: [
      { provide: MuhasebeIslemleriService, useValue: api },
      { provide: AramaService, useValue: {} },
      { provide: AuthService, useValue: { currentUser: () => null } }
    ] });
    const component = TestBed.runInInjectionContext(() => new MuhasebeIzlemeMerkeziListComponent());
    const vm = component as unknown as TestView;
    vm.activeTab.set('collections');
    vm.warehouseNo.set(116);
    vm.startDate.set('2026-12-01');
    vm.endDate.set('2026-12-02');
    return { component, vm, api };
  }

  function report(isComplete = true): TahsilatBankaMutabakatDto {
    return {
      startDate: '2026-12-01', endDate: '2026-12-02', generatedAtUtc: '2026-12-02T12:00:00Z', warehouseNo: 116,
      isComplete, warnings: [], bankPosRows: [], cashRows: [], mealAndMarketplaceRows: [], summary: {} as never
    };
  }

  afterEach(() => TestBed.resetTestingModule());

  const changes: readonly [string, (vm: TestView) => void][] = [
    ['date', vm => vm.onDateChanged('2026-12-03')],
    ['range', vm => vm.onRangeChanged('start', '2026-12-02')],
    ['warehouse', vm => vm.onWarehouseSelected(118)],
    ['tab', vm => vm.selectTab('vat')]
  ];
  for (const [name, change] of changes) {
    it(`cancels stale responses when ${name} changes`, () => {
      const { vm, api } = setup();
      const pending = new Subject<TahsilatBankaMutabakatDto>();
      api.getTahsilatBankaMutabakat.and.returnValue(pending);
      vm.loadCollections();
      expect(pending.observers.length).toBe(1);
      change(vm);
      expect(pending.observers.length).toBe(0);
      pending.next(report());
      expect(vm.collectionsReport()).toBeNull();
      expect(vm.loading()).toBeFalse();
      expect(vm.activeLastQueriedLabel()).toBe('');
    });
  }

  it('keeps only the latest query response', () => {
    const { vm, api } = setup();
    const first = new Subject<TahsilatBankaMutabakatDto>();
    const second = new Subject<TahsilatBankaMutabakatDto>();
    api.getTahsilatBankaMutabakat.and.returnValues(first, second);
    vm.loadCollections();
    vm.loadCollections();
    expect(first.observers.length).toBe(0);
    first.next(report(false));
    second.next(report());
    second.complete();
    expect(vm.collectionsReport()?.isComplete).toBeTrue();
    expect(vm.loading()).toBeFalse();
  });

  it('rejects invalid direct queries without calling the API', () => {
    const { vm, api } = setup();
    vm.warehouseNo.set(null);
    vm.loadCollections();
    expect(api.getTahsilatBankaMutabakat).not.toHaveBeenCalled();
    expect(vm.errorMessage()).toContain('depo');
  });

  it('distinguishes incomplete reports and accepts older API responses without the new flag', () => {
    const { vm } = setup();
    vm.collectionsReport.set(report(false));
    expect(vm.activeReportIncomplete()).toBeTrue();
    const legacy = report();
    delete legacy.isComplete;
    vm.collectionsReport.set(legacy);
    expect(vm.activeReportIncomplete()).toBeFalse();
  });

  it('clears other daily reports when a period checklist changes the daily date', () => {
    const { vm } = setup();
    vm.pavoReport.set({ date: '2026-12-01' });
    vm.zReport.set({ date: '2026-12-01' });
    spyOn(vm, 'queryActiveTab').and.stub();
    vm.jumpFromChecklist({ targetTab: 'zreport' });
    expect(vm.selectedDate()).toBe('2026-12-02');
    expect(vm.pavoReport()).toBeNull();
    expect(vm.zReport()).toBeNull();
  });

  it('shows incomplete-source warning instead of successful summary cards', () => {
    setup();
    spyOn(MuhasebeIzlemeMerkeziListComponent.prototype, 'ngOnInit').and.stub();
    const fixture = TestBed.createComponent(MuhasebeIzlemeMerkeziListComponent);
    const vm = fixture.componentInstance as unknown as TestView;
    vm.activeTab.set('collections');
    vm.collectionsReport.set(report(false));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Mutabakat tamamlanamadı');
    expect(fixture.nativeElement.querySelector('.summary-grid')).toBeNull();
    fixture.destroy();
  });

  it('does not display an unknown heatmap score as a measured score', () => {
    setup();
    spyOn(MuhasebeIzlemeMerkeziListComponent.prototype, 'ngOnInit').and.stub();
    const fixture = TestBed.createComponent(MuhasebeIzlemeMerkeziListComponent);
    const vm = fixture.componentInstance as unknown as TestView;
    vm.activeTab.set('period');
    vm.periodReport.set({
      isComplete: false, warnings: [], summary: { warehouseCount: 1 }, closeChecklist: [],
      dailyTrend: [], warehouseScores: [],
      heatmap: [{ warehouseNo: 116, warehouseName: 'Test', healthScore: 0, cells: [
        { date: '2026-12-01', status: 'SourceUnavailable', zReportCount: 0, journalCount: 0, zReportAmount: 0 }
      ] }]
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.heatmap-table .score-pill').textContent.trim()).toBe('-');
    expect(fixture.nativeElement.querySelector('.heat-cell').textContent.trim()).toBe('?');
    fixture.destroy();
  });

  it('stops in-flight reads on destruction', () => {
    setup();
    spyOn(MuhasebeIzlemeMerkeziListComponent.prototype, 'ngOnInit').and.stub();
    const fixture = TestBed.createComponent(MuhasebeIzlemeMerkeziListComponent);
    const vm = fixture.componentInstance as unknown as TestView;
    vm.activeTab.set('collections');
    vm.warehouseNo.set(116);
    vm.startDate.set('2026-12-01');
    vm.endDate.set('2026-12-02');
    const pending = new Subject<TahsilatBankaMutabakatDto>();
    TestBed.inject(MuhasebeIslemleriService).getTahsilatBankaMutabakat = () => pending;
    vm.loadCollections();
    fixture.destroy();
    expect(pending.observers.length).toBe(0);
  });
});
