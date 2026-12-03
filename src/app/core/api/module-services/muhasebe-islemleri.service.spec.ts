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
});
