import { of, Subject, throwError } from 'rxjs';
import type { ITrendyolGoBarcodeProductInfoApiDto } from '@interfaces';
import type { EntegrasyonIslemleriService } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';
import { TrendyolGoReportProducts } from './trendyol-go-report-data';

describe('Trendyol report product lookup', () => {
  let service: jasmine.SpyObj<Pick<EntegrasyonIslemleriService, 'lookupTrendyolGoProductsByBarcodes'>>;
  let products: TrendyolGoReportProducts;
  beforeEach(() => {
    service = jasmine.createSpyObj('service', ['lookupTrendyolGoProductsByBarcodes']);
    service.lookupTrendyolGoProductsByBarcodes.and.returnValue(of([]));
    products = new TrendyolGoReportProducts(service);
  });

  it('does no lookup until demanded, deduplicates and caches complete identities', async () => {
    expect(service.lookupTrendyolGoProductsByBarcodes).not.toHaveBeenCalled();
    service.lookupTrendyolGoProductsByBarcodes.and.returnValue(of([{ barcode: '1', stockCode: 'ST1', productName: 'Product' }]));
    await products.load(['1', '1']);
    await products.load(['1']);
    expect(service.lookupTrendyolGoProductsByBarcodes.calls.allArgs()).toEqual([[['1']]]);
    expect(products.values().get('1')?.productName).toBe('Product');
  });

  it('retries unresolved identities on explicit refresh', async () => {
    await products.load(['1']);
    await products.load(['1']);
    expect(service.lookupTrendyolGoProductsByBarcodes).toHaveBeenCalledTimes(1);
    service.lookupTrendyolGoProductsByBarcodes.and.returnValue(of([{ barcode: '1', stockCode: 'ST1', productName: 'Found' }]));
    await products.load(['1'], true);
    expect(service.lookupTrendyolGoProductsByBarcodes).toHaveBeenCalledTimes(2);
    expect(products.values().get('1')?.productName).toBe('Found');
  });

  it('retries after failed reads without poisoning the cache', async () => {
    service.lookupTrendyolGoProductsByBarcodes.and.returnValue(throwError(() => new Error('offline')));
    await products.load(['1']);
    expect(products.error()).toContain('alınamadı');
    expect(products.loading()).toBeFalse();
    service.lookupTrendyolGoProductsByBarcodes.and.returnValue(of([{ barcode: '1', stockCode: 'ST1', productName: 'Found' }]));
    await products.load(['1'], true);
    expect(products.error()).toBe('');
    expect(products.values().get('1')?.productName).toBe('Found');
  });

  it('shares in-flight lookups across concurrent detail/export requests', async () => {
    const result = new Subject<ITrendyolGoBarcodeProductInfoApiDto[]>();
    service.lookupTrendyolGoProductsByBarcodes.and.returnValue(result);
    const first = products.load(['1']);
    const second = products.load(['1']);
    result.next([{ barcode: '1', stockCode: 'ST1', productName: 'Found' }]);
    result.complete();
    await Promise.all([first, second]);
    expect(service.lookupTrendyolGoProductsByBarcodes).toHaveBeenCalledTimes(1);
  });

  it('bounds large exports at 2000 barcodes per bulk request', async () => {
    const barcodes = Array.from({ length: 2001 }, (_, index) => String(index));
    await products.load(barcodes);
    expect(service.lookupTrendyolGoProductsByBarcodes.calls.allArgs().map(([codes]) => codes.length)).toEqual([2000, 1]);
  });

  it('clears unrelated errors when switching to a fully cached batch', async () => {
    products.seed([{ barcode: 'good', stockCode: 'ST1', productName: 'Good' }]);
    service.lookupTrendyolGoProductsByBarcodes.and.returnValue(throwError(() => new Error('offline')));
    await products.load(['bad']);
    expect(products.error()).not.toBe('');
    await products.load(['good']);
    expect(products.error()).toBe('');
    expect(service.lookupTrendyolGoProductsByBarcodes).toHaveBeenCalledTimes(1);
  });

  it('serializes three concurrent batches without replacing an active request', async () => {
    const first = new Subject<ITrendyolGoBarcodeProductInfoApiDto[]>();
    const second = new Subject<ITrendyolGoBarcodeProductInfoApiDto[]>();
    service.lookupTrendyolGoProductsByBarcodes.and.returnValues(first, second, of([]));
    const requests = [products.load(['1']), products.load(['2']), products.load(['3'])];
    first.next([]); first.complete();
    await requests[0];
    await Promise.resolve();
    expect(service.lookupTrendyolGoProductsByBarcodes).toHaveBeenCalledTimes(2);
    second.next([]); second.complete();
    await Promise.all(requests);
    expect(service.lookupTrendyolGoProductsByBarcodes.calls.allArgs()).toEqual([[['1']], [['2']], [['3']]]);
  });
});
