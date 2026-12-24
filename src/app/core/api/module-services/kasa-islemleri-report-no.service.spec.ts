import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { CreateCashSummaryHttpRequest, ISummariesCT, UpdateCashSummaryHeaderResponse } from '@interfaces';

import { API_BASE_URL } from '../api-base-url.token';
import { KasaIslemleriService } from './kasa-islemleri.service';

describe('KasaIslemleriService report number contract', () => {
  let http: HttpTestingController;
  let service: KasaIslemleriService;
  const root = 'https://api.test/api/kasa-islemleri/kasa-sayimlari';

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(), provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: 'https://api.test/api' }
    ] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(KasaIslemleriService);
  });

  afterEach(() => http.verify());

  it('maps optional reportNo without changing the numeric zReportNo', () => {
    let rows: ISummariesCT[] = [];
    service.getIcmaller('2026-12-24').subscribe((value: ISummariesCT[]) => rows = value);
    const request = http.expectOne((call) => call.url === root);
    request.flush([
      { zReportNo: 0, reportNo: 'AbC-12/34_5.6', summaryDate: '2026-12-24' },
      { zReportNo: 42, reportNo: null, summaryDate: '2026-12-24' },
      { zReportNo: 1643, summaryDate: '2026-12-24' }
    ]);
    expect(rows.map((row) => row.reportNo ?? row.zReportNo)).toEqual(['AbC-12/34_5.6', 42, 1643]);
    expect(rows.map((row) => row.zReportNo)).toEqual([0, 42, 1643]);
  });

  it('sends the full optional string on create while keeping zReportNo a number', () => {
    const body: CreateCashSummaryHttpRequest = {
      cashNo: 4, zReportNo: 0, reportNo: 'AbC123', cashierNo: 42, managerNo: 43,
      zTotalValue: 125, total: 0, summaryDate: '2026-12-24',
      giftCheckMovements: [], banknoteMovements: [], paymentTypes: [], storeExpenses: []
    };
    service.createCashSummary(body).subscribe();
    const request = http.expectOne(root);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.reportNo).toBe('AbC123');
    expect(request.request.body.zReportNo).toBe(0);
    request.flush({});
  });

  it('round trips reportNo on header update', () => {
    let reportNo: string | null | undefined;
    service.updateCashSummaryHeader('F120.4', 1, {
      zReportNo: 42, reportNo: '00042', zTotalValue: 125, summaryDate: '2026-12-24'
    }).subscribe((response: UpdateCashSummaryHeaderResponse) => reportNo = response.reportNo);
    const request = http.expectOne(`${root}/F120.4/1/baslik`);
    expect(request.request.body.zReportNo).toBe(42);
    expect(request.request.body.reportNo).toBe('00042');
    request.flush({ zReportNo: 42, reportNo: '00042' });
    expect(reportNo).toBe('00042');
  });

  it('keeps the legacy file-based total endpoint numeric', () => {
    service.getZRaporuToplamDeger('F120.4', 120, 42, 4).subscribe();
    const request = http.expectOne((call) => call.url === `${root}/z-rapor-toplam`);
    expect(request.request.params.get('zReportNo')).toBe('42');
    expect(request.request.params.has('reportNo')).toBeFalse();
    request.flush(125);
  });
});
