import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../api-base-url.token';
import type { DocumentHtmlResponse } from '../document-html-response';
import { MalKabulIslemleriService } from './mal-kabul-islemleri.service';

describe('warehouse receipt read-only documents', () => {
  let http: HttpTestingController;
  let service: MalKabulIslemleriService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(), provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: 'https://api.test/api' }
    ] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(MalKabulIslemleriService);
  });

  afterEach(() => http.verify());

  it('reads a PDF with the receiving warehouse and an encoded series', () => {
    const pdf = new Blob(['pdf'], { type: 'application/pdf' });
    let result: Blob | undefined;
    service.getWarehouseReceiptEDespatchPdf('F50/TEST', 123, 120)
      .subscribe((value: Blob) => result = value);
    const request = http.expectOne('https://api.test/api/mal-kabul-islemleri/depo-mal-kabulleri/F50%2FTEST/123/e-irsaliye/pdf?warehouseNo=120');
    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('blob');
    expect(request.request.body).toBeNull();
    request.flush(pdf);
    expect(result).toBe(pdf);
  });

  it('reads the alternative HTML as the shared JSON response contract', () => {
    let html = '';
    service.getWarehouseReceiptEDespatchHtml('F50', 123, 120)
      .subscribe((value: DocumentHtmlResponse) => html = value.htmlContent);
    const request = http.expectOne('https://api.test/api/mal-kabul-islemleri/depo-mal-kabulleri/F50/123/e-irsaliye/html?warehouseNo=120');
    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('json');
    request.flush({ htmlContent: '<p>Irsaliye</p>' });
    expect(html).toBe('<p>Irsaliye</p>');
  });
});
