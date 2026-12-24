import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../api-base-url.token';
import { MalKabulIslemleriService } from './mal-kabul-islemleri.service';

describe('warehouse receipt automatic return contracts', () => {
  let http: HttpTestingController;
  let service: MalKabulIslemleriService;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'https://api.test/api' }] });
    http = TestBed.inject(HttpTestingController); service = TestBed.inject(MalKabulIslemleriService);
  });
  afterEach(() => http.verify());

  it('passes the optional automatic return flag without changing quantity fields', () => {
    const body = { warehouseNo: 120, allowDiscrepancy: true, createDifferenceReturn: true, lines: [{ movementGuid: 'movement-1', receivedQuantity: 0 }] };
    service.acceptWarehouseReceipt('F50', 123, body).subscribe();
    const request = http.expectOne('https://api.test/api/mal-kabul-islemleri/depo-mal-kabulleri/F50/123/kabul');
    expect(request.request.body).toEqual(body); request.flush({ differenceResolutionStatus: 'return-pending', differenceReturn: { status: 'pending' } });
  });

  it('keeps legacy callers without the new flag unchanged', () => {
    const body = { warehouseNo: 120, allowDiscrepancy: false, lines: [{ movementGuid: 'movement-1', receivedQuantity: 10 }] };
    service.acceptWarehouseReceipt('F50', 123, body).subscribe();
    const request = http.expectOne('https://api.test/api/mal-kabul-islemleri/depo-mal-kabulleri/F50/123/kabul');
    expect(request.request.body).toEqual(body); expect(request.request.body.createDifferenceReturn).toBeUndefined(); request.flush({});
  });

  it('retries a stored plan using POST, target query scope, encoded series and no body', () => {
    service.retryWarehouseReceivingDifferenceReturn('F50/TEST', 123, 120).subscribe();
    const request = http.expectOne('https://api.test/api/mal-kabul-islemleri/depo-mal-kabulleri/F50%2FTEST/123/fark-iadesi/yeniden-dene?warehouseNo=120');
    expect(request.request.method).toBe('POST'); expect(request.request.body).toBeNull(); request.flush({});
  });
});
