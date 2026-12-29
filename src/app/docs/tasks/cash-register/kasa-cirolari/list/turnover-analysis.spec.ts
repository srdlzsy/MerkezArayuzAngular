import { Dialog } from '@angular/cdk/dialog';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { CashTurnoverOverviewBranchDto as Branch, CashTurnoverOverviewDto } from '@interfaces';
import { of, Subject } from 'rxjs';
import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { SafeCreateRecoveryService } from '../../../core/safe-create-recovery.service';
import { KasaCirolariListComponent } from './kasa-cirolari-list.component';
import {
  DEFAULT_FILTERS,
  NO_REGION,
  buildBranchDeltaMap,
  buildPaymentDonutSegments,
  calculateMetricDelta,
  computeComparisonRange,
  computeDatePresetRange,
  evaluateBranchFreshness,
  filterBranches,
  findMissingBranches,
  hasSalesGap,
  receiptGapRows,
  summarizeBranches,
  summarizeRegions,
  turnoverTrend
} from './turnover-analysis';

function branch(
  branchNo: number,
  region: string,
  name: string,
  amount: number,
  customers: number
): Branch {
  return {
    branchNo,
    region,
    branchName: name,
    overallTotal: amount,
    grossSalesTotal: amount,
    customerCount: customers,
    averageBasketAmount: customers ? amount / customers : 0,
    paymentDataMissing: false,
    comparisonTotal: amount,
    collectionTotal: amount,
    creditTotal: 0,
    cashTotal: amount,
    discountCardCustomerCount: 0,
    furparaCardCustomerCount: 0,
    giftCardTotal: 0,
    expenseNoteCount: 0,
    expenseNoteTotal: 0,
    futuresSalesTotal: 0,
    futuresSalesCount: 0,
    lastBillTime: '12:34'
  };
}

const rows: Branch[] = [
  branch(101, ' doğu ', 'Kaplıkaya', 100.1, 1),
  branch(102, 'DOĞU', 'Özlüce', 899.9, 9),
  {
    ...branch(103, 'Batı', 'Çınar', 500, 2),
    paymentDataMissing: true,
    cashTotal: 0,
    collectionTotal: 0,
    comparisonTotal: 0
  },
  branch(104, ' ', 'Merkez', 0, 0)
];

describe('Kasa ciroları bölge ve dashboard analizi', () => {
  it('counts store card payments once in the breakdown and deducts refunds only from net sales', () => {
    const row = {
      ...branch(116, '2', 'Özlüce', 305898.42, 567),
      cashTotal: 43782.9, creditTotal: 219201.07, giftCardTotal: 31446.45,
      futuresSalesTotal: 8468, expenseNoteTotal: 2900.21,
      paymentMethods: [{
        paymentMethodCode: '0', paymentMethodName: 'Furpa Birlik Kart', category: 'StoreCard',
        paymentMethodId: 17, pavoMediator: null, pavoType: null, paymentLineCount: 3,
        amount: 3000, isKnown: true, receiptCount: 1, collectionAmount: 3000
      }]
    };
    for (const data of [row, { ...row, storeCardTotal: 3000 }]) {
      const report = summarizeBranches([data]);
      expect(report.dailyStoreCardPayment).toBe(3000);
      expect(report.dailyNetSalesTotal).toBe(302998.21);
      expect(report.dailyCollectionTotal).toBe(305898.42);
      expect(report.paymentMethods?.[0].receiptCount).toBe(1);
      const segments = buildPaymentDonutSegments(report);
      expect(segments.reduce((sum, item) => sum + item.amount, 0)).toBeCloseTo(305898.42, 2);
      expect(receiptGapRows(report.subeCirolari)).toEqual([]);
    }
  });

  it('keeps offsetting receipts visible in the dialog and Excel and separates old register totals', () => {
    const row = {
      ...rows[0],
      receiptGaps: [10, -10].map((difference, i) => ({
        receivedAt: '2026-12-29T12:00:00', registerNo: '238', receiptNo: '000' + i,
        salesAmount: 50, collectionAmount: 50 - difference, difference
      }))
    };
    expect(hasSalesGap(row)).toBeTrue();
    const mixed = receiptGapRows([{ ...row, comparisonTotal: 90.1 }]);
    expect(mixed.length).toBe(3);
    expect(mixed[2].salesAmount).toBeNull();
    expect(mixed[2].difference).toBe(10);
    const { page, fixture } = setup(true, jasmine.createSpy().and.returnValue(of(summarizeBranches([row]))));
    const host: HTMLElement = fixture.nativeElement;
    host.querySelector<HTMLButtonElement>('.gap-link')!.click();
    fixture.detectChanges();
    expect(host.querySelectorAll('dialog[open] .gap-grid tbody tr').length).toBe(2);
    const sheets = page.buildOverviewSheets(page.overview());
    expect(sheets.at(-1).sheetName).toBe('Mutabakat Farkları');
    expect(sheets.at(-1).rows.length).toBe(2);
  });

  it('groups trimmed names, keeps unassigned stores and weights baskets by customers', () => {
    const report = summarizeBranches(rows);
    expect(report.dailyTotal).toBe(1500);
    expect(report.dailyCashPayment).toBe(1000);
    expect(report.dailyPaymentDataMissingBranchCount).toBe(1);
    expect(report.averageBasketAmount).toBe(125);
    const regions = summarizeRegions(report);
    expect(regions.map((row) => row.region)).toEqual(['DOĞU', 'BATI', NO_REGION]);
    expect(regions[0].dailyTotal).toBe(1000);
    expect(regions[0].averageBasketAmount).toBe(100);
    expect(regions[0].share).toBeCloseTo(66.67);
    expect(regions[2].averageBasketAmount).toBe(0);
  });

  it('combines Turkish text, region, amount boundaries and payment filters', () => {
    expect(
      filterBranches(rows, {
        ...DEFAULT_FILTERS,
        region: 'DOĞU',
        search: 'ozluce',
        minimum: 899.9,
        maximum: 899.9,
        status: 'complete'
      })
    ).toEqual([rows[1]]);
    expect(filterBranches(rows, { ...DEFAULT_FILTERS, status: 'gap' })).toEqual([rows[2]]);
    expect(filterBranches(rows, { ...DEFAULT_FILTERS, status: 'missing', search: '103' })).toEqual([
      rows[2]
    ]);
    expect(filterBranches(rows, { ...DEFAULT_FILTERS, region: NO_REGION, maximum: 0 })).toEqual([
      rows[3]
    ]);
    expect(filterBranches(rows, { ...DEFAULT_FILTERS, minimum: 200, maximum: 100 })).toEqual([]);
    expect(summarizeRegions(summarizeBranches([rows[3]]))[0].share).toBeNull();
  });

  it('computes donut segments, date presets, deltas, missing branches and freshness', () => {
    const report = summarizeBranches([
      { ...branch(101, 'DOĞU', 'Kaplıkaya', 1000, 10), cashTotal: 300, creditTotal: 500, giftCardTotal: 150, futuresSalesTotal: 50 }
    ]);
    const segments = buildPaymentDonutSegments(report);
    expect(segments.map((s) => s.key)).toEqual(['credit', 'cash', 'giftCard', 'futures']);
    expect(segments[0].share).toBeCloseTo(50);
    expect(segments[1].share).toBeCloseTo(30);

    const refDate = new Date(2026, 11, 29);
    expect(computeDatePresetRange('today', refDate)).toEqual({
      startDate: '2026-12-29',
      endDate: '2026-12-29'
    });
    expect(computeDatePresetRange('yesterday', refDate)).toEqual({
      startDate: '2026-12-28',
      endDate: '2026-12-28'
    });
    expect(computeComparisonRange('2026-12-29', '2026-12-29', 'lastWeek')?.startDate).toBe(
      '2026-12-22'
    );

    const delta = calculateMetricDelta(1200, 1000);
    expect(delta.direction).toBe('up');
    expect(delta.percent).toBeCloseTo(20);

    const deltaMap = buildBranchDeltaMap(
      [branch(101, 'DOĞU', 'Kaplıkaya', 1200, 12)],
      [branch(101, 'DOĞU', 'Kaplıkaya', 1000, 10)]
    );
    expect(deltaMap.get(101)?.sales.percent).toBeCloseTo(20);

    const missing = findMissingBranches(
      [
        { branchNo: 101, branchName: 'Kaplıkaya', region: 'DOĞU' },
        { branchNo: 104, branchName: 'Merkez', region: ' ' },
        { branchNo: 109, branchName: 'Yeni Şube', region: 'DOĞU' }
      ],
      rows
    );
    expect(missing.map((m) => [m.branchNo, m.reason])).toEqual([
      [104, 'zero-sales'],
      [109, 'no-data']
    ]);

    const freshness = evaluateBranchFreshness('10:00:00', true, new Date(2026, 11, 29, 13, 0));
    expect(freshness.tone).toBe('stale');
    expect(freshness.minutesAgo).toBe(180);
  });

  afterEach(() => {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith('furpa.list-filter.') && key.endsWith('.kasa-cirolari')) {
        sessionStorage.removeItem(key);
      }
    }
  });

  function setup(all: boolean, overviewSpy?: jasmine.Spy) {
    const api = {
      getKasaCirolari: jasmine.createSpy().and.returnValue(of([])),
      getKasaCiroOzeti:
        overviewSpy ??
        jasmine.createSpy().and.returnValue(of(summarizeBranches(all ? rows : [rows[0]])))
    };
    TestBed.configureTestingModule({
      imports: [KasaCirolariListComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({
              depoNo: 101,
              depoIsmi: 'Kaplıkaya',
              permissions: all ? ['kasa-islemleri.kasa-cirolari.all-warehouses'] : []
            })
          }
        },
        { provide: KasaIslemleriService, useValue: api },
        { provide: SafeCreateRecoveryService, useValue: { getOperationCode: () => null } },
        { provide: Dialog, useValue: {} }
      ]
    });
    const fixture = TestBed.createComponent(KasaCirolariListComponent);
    fixture.detectChanges();
    return { fixture, page: fixture.componentInstance as any, api };
  }

  it('opens overview by default, drills down without HTTP requests and invalidates totals on date edits', () => {
    const { fixture, page, api } = setup(true);
    expect(page.overviewPanelOpen()).toBeTrue();
    expect(page.overviewScope()).toBe('all');
    const host: HTMLElement = fixture.nativeElement;
    const regionButton = host.querySelector<HTMLButtonElement>('.region-link')!;
    expect(regionButton.textContent).toContain('DOĞU');
    regionButton.click();
    fixture.detectChanges();
    expect(page.overview().dailyGrossSalesTotal).toBe(1000);
    expect(page.branchOverviewCount()).toBe(2);
    expect(host.querySelectorAll('.branch-table:not(.region-table) tbody tr').length).toBe(2);
    const sheets = page.buildOverviewSheets(page.overview());
    expect(sheets.map((sheet: { rows: unknown[] }) => sheet.rows.length)).toEqual([1, 1, 2]);
    expect(sheets[0].rows[0].dailyTotal).toBe(1000);
    expect(sheets[1].rows[0].dailyTotal).toBe(1000);
    expect(sheets[2].rows[0].region.trim().toLocaleUpperCase('tr-TR')).toBe('DOĞU');
    page.resetBranchFilters();
    expect(page.branchOverviewCount()).toBe(4);
    expect(api.getKasaCiroOzeti).toHaveBeenCalledTimes(1);
    page.startDate.set('2001-01-01');
    expect(page.overview()).toBeNull();
  });

  it('cancels a previous request and sends the actual branch when switching to current', () => {
    const pending = new Subject<CashTurnoverOverviewDto>();
    const overviewSpy = jasmine
      .createSpy()
      .and.returnValues(pending, of(summarizeBranches([rows[0]])));
    const { page, api } = setup(true, overviewSpy);
    page.selectOverviewScope('current');
    expect(pending.observed).toBeFalse();
    expect(api.getKasaCiroOzeti.calls.mostRecent().args[0].warehouseNo).toBe(101);
    expect(page.branchOverviewCount()).toBe(1);
  });

  it('keeps branch choices and resets both the shift list and summary on all branches', () => {
    const { page, api } = setup(true);
    api.getKasaCiroOzeti.and.returnValue(of(summarizeBranches([rows[1]])));
    page.selectWarehouseDropdown('102');
    expect(page.branchSelectOptions().map((row: Branch) => row.branchNo)).toContain(101);
    expect(api.getKasaCirolari.calls.mostRecent().args[0].warehouseNo).toBe(102);
    page.selectOverviewScope('all');
    expect(page.shiftDrillBranchNo()).toBeNull();
    expect(api.getKasaCirolari.calls.mostRecent().args[0].warehouseNo).toBeUndefined();
    expect(api.getKasaCiroOzeti.calls.mostRecent().args[0].warehouseNo).toBeUndefined();
  });

  it('keeps the selected region when the next period only has other branches', () => {
    const { page, api, fixture } = setup(true);
    page.updateBranchFilter({ region: 'DOĞU' });
    api.getKasaCiroOzeti.and.returnValue(of(summarizeBranches([rows[2]])));
    page.loadRows();
    fixture.detectChanges();
    expect(page.branchOverviewCount()).toBe(0);
    expect(fixture.nativeElement.querySelector('.analysis-filters select').value).toBe('DOĞU');
    page.resetBranchFilters();
    expect(page.branchOverviewCount()).toBe(1);
  });

  for (const width of [320, 768, 1280]) {
    it(`keeps filters within the screen and scrolling inside tables at ${width}px`, () => {
      const { fixture } = setup(true);
      fixture.detectChanges();
      const frame = document.createElement('iframe');
      frame.style.cssText = `position:fixed;left:-5000px;width:${width}px;height:900px;border:none`;
      document.body.appendChild(frame);
      try {
        const target = frame.contentDocument!;
        target.body.style.margin = '0';
        document
          .querySelectorAll('style')
          .forEach((style) => target.head.appendChild(style.cloneNode(true)));
        target.body.appendChild(fixture.nativeElement.cloneNode(true));
        const panel = target.querySelector<HTMLElement>('.overview-block')!;
        expect(panel.getBoundingClientRect().right).toBeLessThanOrEqual(width + 1);
        expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth + 1);
        const filters = target.querySelector<HTMLElement>('.analysis-filters')!;
        expect(filters.scrollWidth).toBeLessThanOrEqual(filters.clientWidth + 1);
      } finally {
        frame.remove();
      }
    });
  }

  it('does not offer all branches to a restricted user', () => {
    const { fixture, page, api } = setup(false);
    page.selectOverviewScope('all');
    fixture.detectChanges();
    expect(page.overviewScope()).toBe('current');
    expect(fixture.nativeElement.querySelector('.scope-switch')).toBeNull();
    expect(api.getKasaCiroOzeti).toHaveBeenCalledTimes(1);
    expect(page.overviewScopeLabel()).toContain('101');
  });
});

describe('Şube bazında ödeme ve ciro dağılımı', () => {
  it('filtrelenen şubeleri toplar, mağaza kartını kredi kartına eklemez', () => {
    const row = branch(101, 'A', 'Test', 100, 2);
    row.cashTotal = 60;
    row.paymentMethods = [{
      paymentMethodCode: '0', paymentMethodName: 'Furpa', category: 'StoreCard',
      paymentMethodId: 17, pavoMediator: 0, pavoType: 0, paymentLineCount: 2,
      amount: 40, collectionAmount: 40, receiptCount: 1, isKnown: true
    }];
    row.trend = [{ period: '2026-12-28T14:00:00', amount: 100, receiptCount: 2 }];
    const scope = [row, { ...row, branchNo: 102 }];
    const summary = summarizeBranches(scope);
    expect(summary.paymentMethods?.[0].receiptCount).toBe(2);
    expect(summary.paymentMethods?.[0].amount).toBe(80);
    expect(row.paymentMethods[0].amount).toBe(40);
    expect(summary.dailyCreditCardPayment).toBe(0);
    expect(buildPaymentDonutSegments(summary).find(s => s.key === 'store')?.share).toBe(40);
    expect(turnoverTrend(scope, true)[0]).toEqual(jasmine.objectContaining({
      label: '14:00', amount: 200, receipts: 4
    }));
  });
});
