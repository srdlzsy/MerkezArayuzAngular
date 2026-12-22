import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { IEtiketBasimProduct } from '@interfaces';

import { API_BASE_URL } from '../api-base-url.token';
import { KasaIslemleriService } from './kasa-islemleri.service';

describe('KasaIslemleriService label product sources', () => {
  let httpTesting: HttpTestingController;
  let service: KasaIslemleriService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://api.test/api' }
      ]
    });
    httpTesting = TestBed.inject(HttpTestingController);
    service = TestBed.inject(KasaIslemleriService);
  });

  afterEach(() => httpTesting.verify());

  it('gets recent received products with an adjustable count and keeps print details', () => {
    let products: IEtiketBasimProduct[] = [];
    service.getSonGelenEtiketUrunleri(116, 350).subscribe((result: IEtiketBasimProduct[]) => products = result);
    const request = httpTesting.expectOne(call =>
      call.url.endsWith('/etiket-belgeleri/son-gelen-urunler'));
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('warehouseNo')).toBe('116');
    expect(request.request.params.get('take')).toBe('350');
    request.flush([{ productCode: '001', barcode: '8690000000001', price: 25,
      unitName: 'ADET', packageFactor: '12', promotion: { isActive: true, effectiveUnitPrice: 20 } }]);
    expect(products[0].barcode).toBe('8690000000001');
    expect(products[0].packageFactor).toBe('12');
    expect(products[0].promotion?.effectiveUnitPrice).toBe(20);
  });

  it('defaults recent products to 200 and lets the API resolve the session warehouse', () => {
    service.getSonGelenEtiketUrunleri().subscribe();
    const request = httpTesting.expectOne(call => call.url.endsWith('/son-gelen-urunler'));
    expect(request.request.params.get('take')).toBe('200');
    expect(request.request.params.has('warehouseNo')).toBeFalse();
    request.flush([]);
  });

  it('gets active promotions for a warehouse and supplies safe label defaults', () => {
    let products: IEtiketBasimProduct[] = [];
    service.getAktifPromosyonluUrunler(120).subscribe((result: IEtiketBasimProduct[]) => {
      products = result;
    });

    const request = httpTesting.expectOne((call) =>
      call.url === 'https://api.test/api/kasa-islemleri/etiket-belgeleri/aktif-promosyonlu-urunler'
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('warehouseNo')).toBe('120');
    request.flush([{
      productCode: '016222', productName: 'Kampanyali Urun', pluNo: 168037,
      barcode: '4023103246638', price: 299.5, unitName: 'ADET',
      promotion: {
        isActive: true, promotionCode: '68', promotionType: 'PUF1',
        campaignText: '2 al 1 ode', normalPrice: 299.5,
        promotionPrice: 149.75, effectiveUnitPrice: 149.75
      }
    }]);

    expect(products.length).toBe(1);
    expect(products[0].productCode).toBe('016222');
    expect(products[0].unitPriceFactor).toBe(0);
    expect(products[0].oldPrice).toBe(0);
    expect(products[0].promotion?.campaignText).toBe('2 al 1 ode');
  });

  it('gets one manually selected product with label pricing details', () => {
    let product: IEtiketBasimProduct | undefined;
    service.getEtiketUrunDetayi('016222', 120).subscribe((result: IEtiketBasimProduct) => {
      product = result;
    });

    const request = httpTesting.expectOne((call) =>
      call.url === 'https://api.test/api/kasa-islemleri/etiket-belgeleri/urun-detayi'
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('warehouseNo')).toBe('120');
    expect(request.request.params.get('productCode')).toBe('016222');
    request.flush({
      productCode: '016222',
      productName: 'Kampanyali Urun',
      oldPrice: 120,
      price: 100,
      promotion: { isActive: true, effectiveUnitPrice: 80 }
    });

    expect(product?.oldPrice).toBe(120);
    expect(product?.promotion?.effectiveUnitPrice).toBe(80);
  });
});
