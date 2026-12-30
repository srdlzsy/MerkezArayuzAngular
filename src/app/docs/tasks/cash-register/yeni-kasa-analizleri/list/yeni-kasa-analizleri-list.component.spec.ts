import { buildPaymentMethodBars, buildRegisterPaymentDonut } from './yeni-kasa-analysis';
import type { YeniKasaPaymentMethodItemDto, YeniKasaKasaOzetItemDto } from '@interfaces';
import type { YeniKasaDashboardOzetDto, YeniKasaSaglikOzetItemDto } from '@interfaces';
import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { YeniKasaAnalizleriListComponent } from './yeni-kasa-analizleri-list.component';

describe('Yeni Kasa Analizleri', () => {
  function setup(report = false, allWarehouses = false) {
    const health = new Subject<Partial<YeniKasaDashboardOzetDto>>();
    const service = {
      getYeniKasaSubeleri: jasmine.createSpy('branches').and.returnValue(of([{branchNo: 116, branchName: 'Özlüce'}])),
      getYeniKasaFisDetay: jasmine.createSpy('detail'),
      getYeniKasaPromosyonAnalizi: jasmine.createSpy('campaigns').and.returnValue(of([
        { promotionId: 17, warehouseNo: 101, name: 'Kampanya', code: 'PTI1', receiptCount: 2,
          gross: 120, discount: 20, net: 100, averageBasket: 50 }
      ])),
      getYeniKasaDashboardOzeti: jasmine.createSpy('dashboard').and.returnValue(health),
      getYeniKasaOdemeTipleri: () => of([
        { amount: 100, collectionAmount: 100, isKnown: true, paymentLineCount: 2 },
        { amount: 25, collectionAmount: 0, isKnown: true, paymentLineCount: 1 }
      ]),
      getYeniKasaFisMutabakat: jasmine.createSpy('receipts').and.returnValue(of([
        { saleTotal: 100, paymentTotal: 99.99, salePaymentDifference: 0.01 },
        { saleTotal: 40, paymentTotal: 40, salePaymentDifference: 0 }
      ]))
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: () => allWarehouses
          ? { permissions: ['kasa-islemleri.yeni-kasa-analizleri.all-warehouses'] } : null,
          getTaskPermissionCodes: () => report ? ['kasa-islemleri.yeni-kasa-analizleri.promosyon-analizi'] : []
        } },
        { provide: KasaIslemleriService, useValue: service }
      ]
    });
    const page = TestBed.runInInjectionContext(() => new YeniKasaAnalizleriListComponent());
    return { page, service, health };
  }

  it('uses the analysis branch catalog only with cross-warehouse access', () => {
    const {page, service} = setup(false, true);
    expect(service.getYeniKasaSubeleri).toHaveBeenCalledTimes(1);
    expect(page['branchSelectOptions']()).toEqual([{branchNo: 116, label: '116 - Özlüce'}]);
  });

  it('does not request a branch catalog for a single warehouse', () => {
    expect(setup().service.getYeniKasaSubeleri).not.toHaveBeenCalled();
  });

  it('shows silent registers even when the selected period has no sales', () => {
    const { health } = setup();
    const fixture = TestBed.createComponent(YeniKasaAnalizleriListComponent);
    health.next({
      receiptCount: 0, registerHealth: [], silentRegisterCount: 1,
      silentRegisters: [{ warehouseNo: 101, warehouseName: 'Kaplıkaya', cashRegisterNo: '29' }]
    });
    fixture.detectChanges();
    const silent = fixture.nativeElement.querySelector('.silent-list');
    expect(silent.open).toBeTrue();
    expect(silent.textContent).toContain('Kaplıkaya');
    expect(silent.textContent).toContain('Kasa 29');
  });

  it('excludes non-collection rows from the ranking and keeps store, other and unknown separate', () => {
    const rows = [
      { paymentMethodName: 'Hariç', amount: 500, collectionAmount: 0 },
      { paymentMethodName: 'Furpa', amount: 100, collectionAmount: 100 }
    ] as YeniKasaPaymentMethodItemDto[];
    const bars = buildPaymentMethodBars(rows, String, String);
    expect(bars.map(row => row.label)).toEqual(['Furpa']);
    expect(bars[0].share).toBe(100);
    const slices = buildRegisterPaymentDonut([
      { storeCardTotal: 100, otherPaymentTotal: 10, unknownPaymentTotal: 15 } as YeniKasaKasaOzetItemDto
    ]);
    expect(slices.filter(item => item.value > 0).map(item => item.value)).toEqual([100, 10, 15]);
  });

  it('uses one summary for badges, hourly totals, refunds and distinct register risk', () => {
    const { page, health, service } = setup();
    const daily = {
      warehouseNo: 101, cashRegisterNo: '9', topIssues: ['MissingPaymentAmount'],
      riskLevel: 'Warning', refundCount: 1, refundTotal: 7.25
    } as YeniKasaSaglikOzetItemDto;
    health.next({
      registerCount: 1, healthyRegisterCount: 0, warningRegisterCount: 0, criticalRegisterCount: 1,
      registerHealth: [daily, { ...daily, riskLevel: 'Critical' }],
      anomalyCount: 9, topIssues: [{ type: 'MissingPaymentAmount', count: 9, severity: 'High' }],
      hourlyTotals: [{ hour: 9, receiptCount: 12, problemReceiptCount: 9, saleTotal: 80, paymentTotal: 60 }]
    });
    expect(service.getYeniKasaDashboardOzeti).toHaveBeenCalledTimes(1);
    expect(page['getTabCount']('kasa-ozeti')).toBe(2);
    expect(page['getTabCount']('anomaliler')).toBe(9);
    expect(page['hourlyPeak']()).toBe(12);
    expect(page['sumColumn']('refundTotal')).toBe(14.5);
    expect(page['rankedBars']()[0].valueLabel).toBe('9 bulgu');
    expect(page['risk']()).toEqual({ healthy: 0, warning: 0, critical: 1 });
    page['toggleQuickDrill'](page['rankedBars']()[0]);
    expect(page['risk']()).toEqual({ healthy: 0, warning: 0, critical: 1 });
    page['filterForm'].patchValue({ cashierCode: '12' });
    page['selectTab']('odeme-tipleri');
    expect(page['dashboard']()).toBeNull();
  });

  it('hides promotion reporting without permission and does not query it', () => {
    const { page, service } = setup();
    page['selectTab']('promosyon-analizi');
    expect(service.getYeniKasaPromosyonAnalizi).not.toHaveBeenCalled();
  });

  it('opens the campaign receipts with the applied filters and campaign number', () => {
    const { page, service } = setup(true);
    page['filterForm'].patchValue({ cashierCode: '12' });
    page['selectTab']('promosyon-analizi');
    expect(page['sumColumn']('discount')).toBe(20);
    page['filterForm'].patchValue({ cashierCode: '19' });
    page['openReceiptDetail'](page['rowsByTab']()['promosyon-analizi'][0]);
    expect(service.getYeniKasaFisMutabakat).toHaveBeenCalledWith(jasmine.objectContaining({
      promotionId: 17, cashierCode: '12', onlyProblematic: false
    }));
  });

  it('allows closing a pending receipt and cancels the old request', () => {
    const { service } = setup();
    const pending = new Subject<never>();
    service.getYeniKasaFisDetay.and.returnValue(pending);
    const fixture = TestBed.createComponent(YeniKasaAnalizleriListComponent);
    const page = fixture.componentInstance;
    page['openReceiptDetail']({ uuid: 'abc' } as Parameters<typeof page['openReceiptDetail']>[0]);
    fixture.detectChanges();
    expect(pending.observed).toBeTrue();
    fixture.nativeElement.querySelector('.receipt-dialog button').click();
    fixture.detectChanges();
    expect(pending.observed).toBeFalse();
    expect(page['receiptDetailLoading']()).toBeFalse();
    expect(fixture.nativeElement.querySelector('.receipt-dialog')).toBeNull();
  });

  it('shows the outstanding balance, items and refunds separately in the receipt', () => {
    setup();
    const fixture = TestBed.createComponent(YeniKasaAnalizleriListComponent);
    const page = fixture.componentInstance;
    page['receiptDialogOpen'].set(true);
    page['selectedReceiptDetail'].set({
      uuid: 'a', businessDate: null, receiptNumber: '001', warehouseNo: 101, warehouseName: 'Test',
      cashRegisterNo: '1', cashierCode: '5', cashierName: '', saleTotal: 100, productLineTotal: 100,
      paymentTotal: 60, salePaymentDifference: 40, saleLineDifference: 0, status: 'Problem',
      issues: ['MissingPaymentAmount'], reconciliationItems: [],
      saleRows: [{
        id: 1, uuid: 'a', receiptNumber: '001', receivedAt: '2026-12-27T12:00:00',
        warehouseNo: 101, warehouseCode: '101', cashRegisterNo: '1', cashierCode: '5',
        saleTotal: 100, remainingAmount: 40, deviceSerialNo: 'PAV', documentNo: null,
        invoiceNo: null, marketId: 'x', status: '4'
      }],
      productLines: [{
        id: 1, saleUuid: 'a', quantity: 1.125, totalPrice: 100, inventoryName: 'Elma',
        inventoryCode: '001', barcode: '001234', unitPrice: null
      }],
      payments: [],
      refunds: [{ uuid: 'r', receiptNumber: 'I001', receivedAt: null, amount: 15 }]
    });
    fixture.detectChanges();
    const text = fixture.nativeElement.querySelector('.receipt-detail-panel').textContent;
    expect(text).toContain('100,00 TL');
    expect(text).toContain('Shopigo kalan');
    expect(text).toContain('Elma');
    expect(text).toContain('001234');
    expect(text).toContain('I001');
    expect(text).toContain('Eksik tahsilat');
    page['selectedReceiptDetail'].set({ ...page['selectedReceiptDetail']()!, refunds: undefined });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.receipt-detail-panel').textContent).not.toContain('Bağlı İadeler');
    expect(fixture.nativeElement.querySelector('.receipt-detail-panel').textContent).toContain('Elma');
  });

  it('cancels the old request and separates non-collection rows', () => {
    const { page, health } = setup();
    expect(health.observed).toBeTrue();
    page['selectTab']('odeme-tipleri');
    expect(health.observed).toBeFalse();
    expect(page['totalPayment']()).toBe(100);
    expect(page['excludedAmount']()).toBe(25);
    expect(page['paymentLines']()).toBe(3);
  });

  it('filters by full receipt number before the limit and retains cent differences', () => {
    const { page, service } = setup();
    page['filterForm'].patchValue({ receiptNumber: ' 0010 ', onlyProblematic: true });
    page['selectTab']('fis-mutabakat');
    expect(service.getYeniKasaFisMutabakat).toHaveBeenCalledWith(jasmine.objectContaining({
      receiptNumber: '0010', onlyProblematic: true, take: 500
    }));
    expect(page['totalDifference']()).toBe(0.01);
    page['toggleOnlyDifference']();
    expect(page['totalSale']()).toBe(100);
    page['selectTab']('odeme-tipleri');
    expect(page['filterOnlyDifference']()).toBeFalse();
    expect(page['applied']()?.onlyProblematic).toBeFalse();
  });
});
