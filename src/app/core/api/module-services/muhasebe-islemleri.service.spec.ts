import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../api-base-url.token';
import { MuhasebeIslemleriService } from './muhasebe-islemleri.service';

describe('MuhasebeIslemleriService', () => {
  let httpTesting: HttpTestingController;
  let service: MuhasebeIslemleriService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://api.test/api' }
      ]
    });
    httpTesting = TestBed.inject(HttpTestingController);
    service = TestBed.inject(MuhasebeIslemleriService);
  });

  afterEach(() => httpTesting.verify());

  it('reads the live daily overview', () => {
    service.getGunlukOzet({ date: '2026-12-01', warehouseNo: 110 }).subscribe();

    const request = httpTesting.expectOne(
      'https://api.test/api/muhasebe-islemleri/izleme/gunluk-ozet?date=2026-12-01&warehouseNo=110'
    );
    expect(request.request.method).toBe('GET');
    request.flush({});
  });

  it('requests all matching Pavo rows when take is zero', () => {
    service.getPosMikroMutabakat({
      date: '2026-12-01',
      warehouseNo: null,
      status: 'Critical',
      search: null,
      take: 0
    }).subscribe();

    const request = httpTesting.expectOne((candidate) =>
      candidate.url === 'https://api.test/api/muhasebe-islemleri/izleme/pos-mikro-mutabakat' &&
      candidate.params.get('date') === '2026-12-01' &&
      candidate.params.get('status') === 'Critical' &&
      candidate.params.get('take') === '0' &&
      !candidate.params.has('warehouseNo') &&
      !candidate.params.has('search')
    );
    expect(request.request.method).toBe('GET');
    request.flush({});
  });

  it('reads Z report and journal reconciliation directly', () => {
    service.getZRaporYevmiyeMutabakat({ date: '2026-12-01', warehouseNo: 116 }).subscribe();

    const request = httpTesting.expectOne(
      'https://api.test/api/muhasebe-islemleri/izleme/z-rapor-yevmiye-mutabakat?date=2026-12-01&warehouseNo=116'
    );
    expect(request.request.method).toBe('GET');
    request.flush({});
  });

  it('reads period analysis for a date range', () => {
    service.getDonemAnalizi({ startDate: '2026-12-01', endDate: '2026-12-07', warehouseNo: null }).subscribe();

    const request = httpTesting.expectOne(
      'https://api.test/api/muhasebe-islemleri/izleme/donem-analizi?startDate=2026-12-01&endDate=2026-12-07'
    );
    expect(request.request.method).toBe('GET');
    request.flush({});
  });

  it('reads collection/bank, VAT, e-document, journal health, journal detail, and inventory impact', () => {
    service.getTahsilatBankaMutabakat({ startDate: '2026-12-01', endDate: '2026-12-07', warehouseNo: 101 }).subscribe();
    const collectionRequest = httpTesting.expectOne(
      'https://api.test/api/muhasebe-islemleri/izleme/tahsilat-banka-mutabakat?startDate=2026-12-01&endDate=2026-12-07&warehouseNo=101'
    );
    expect(collectionRequest.request.method).toBe('GET');
    collectionRequest.flush({});

    service.getKdvMatrahMutabakat({ startDate: '2026-12-01', endDate: '2026-12-07', warehouseNo: null }).subscribe();
    const vatRequest = httpTesting.expectOne(
      'https://api.test/api/muhasebe-islemleri/izleme/kdv-matrah-mutabakat?startDate=2026-12-01&endDate=2026-12-07'
    );
    expect(vatRequest.request.method).toBe('GET');
    vatRequest.flush({});

    service.getEBelgeButunluk({ startDate: '2026-12-01', endDate: '2026-12-07', warehouseNo: null }).subscribe();
    const eDocumentRequest = httpTesting.expectOne(
      'https://api.test/api/muhasebe-islemleri/izleme/ebelge-butunluk?startDate=2026-12-01&endDate=2026-12-07'
    );
    expect(eDocumentRequest.request.method).toBe('GET');
    eDocumentRequest.flush({});

    service.getYevmiyeSaglik({ startDate: '2026-12-01', endDate: '2026-12-07', warehouseNo: 110 }).subscribe();
    const journalHealthRequest = httpTesting.expectOne(
      'https://api.test/api/muhasebe-islemleri/izleme/yevmiye-saglik?startDate=2026-12-01&endDate=2026-12-07&warehouseNo=110'
    );
    expect(journalHealthRequest.request.method).toBe('GET');
    journalHealthRequest.flush({});

    service.getYevmiyeDetay({ date: '2026-12-01', slipNo: 42, warehouseNo: null, zNo: null }).subscribe();
    const journalDetailRequest = httpTesting.expectOne(
      'https://api.test/api/muhasebe-islemleri/izleme/yevmiye-detay?date=2026-12-01&slipNo=42'
    );
    expect(journalDetailRequest.request.method).toBe('GET');
    journalDetailRequest.flush({});

    service.getStokLojistikEtkisi({ startDate: '2026-12-01', endDate: '2026-12-07', warehouseNo: null }).subscribe();
    const inventoryRequest = httpTesting.expectOne(
      'https://api.test/api/muhasebe-islemleri/izleme/stok-lojistik-etkisi?startDate=2026-12-01&endDate=2026-12-07'
    );
    expect(inventoryRequest.request.method).toBe('GET');
    inventoryRequest.flush({});
  });
});
