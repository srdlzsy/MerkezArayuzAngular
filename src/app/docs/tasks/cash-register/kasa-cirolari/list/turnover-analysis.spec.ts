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
import { DEFAULT_FILTERS, NO_REGION, filterBranches, summarizeBranches, summarizeRegions } from './turnover-analysis';

function branch(branchNo: number, region: string, name: string, amount: number, customers: number): Branch {
  return {
    branchNo, region, branchName: name, overallTotal: amount, grossSalesTotal: amount,
    customerCount: customers, averageBasketAmount: customers ? amount / customers : 0,
    paymentDataMissing: false, comparisonTotal: amount, collectionTotal: amount,
    creditTotal: 0, cashTotal: amount, discountCardCustomerCount: 0, furparaCardCustomerCount: 0,
    giftCardTotal: 0, expenseNoteCount: 0, expenseNoteTotal: 0, futuresSalesTotal: 0,
    futuresSalesCount: 0, lastBillTime: '12:34'
  };
}

const rows: Branch[] = [
  branch(101, ' doğu ', 'Kaplıkaya', 100.10, 1),
  branch(102, 'DOĞU', 'Özlüce', 899.90, 9),
  { ...branch(103, 'Batı', 'Çınar', 500, 2), paymentDataMissing: true,
    cashTotal: 0, collectionTotal: 0, comparisonTotal: 0 },
  branch(104, ' ', 'Merkez', 0, 0)
];

describe('Kasa ciroları bölge analizi', () => {
  it('groups trimmed names, keeps unassigned stores and weights baskets by customers', () => {
    const report = summarizeBranches(rows);
    expect(report.dailyTotal).toBe(1500);
    expect(report.dailyCashPayment).toBe(1000);
    expect(report.dailyPaymentDataMissingBranchCount).toBe(1);
    expect(report.averageBasketAmount).toBe(125);
    const regions = summarizeRegions(report);
    expect(regions.map(row => row.region)).toEqual(['DOĞU', 'BATI', NO_REGION]);
    expect(regions[0].dailyTotal).toBe(1000);
    expect(regions[0].averageBasketAmount).toBe(100);
    expect(regions[0].share).toBeCloseTo(66.67);
    expect(regions[2].averageBasketAmount).toBe(0);
  });

  it('combines Turkish text, region, amount boundaries and payment filters', () => {
    expect(filterBranches(rows, { ...DEFAULT_FILTERS, region: 'DOĞU', search: 'ozluce',
      minimum: 899.90, maximum: 899.90, status: 'complete' })).toEqual([rows[1]]);
    expect(filterBranches(rows, { ...DEFAULT_FILTERS, status: 'gap' })).toEqual([rows[2]]);
    expect(filterBranches(rows, { ...DEFAULT_FILTERS, status: 'missing', search: '103' })).toEqual([rows[2]]);
    expect(filterBranches(rows, { ...DEFAULT_FILTERS, region: NO_REGION, maximum: 0 })).toEqual([rows[3]]);
    expect(filterBranches(rows, { ...DEFAULT_FILTERS, minimum: 200, maximum: 100 })).toEqual([]);
    expect(summarizeRegions(summarizeBranches([rows[3]]))[0].share).toBeNull();
  });

  function setup(all: boolean) {
    const api = {
      getKasaCirolari: jasmine.createSpy().and.returnValue(of([])),
      getKasaCiroOzeti: jasmine.createSpy().and.returnValue(of(summarizeBranches(all ? rows : [rows[0]])))
    };
    TestBed.configureTestingModule({
      imports: [KasaCirolariListComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: signal({ depoNo: 101, depoIsmi: 'Kaplıkaya',
          permissions: all ? ['kasa-islemleri.kasa-cirolari.all-warehouses'] : [] }) } },
        { provide: KasaIslemleriService, useValue: api },
        { provide: SafeCreateRecoveryService, useValue: { getOperationCode: () => null } },
        { provide: Dialog, useValue: {} }
      ]
    });
    const fixture = TestBed.createComponent(KasaCirolariListComponent);
    fixture.detectChanges();
    return { fixture, page: fixture.componentInstance as any, api };
  }

  it('drills down without HTTP requests and invalidates totals on date edits', () => {
    const { fixture, page, api } = setup(true);
    page.toggleOverviewPanel();
    fixture.detectChanges();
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
    const { page, api } = setup(true);
    const pending = new Subject<CashTurnoverOverviewDto>();
    api.getKasaCiroOzeti.and.returnValues(pending, of(summarizeBranches([rows[0]])));
    page.toggleOverviewPanel();
    page.selectOverviewScope('current');
    expect(pending.observed).toBeFalse();
    expect(api.getKasaCiroOzeti.calls.mostRecent().args[0].warehouseNo).toBe(101);
    expect(page.branchOverviewCount()).toBe(1);
  });

  it('keeps the selected region when the next period only has other branches', () => {
    const { page, api, fixture } = setup(true);
    page.toggleOverviewPanel();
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
      const { fixture, page } = setup(true);
      page.toggleOverviewPanel();
      fixture.detectChanges();
      const frame = document.createElement('iframe');
      frame.style.cssText = `position:fixed;left:-5000px;width:${width}px;height:900px;border:none`;
      document.body.appendChild(frame);
      try {
        const target = frame.contentDocument!;
        target.body.style.margin = '0';
        document.querySelectorAll('style').forEach(style => target.head.appendChild(style.cloneNode(true)));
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
    page.toggleOverviewPanel();
    page.selectOverviewScope('all');
    fixture.detectChanges();
    expect(page.overviewScope()).toBe('current');
    expect(fixture.nativeElement.querySelector('.scope-switch')).toBeNull();
    expect(api.getKasaCiroOzeti).toHaveBeenCalledTimes(1);
    expect(page.overviewScopeLabel()).toContain('101');
  });
});
