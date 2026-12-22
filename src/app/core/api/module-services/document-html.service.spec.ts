import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../api-base-url.token';
import { IadeIslemleriService } from './iade-islemleri.service';
import { SevkIslemleriService } from './sevk-islemleri.service';
import { FaturaIslemleriService } from './fatura-islemleri.service';
import type { DocumentHtmlResponse } from '../document-html-response';

describe('document HTML endpoints', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [
    provideHttpClient(), provideHttpClientTesting(),
    { provide: API_BASE_URL, useValue: 'https://api.test/api' }
  ] }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('uses read-only scoped JSON routes for all four despatch types', () => {
    const returns = TestBed.inject(IadeIslemleriService);
    const shipments = TestBed.inject(SevkIslemleriService);
    const calls = [
      returns.getFirmaIadeEirsaliyeHtml('F/116', 42, 116),
      returns.getDepoIadeEirsaliyeHtml('F/116', 42, 116),
      shipments.getGidenFirmaSevkEirsaliyeHtml('F/116', 42, 116),
      shipments.getGidenDepolarArasiSevkEirsaliyeHtml('F/116', 42, 116)
    ];
    calls.forEach(call => call.subscribe((response: DocumentHtmlResponse) => expect(response.htmlContent).toBe('<p>Belge</p>')));
    const requests = TestBed.inject(HttpTestingController).match(request =>
      request.url.includes('/F%2F116/42/e-irsaliye/html'));
    expect(requests.length).toBe(4);
    requests.forEach(request => {
      expect(request.request.method).toBe('GET');
      expect(request.request.urlWithParams).toContain('warehouseNo=116');
      expect(request.request.responseType).toBe('json');
      request.flush({ htmlContent: '<p>Belge</p>' });
    });
  });

  it('does not reuse the binary PDF route for invoice HTML', () => {
    TestBed.inject(FaturaIslemleriService).getInvoiceViewingHtml('invoice/uuid').subscribe();
    const request = TestBed.inject(HttpTestingController).expectOne(
      'https://api.test/api/fatura-islemleri/fatura-goruntuleme/invoice%2Fuuid/html');
    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('json');
    request.flush({ htmlContent: '<p>Fatura</p>' });
  });
});
