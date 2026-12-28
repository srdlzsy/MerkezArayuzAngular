import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../../../../../core/api/api-base-url.token';
import { EntegrasyonIslemleriService } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';

describe('Trendyol Go price/stock API', () => {
  let service: EntegrasyonIslemleriService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost/api' }
      ]
    });
    service = TestBed.inject(EntegrasyonIslemleriService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads selectable stores from bulk-dispatch-stores using the configured API base', () => {
    const stores = [{ storeId: 1, warehouseNo: 110, storeName: 'Birinci Magaza' }];
    let received: unknown;
    service.getTrendyolGoBulkDispatchStores().subscribe((value: unknown) => { received = value; });
    const request = http.expectOne('http://localhost/api/entegrasyon-islemleri/trendyol-go/bulk-dispatch-stores');
    expect(request.request.method).toBe('GET');
    request.flush(stores);
    expect(received).toEqual(stores);
  });

  it('previews the full actionable catalog for the selected store by default', () => {
    service.getTrendyolGoPriceStockPreview(402535).subscribe();
    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/entegrasyon-islemleri/trendyol-go/price-stock/preview')
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('storeId')).toBe('402535');
    expect(request.request.params.has('page')).toBeFalse();
    expect(request.request.params.has('size')).toBeFalse();
    expect(request.request.params.get('view')).toBe('actionable');
    request.flush({ items: [], storeId: 402535, snapshotStatus: 'Preparing' });
  });

  it('requests an explicit diagnostic preview view when selected', () => {
    service.getTrendyolGoPriceStockPreview(402535, 'issues').subscribe();
    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/entegrasyon-islemleri/trendyol-go/price-stock/preview')
    );
    expect(request.request.params.get('view')).toBe('issues');
    request.flush({ items: [], storeId: 402535, snapshotStatus: 'Preparing' });
  });

  it('dispatches the explicit price-stock mode with the preview hash', () => {
    const body = {
      storeId: 402535,
      previewHash: 'A1B2',
      mode: 'all-existing' as const,
      sendAll: false,
      barcodes: []
    };
    service.dispatchTrendyolGoPriceStock(body).subscribe();
    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/entegrasyon-islemleri/trendyol-go/price-stock/dispatch')
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush({ upstreamResponses: [{ batchRequestId: 'batch-1' }] });
  });

  it('previews Mikro products missing from the selected TGO store catalog', () => {
    service.getTrendyolGoCatalogPreview(402535, 'issues', 250, '  ayran  ').subscribe();
    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/entegrasyon-islemleri/trendyol-go/catalog/preview')
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('storeId')).toBe('402535');
    expect(request.request.params.get('view')).toBe('issues');
    expect(request.request.params.get('take')).toBe('250');
    expect(request.request.params.get('search')).toBe('ayran');
    request.flush({ storeId: 402535, previewHash: 'CAT-1', readyCount: 0, items: [] });
  });

  it('loads the complete catalog preview when no explicit take is supplied', () => {
    service.getTrendyolGoCatalogPreview(402535).subscribe();
    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/entegrasyon-islemleri/trendyol-go/catalog/preview')
    );
    expect(request.request.params.get('take')).toBe('0');
    request.flush({ storeId: 402535, previewHash: 'CAT-ALL', readyCount: 0, items: [] });
  });

  it('dispatches only the selected catalog-ready barcodes', () => {
    const body = {
      storeId: 402535,
      previewHash: 'CAT-1',
      sendAll: false,
      barcodes: ['8690000000001']
    };
    service.dispatchTrendyolGoCatalog(body).subscribe();
    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/entegrasyon-islemleri/trendyol-go/catalog/dispatch')
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush({ upstreamResponses: [{ batchRequestId: 'catalog-batch-1' }] });
  });

  it('queues a price-stock snapshot refresh for the selected store', () => {
    service.refreshTrendyolGoPriceStockPreview(402535).subscribe();
    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/entegrasyon-islemleri/trendyol-go/price-stock/preview/refresh')
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.params.get('storeId')).toBe('402535');
    expect(request.request.body).toBeNull();
    request.flush({ storeId: 402535, snapshotStatus: 'Preparing' });
  });

  it('previews direct price and stock directly from Mikro ERP', () => {
    service.getTrendyolGoDirectPriceStockPreview({
      storeId: 402535,
      mode: 'changed',
      sinceDate: '2026-11-03',
      search: 'ayran',
      take: 200
    }).subscribe();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/entegrasyon-islemleri/trendyol-go/price-stock/direct-preview')
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('storeId')).toBe('402535');
    expect(request.request.params.get('mode')).toBe('changed');
    expect(request.request.params.get('sinceDate')).toBe('2026-11-03');
    expect(request.request.params.get('search')).toBe('ayran');
    expect(request.request.params.get('take')).toBe('200');
    request.flush({ storeId: 402535, warehouseNo: 1, storeName: 'Test', mode: 'changed', totalCount: 1, items: [] });
  });

  it('sends the full web price option explicitly for preview', () => {
    service.getTrendyolGoDirectPriceStockPreview({ storeId: 402535, syncWebProductPrices: true }).subscribe();
    const request = http.expectOne(candidate => candidate.url.endsWith('/price-stock/direct-preview'));
    expect(request.request.params.get('syncWebProductPrices')).toBe('true');
    request.flush({ items: [] });
  });

  it('loads all changed Mikro products when no explicit take is supplied', () => {
    service.getTrendyolGoDirectPriceStockPreview({ storeId: 402535 }).subscribe();
    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/entegrasyon-islemleri/trendyol-go/price-stock/direct-preview')
    );
    expect(request.request.params.get('take')).toBe('0');
    request.flush({ storeId: 402535, warehouseNo: 1, storeName: 'Test', mode: 'changed', totalCount: 0, items: [] });
  });

  it('dispatches direct price and stock from Mikro to Trendyol Go for all stores', () => {
    const body = {
      allStores: true,
      mode: 'changed' as const,
      sinceDate: '2026-11-03',
      barcodes: []
    };
    service.dispatchTrendyolGoDirectPriceStock(body).subscribe();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/entegrasyon-islemleri/trendyol-go/price-stock/direct-dispatch')
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush({ targetStoresCount: 3, totalItemsDispatched: 50, storeResults: [] });
  });

  it('lists durable Trendyol Go batch workflows', () => {
    service.getTrendyolGoBatchWorkflows(75).subscribe();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/entegrasyon-islemleri/trendyol-go/batch-workflows')
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('take')).toBe('75');
    request.flush([]);
  });

  it('requeues a stopped branch POS synchronization task', () => {
    const taskId = '11111111-2222-3333-4444-555555555555';
    service.retryTrendyolGoBranchPosSyncTask(taskId).subscribe();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith(
        `/entegrasyon-islemleri/trendyol-go/branch-pos-sync-tasks/${taskId}/retry`
      )
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush({ id: taskId, status: 'Pending', attemptCount: 0, itemCount: 67 });
  });

  it('saves and removes a Mikro to Trendyol brand mapping', () => {
    const body = {
      id: null,
      mikroBrandCode: 'ARKO',
      trendyolBrandId: 123,
      trendyolBrandName: 'Arko'
    };
    service.upsertTrendyolGoBrandMapping(body).subscribe();

    const putRequest = http.expectOne((candidate) =>
      candidate.url.endsWith('/entegrasyon-islemleri/trendyol-go/management/brand-mappings')
    );
    expect(putRequest.request.method).toBe('PUT');
    expect(putRequest.request.body).toEqual(body);
    putRequest.flush({ ...body, id: '11111111-1111-1111-1111-111111111111' });

    service.deleteTrendyolGoBrandMapping('11111111-1111-1111-1111-111111111111').subscribe();
    const deleteRequest = http.expectOne((candidate) =>
      candidate.url.endsWith(
        '/entegrasyon-islemleri/trendyol-go/management/brand-mappings/11111111-1111-1111-1111-111111111111'
      )
    );
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
  });
});
