import { EventEmitter, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Dialog, DialogModule } from '@angular/cdk/dialog';
import { Subject, of } from 'rxjs';
import type { IEtiketBasimProduct } from '@interfaces';

import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { InPlacePrintService } from '../../../core/document-print/in-place-print.service';
import { ETIKET_TIPLERI } from '../etiket-belgeleri.config';

import { EtiketBelgeleriListComponent } from './etiket-belgeleri-list.component';

describe('EtiketBelgeleriListComponent manual product rows', () => {
  function createRecentProductsComponent(request$: Subject<IEtiketBasimProduct[]>) {
    const service = {
      getSonGelenEtiketUrunleri: jasmine.createSpy('getSonGelenEtiketUrunleri').and.returnValue(request$),
      getEklenenSonOnEtiketBelgesi: jasmine.createSpy('getEklenenSonOnEtiketBelgesi').and.returnValue(of([]))
    };
    TestBed.configureTestingModule({ providers: [
      { provide: AuthService, useValue: { currentUser: signal({ depoNo: 116 }) } },
      { provide: KasaIslemleriService, useValue: service },
      { provide: InPlacePrintService, useValue: {} },
      { provide: Dialog, useValue: {} }
    ] });
    const component = TestBed.runInInjectionContext(() => new EtiketBelgeleriListComponent()) as any;
    return { component, service };
  }

  it('loads 200 recent products once while busy and makes them available for label printing', () => {
    const request$ = new Subject<IEtiketBasimProduct[]>();
    const { component, service } = createRecentProductsComponent(request$);
    component.loadRecentProducts();
    component.loadRecentProducts();
    expect(service.getSonGelenEtiketUrunleri).toHaveBeenCalledOnceWith(116, 200);
    expect(component.isLoadingProducts()).toBeTrue();
    request$.next([{ productCode: '001', productName: 'Test', barcode: '8690000000001',
      price: 25, unitName: 'ADET' } as IEtiketBasimProduct]);
    request$.complete();
    expect(component.isLoadingProducts()).toBeFalse();
    expect(component.products().length).toBe(1);
    expect(component.labelPrintProducts().length).toBe(1);
    expect(component.lastLoadedSource()).toBe('Son mal kabullerden 200 urun');
  });

  it('validates the recent product count independently from the price-change date', () => {
    const request$ = new Subject<IEtiketBasimProduct[]>();
    const { component, service } = createRecentProductsComponent(request$);
    for (const invalid of [0, -1, 1.5, 1001, null]) {
      component.filtersForm.controls.recentProductCount.setValue(invalid);
      component.loadRecentProducts();
    }
    expect(service.getSonGelenEtiketUrunleri).not.toHaveBeenCalled();
    component.filtersForm.controls.startDate.setValue('');
    component.filtersForm.controls.recentProductCount.setValue(350);
    component.loadRecentProducts();
    expect(service.getSonGelenEtiketUrunleri).toHaveBeenCalledOnceWith(116, 350);
    request$.next([]);
    request$.complete();
    expect(component.feedback().tone).toBe('info');
    expect(component.labelPrintProducts()).toEqual([]);
  });

  it('finishes loading after a recent-product error without enabling empty printing', () => {
    const request$ = new Subject<IEtiketBasimProduct[]>();
    const { component } = createRecentProductsComponent(request$);
    component.loadRecentProducts();
    request$.error(new Error('failed'));
    expect(component.isLoadingProducts()).toBeFalse();
    expect(component.feedback().tone).toBe('error');
    expect(component.canPrintLabels()).toBeFalse();
  });

  it('opens recent products from one button and only fetches after a valid dialog submission', async () => {
    const service = {
      getSonGelenEtiketUrunleri: jasmine.createSpy('getSonGelenEtiketUrunleri').and.returnValue(of([])),
      getEklenenSonOnEtiketBelgesi: jasmine.createSpy('getEklenenSonOnEtiketBelgesi').and.returnValue(of([]))
    };
    await TestBed.configureTestingModule({ imports: [EtiketBelgeleriListComponent, DialogModule], providers: [
      { provide: AuthService, useValue: { currentUser: signal({ depoNo: 116 }) } },
      { provide: KasaIslemleriService, useValue: service },
      { provide: InPlacePrintService, useValue: {} }
    ] }).compileComponents();
    const fixture = TestBed.createComponent(EtiketBelgeleriListComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const button = Array.from(root.querySelectorAll('button')).find(item =>
      item.textContent?.trim() === 'Son Gelen Ürünler'
    )!;
    expect(root.querySelector('input[formControlName="recentProductCount"]')).toBeNull();
    button.click();
    fixture.detectChanges();
    expect(service.getSonGelenEtiketUrunleri).not.toHaveBeenCalled();
    let form = document.querySelector<HTMLFormElement>('.recent-products-dialog')!;
    expect(form.querySelector<HTMLInputElement>('input')!.value).toBe('200');
    form.querySelector<HTMLButtonElement>('button[type="button"]')!.click();
    fixture.detectChanges();
    expect(document.querySelector('.recent-products-dialog')).toBeNull();
    expect(service.getSonGelenEtiketUrunleri).not.toHaveBeenCalled();
    button.click();
    fixture.detectChanges();
    form = document.querySelector<HTMLFormElement>('.recent-products-dialog')!;
    const input = form.querySelector<HTMLInputElement>('input')!;
    expect(input.value).toBe('200');
    input.value = '0';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(form.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBeTrue();
    form.dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
    expect(service.getSonGelenEtiketUrunleri).not.toHaveBeenCalled();
    input.value = '350';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
    fixture.detectChanges();
    expect(service.getSonGelenEtiketUrunleri).toHaveBeenCalledOnceWith(116, 350);
    expect(document.querySelector('.recent-products-dialog')).toBeNull();
    fixture.destroy();
  });

  it('adds products immediately while the dialog stays open and stops listening on close', () => {
    const productAdded = new EventEmitter<IEtiketBasimProduct>();
    const closed = new Subject<void>();
    const dialog = {
      open: jasmine.createSpy('open').and.returnValue({ componentInstance: { productAdded }, closed })
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: KasaIslemleriService, useValue: {} },
        { provide: InPlacePrintService, useValue: {} },
        { provide: Dialog, useValue: dialog }
      ]
    });
    const component = TestBed.runInInjectionContext(() => new EtiketBelgeleriListComponent()) as any;
    const product = { productCode: '001', productName: 'Test', price: 10 } as IEtiketBasimProduct;

    component.openAddProductDialog();
    productAdded.emit(product);
    productAdded.emit(product);

    expect(component.products().length).toBe(2);
    expect(component.products()[0].__etiketRowKey).not.toBe(component.products()[1].__etiketRowKey);
    closed.next();
    productAdded.emit(product);
    expect(component.products().length).toBe(2);
  });

  it('isolates the label root from the application layout while printing', async () => {
    const print = jasmine.createSpy('print').and.resolveTo(true);

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: KasaIslemleriService, useValue: {} },
        { provide: InPlacePrintService, useValue: { print } },
        { provide: Dialog, useValue: {} }
      ]
    });

    const component = TestBed.runInInjectionContext(
      () => new EtiketBelgeleriListComponent()
    ) as any;
    const printRoot = document.createElement('section');
    printRoot.className = 'etiket-print-root';
    document.body.appendChild(printRoot);
    spyOn(component, 'waitForNextPaint').and.resolveTo();

    try {
      await component.printWithStylesheet('/assets/rack-label-a5-landscape-print.css');

      expect(print).toHaveBeenCalled();
      const request = print.calls.mostRecent().args[0];
      expect(request.mount).toEqual({
        element: printRoot,
        documentClassName: 'etiket-belgeleri-printing'
      });
      expect(request.styles).toContain('body.etiket-belgeleri-printing > app-root');
    } finally {
      printRoot.remove();
    }
  });

  it('applies and restores the warehouse 165 legacy rack-label calibration', async () => {
    const print = jasmine.createSpy('print').and.callFake(async (request: any) => {
      const printRoot = request.mount.element as HTMLElement;

      expect(printRoot.classList).toContain('has-rack-label-page-calibration');
      expect(printRoot.style.getPropertyValue('--rack-label-page-offset-x')).toBe('0mm');
      expect(printRoot.style.getPropertyValue('--rack-label-page-offset-y')).toBe('3mm');
      request.afterPrint();
      return true;
    });

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal({ depoNo: 165 }) } },
        { provide: KasaIslemleriService, useValue: {} },
        { provide: InPlacePrintService, useValue: { print } },
        { provide: Dialog, useValue: {} }
      ]
    });

    const component = TestBed.runInInjectionContext(
      () => new EtiketBelgeleriListComponent()
    ) as any;
    const printRoot = document.createElement('section');
    printRoot.className = 'etiket-print-root';
    document.body.appendChild(printRoot);
    component.printPreviewLabelConfig.set(
      ETIKET_TIPLERI.find((label) => label.etiketTipi === 'rack_label_a4') ?? null
    );
    spyOn(component, 'waitForNextPaint').and.resolveTo();

    try {
      await component.printWithStylesheet('/assets/rack-label-a4-print.css');

      expect(printRoot.classList).not.toContain('has-rack-label-page-calibration');
      expect(printRoot.style.getPropertyValue('--rack-label-page-offset-x')).toBe('');
      expect(printRoot.style.getPropertyValue('--rack-label-page-offset-y')).toBe('');
    } finally {
      printRoot.remove();
    }
  });

  it('assigns a distinct row key when the same product is added repeatedly', () => {
    const component = Object.create(EtiketBelgeleriListComponent.prototype) as any;
    component.productRowSequence = 0;
    const product = {
      productCode: '001234',
      productName: 'Test Urunu',
      barcode: '8690000000001'
    };

    const firstRow = component.withProductRowKey(product);
    const secondRow = component.withProductRowKey(product);

    expect(firstRow.productCode).toBe(secondRow.productCode);
    expect(firstRow.__etiketRowKey).not.toBe(secondRow.__etiketRowKey);
  });

  it('maps the active promotion returned with the product without another request', () => {
    const component = Object.create(EtiketBelgeleriListComponent.prototype) as any;
    const product = {
      productCode: '001234',
      productName: 'Promosyonlu Urun',
      barcode: '8690000000001',
      price: 100,
      promotion: {
        isActive: true,
        promotionCode: 'PROMO-1',
        promotionType: 'Discount',
        promotionName: 'Haftanin Urunu',
        description: '',
        normalPrice: 100,
        promotionPrice: 79.9,
        discountRate: 20.1,
        discountAmount: 20.1,
        startDate: '2026-10-01T00:00:00',
        expirationDate: '2026-10-15T23:59:59'
      }
    };

    const mapped = component.withApiPromotion(product);

    expect(mapped.promotionPrice).toBe(79.9);
    expect(mapped.expirationDate).toBe('15.10.2026');
    expect(mapped.promotion.promotionName).toBe('Haftanin Urunu');
  });

  it('keeps a cross-product gift active and shows its campaign text without a false discount', () => {
    const component = Object.create(EtiketBelgeleriListComponent.prototype) as any;
    const product = {
      productCode: '016222',
      productName: 'Kampanyali Urun',
      barcode: '4023103246638',
      price: 299.5,
      promotion: {
        isActive: true,
        campaignText: 'Bu urunu alana farkli urun hediye',
        promotionName: 'Hediye Kampanyasi',
        promotionPrice: 299.5,
        effectiveUnitPrice: null,
        expirationDate: '2026-10-08T00:00:00'
      }
    };

    const mapped = component.withApiPromotion(product);

    expect(component.hasActivePromotion(mapped)).toBeTrue();
    expect(component.getCampaignText(mapped)).toBe('Bu urunu alana farkli urun hediye');
    expect(mapped.promotionPrice).toBe(299.5);
    expect(mapped.expirationDate).toBe('08.10.2026');
  });

  it('uses the calculated unit price for a same-product campaign', () => {
    const component = Object.create(EtiketBelgeleriListComponent.prototype) as any;
    const mapped = component.withApiPromotion({
      price: 299.5,
      promotion: {
        isActive: true,
        promotionPrice: 149.75,
        effectiveUnitPrice: 149.75
      }
    });

    expect(mapped.promotionPrice).toBe(149.75);
  });
});

describe('EtiketBelgeleriListComponent promotion source', () => {
  it('loads active promotions only when selected and replaces the price-change rows', () => {
    const priceProducts = [{ productCode: 'A', productName: 'Fiyati Degisen', barcode: '111', price: 10 }];
    const promotionProducts = [{
      productCode: 'B', productName: 'Kampanyali', barcode: '222', price: 20,
      promotion: { isActive: true, campaignText: '2 al 1 ode', effectiveUnitPrice: 10 }
    }];
    const getUrunEtiketleri = jasmine.createSpy('getUrunEtiketleri').and.returnValue(of(priceProducts));
    const getAktifPromosyonluUrunler = jasmine.createSpy('getAktifPromosyonluUrunler')
      .and.returnValue(of(promotionProducts));

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: KasaIslemleriService, useValue: { getUrunEtiketleri, getAktifPromosyonluUrunler } },
        { provide: InPlacePrintService, useValue: {} },
        { provide: Dialog, useValue: {} }
      ]
    });

    const component = TestBed.runInInjectionContext(() => new EtiketBelgeleriListComponent()) as any;
    component.loadByDate();
    expect(component.products().map((product: any) => product.productCode)).toEqual(['A']);
    expect(getAktifPromosyonluUrunler).not.toHaveBeenCalled();

    component.loadActivePromotions();
    expect(getAktifPromosyonluUrunler).toHaveBeenCalledOnceWith(null);
    expect(component.products().map((product: any) => product.productCode)).toEqual(['B']);
    expect(component.promotionProducts().length).toBe(1);
    expect(component.lastLoadedSource()).toBe('Aktif promosyonlar');
  });
});

describe('EtiketBelgeleriListComponent product sorting', () => {
  function createSortComponent(): any {
    const component = Object.create(EtiketBelgeleriListComponent.prototype) as any;
    component.productSortKey = signal(null);
    component.productSortDirection = signal('asc');
    component.productSortOptions = [
      { value: 'productName:asc', label: 'Urun adi: A-Z' },
      { value: 'productName:desc', label: 'Urun adi: Z-A' }
    ];
    component.currentPage = signal(3);
    return component;
  }

  it('cycles a column through ascending, descending and unsorted states', () => {
    const component = createSortComponent();

    component.setProductSort('price');
    expect(component.getProductSortIcon('price')).toBe('↑');
    expect(component.getProductSortStateLabel('price')).toBe('Düşük-Yüksek');
    expect(component.getProductSortAriaState('price')).toBe('ascending');

    component.setProductSort('price');
    expect(component.getProductSortIcon('price')).toBe('↓');
    expect(component.getProductSortStateLabel('price')).toBe('Yüksek-Düşük');
    expect(component.getProductSortAriaState('price')).toBe('descending');

    component.setProductSort('price');
    expect(component.getProductSortIcon('price')).toBe('↕');
    expect(component.getProductSortStateLabel('price')).toBe('Sırala');
    expect(component.getProductSortAriaState('price')).toBe('none');
    expect(component.currentPage()).toBe(1);
  });

  it('uses understandable labels for text and date sorting', () => {
    const component = createSortComponent();

    component.setProductSort('productName');
    expect(component.getProductSortStateLabel('productName')).toBe('A-Z');

    component.setProductSort('priceChangeDate');
    component.setProductSort('priceChangeDate');
    expect(component.getProductSortStateLabel('priceChangeDate')).toBe('Yeni-Eski');
  });

  it('formats a price change date clearly without shifting date-only values', () => {
    const component = createSortComponent();

    expect(component.formatPriceChangeDate('2026-10-15')).toBe('15.10.2026');
    expect(component.formatPriceChangeDate('2026-11-02 07:40:03')).toBe('02.11.2026 07:40');
    expect(component.formatPriceChangeDate('')).toBe('-');
  });

  it('applies an explicit sort menu selection', () => {
    const component = createSortComponent();

    component.setProductSortSelection('productName:desc');

    expect(component.productSortKey()).toBe('productName');
    expect(component.productSortDirection()).toBe('desc');
    expect(component.currentPage()).toBe(1);
  });
});

describe('EtiketBelgeleriListComponent price filters', () => {
  it('lists only products whose comparable old and new prices are equal', () => {
    const component = Object.create(EtiketBelgeleriListComponent.prototype) as any;
    component.productTableFilter = signal('price-unchanged');
    component.productSearchTerm = signal('');
    component.minimumPriceDiscountRate = signal(null);

    const products = component.applyProductFilters([
      { productCode: 'SAME', oldPrice: 50, price: 50, barcode: '1' },
      { productCode: 'SAME-TEXT', oldPrice: '25.50', price: '25.50', barcode: '4' },
      { productCode: 'SAME-CENTS', oldPrice: 10, price: 10.0000001, barcode: '5' },
      { productCode: 'UP', oldPrice: 50, price: 60, barcode: '2' },
      { productCode: 'NO-OLD', oldPrice: 0, price: 50, barcode: '3' }
    ]);

    expect(products.map((product: any) => product.productCode)).toEqual([
      'SAME',
      'SAME-TEXT',
      'SAME-CENTS'
    ]);
  });

  it('does not present a missing old price as an unchanged price', () => {
    const component = Object.create(EtiketBelgeleriListComponent.prototype) as any;

    expect(component.getPriceTrendLabel({ oldPrice: 0, price: 50 })).toBe('Yeni fiyat tanımı');
    expect(component.getPriceTrendLabel({ oldPrice: 50, price: 50 })).toBe('Fiyat aynı');
  });

  it('lists initial price definitions separately from unchanged prices', () => {
    const component = Object.create(EtiketBelgeleriListComponent.prototype) as any;
    component.productTableFilter = signal('price-initial');
    component.productSearchTerm = signal('');
    component.minimumPriceDiscountRate = signal(null);

    const products = component.applyProductFilters([
      { productCode: 'INITIAL', oldPrice: 0, price: 50, barcode: '1' },
      { productCode: 'SAME', oldPrice: 50, price: 50, barcode: '2' },
      { productCode: 'UP', oldPrice: 40, price: 50, barcode: '3' }
    ]);

    expect(products.map((product: any) => product.productCode)).toEqual(['INITIAL']);
  });

  it('filters price decreases by the selected minimum discount rate', () => {
    const component = Object.create(EtiketBelgeleriListComponent.prototype) as any;
    component.productTableFilter = signal('price-decreased');
    component.productSearchTerm = signal('');
    component.minimumPriceDiscountRate = signal(30);

    const products = component.applyProductFilters([
      { productCode: 'EXACT-30', oldPrice: 100, price: 70, barcode: '1' },
      { productCode: 'OVER-30', oldPrice: 100, price: 60, barcode: '2' },
      { productCode: 'UNDER-30', oldPrice: 100, price: 70.1, barcode: '3' },
      { productCode: 'INCREASED', oldPrice: 100, price: 110, barcode: '4' },
      { productCode: 'INITIAL', oldPrice: 0, price: 70, barcode: '5' }
    ]);

    expect(products.map((product: any) => product.productCode)).toEqual([
      'EXACT-30',
      'OVER-30'
    ]);
  });

  it('switches to price decreases when a discount rate is selected', () => {
    const component = Object.create(EtiketBelgeleriListComponent.prototype) as any;
    component.productTableFilter = signal('all');
    component.minimumPriceDiscountRate = signal(null);
    component.currentPage = signal(4);

    component.setMinimumPriceDiscountRate('40');

    expect(component.minimumPriceDiscountRate()).toBe(40);
    expect(component.productTableFilter()).toBe('price-decreased');
    expect(component.currentPage()).toBe(1);
  });

  it('prints every row in the active filter without silently removing unchanged prices', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: KasaIslemleriService, useValue: {} },
        { provide: InPlacePrintService, useValue: {} },
        { provide: Dialog, useValue: {} }
      ]
    });

    const component = TestBed.runInInjectionContext(
      () => new EtiketBelgeleriListComponent()
    ) as any;
    component.products.set([
      {
        productCode: 'CHANGED',
        productName: 'Fiyati Degisen Promosyonlu Urun',
        barcode: '1',
        oldPrice: 50,
        price: 60,
        promotion: { isActive: true }
      },
      {
        productCode: 'UNCHANGED',
        productName: 'Fiyati Ayni Promosyonlu Urun',
        barcode: '2',
        oldPrice: 40,
        price: 40,
        promotion: { isActive: true }
      }
    ]);
    component.setProductTableFilter('promotions');

    expect(component.visibleProducts().map((product: any) => product.productCode)).toEqual([
      'CHANGED',
      'UNCHANGED'
    ]);
    expect(component.priceChangePrintProducts().map((product: any) => product.productCode)).toEqual([
      'CHANGED',
      'UNCHANGED'
    ]);
  });
});

describe('EtiketBelgeleriListComponent document print order', () => {
  it('loads a recent document immediately when it is selected', () => {
    const documentProducts = [
      { productCode: 'A', productName: 'Urun A', barcode: '111', price: 30, oldPrice: 25, pluNo: 0 }
    ];
    const getEtiketBelgesi = jasmine
      .createSpy('getEtiketBelgesi')
      .and.returnValue(of(documentProducts));

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: KasaIslemleriService, useValue: { getEtiketBelgesi } },
        { provide: InPlacePrintService, useValue: {} },
        { provide: Dialog, useValue: {} }
      ]
    });

    const component = TestBed.runInInjectionContext(
      () => new EtiketBelgeleriListComponent()
    ) as any;
    component.filtersForm.controls.documentId.enable({ emitEvent: false });

    component.filtersForm.controls.documentId.setValue(123);

    expect(getEtiketBelgesi).toHaveBeenCalledOnceWith(123);
    expect(component.products().map((product: any) => product.productCode)).toEqual(['A']);
  });

  it('prints products in the active table sort and skips only the hidden row', () => {
    const documentProducts = [
      { productCode: 'A', productName: 'Urun A', barcode: '111', price: 30, oldPrice: 25, pluNo: 0 },
      { productCode: 'B', productName: 'Urun B', barcode: '222', price: 10, oldPrice: 12, pluNo: 0 },
      { productCode: 'A', productName: 'Urun A', barcode: '111', price: 30, oldPrice: 25, pluNo: 0 }
    ];
    const getEtiketBelgesi = jasmine.createSpy('getEtiketBelgesi').and.returnValue(of(documentProducts));

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: KasaIslemleriService, useValue: { getEtiketBelgesi } },
        { provide: InPlacePrintService, useValue: {} },
        { provide: Dialog, useValue: {} }
      ]
    });

    const component = TestBed.runInInjectionContext(
      () => new EtiketBelgeleriListComponent()
    ) as any;
    spyOn(component, 'printWithStylesheet').and.returnValue(Promise.resolve());
    component.filtersForm.controls.documentSearch.setValue('123');
    component.searchDocument();

    expect(getEtiketBelgesi).toHaveBeenCalledWith(123);
    expect(component.products().map((product: any) => product.productCode)).toEqual(['A', 'B', 'A']);
    expect(component.products()[0].__etiketRowKey).not.toBe(component.products()[2].__etiketRowKey);
    expect(component.printPageCount()).toBe(3);

    component.filtersForm.controls.labelType.setValue('a5_quad_pricelabel');
    expect(component.printPageCount()).toBe(1);

    component.setProductSort('price');
    expect(component.visibleProducts().map((product: any) => product.productCode)).toEqual(['B', 'A', 'A']);
    component.printLabels();
    expect(component.printPreviewProducts().map((product: any) => product.productCode)).toEqual(['B', 'A', 'A']);

    component.setProductSort('productName');
    expect(component.visibleProducts().map((product: any) => product.productCode)).toEqual(['A', 'A', 'B']);
    component.printLabels();
    expect(component.printPreviewProducts().map((product: any) => product.productCode)).toEqual(['A', 'A', 'B']);

    component.setProductTableFilter('price-decreased');
    component.printLabels();
    expect(component.visibleProducts().map((product: any) => product.productCode)).toEqual(['B']);
    expect(component.printPreviewProducts().map((product: any) => product.productCode)).toEqual(['B']);

    component.setProductTableFilter('all');

    component.removeProduct(component.products()[0]);
    component.printLabels();
    expect(component.printPreviewProducts().map((product: any) => product.productCode)).toEqual(['A', 'B']);
  });

  it('replaces manual list changes immediately without confirmation', () => {
    const getEtiketBelgesi = jasmine.createSpy('getEtiketBelgesi').and.returnValue(of([]));

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: KasaIslemleriService, useValue: { getEtiketBelgesi } },
        { provide: InPlacePrintService, useValue: {} },
        { provide: Dialog, useValue: {} }
      ]
    });

    const component = TestBed.runInInjectionContext(
      () => new EtiketBelgeleriListComponent()
    ) as any;
    component.products.set([{ productCode: 'A', productName: 'Manuel Urun', barcode: '111' }]);
    component.filtersForm.controls.documentSearch.setValue('456');

    component.searchDocument();

    expect(getEtiketBelgesi).toHaveBeenCalledOnceWith(456);
    expect(component.products()).toEqual([]);
  });

  it('expands label print list by per-row copy count while keeping table and price report unique', () => {
    const documentProducts = [
      { productCode: 'A', productName: 'Urun A', barcode: '111', price: 30, oldPrice: 25, pluNo: 0 },
      { productCode: 'B', productName: 'Urun B', barcode: '222', price: 10, oldPrice: 12, pluNo: 0 }
    ];
    const getEtiketBelgesi = jasmine.createSpy('getEtiketBelgesi').and.returnValue(of(documentProducts));

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: KasaIslemleriService, useValue: { getEtiketBelgesi } },
        { provide: InPlacePrintService, useValue: {} },
        { provide: Dialog, useValue: {} }
      ]
    });

    const component = TestBed.runInInjectionContext(
      () => new EtiketBelgeleriListComponent()
    ) as any;
    spyOn(component, 'printWithStylesheet').and.returnValue(Promise.resolve());
    component.filtersForm.controls.documentSearch.setValue('123');
    component.searchDocument();

    const firstRow = component.products()[0];
    const secondRow = component.products()[1];
    expect(component.getProductCopyCount(firstRow)).toBe(1);
    expect(component.hasCustomCopyCounts()).toBeFalse();

    component.setProductCopyCount(firstRow, 3);
    component.incrementProductCopyCount(secondRow);
    expect(component.getProductCopyCount(firstRow)).toBe(3);
    expect(component.getProductCopyCount(secondRow)).toBe(2);
    expect(component.hasCustomCopyCounts()).toBeTrue();

    expect(component.visibleProducts().map((p: any) => p.productCode)).toEqual(['A', 'B']);
    expect(component.priceChangePrintProducts().map((p: any) => p.productCode)).toEqual(['A', 'B']);
    expect(component.labelPrintProducts().map((p: any) => p.productCode)).toEqual(['A', 'A', 'A', 'B', 'B']);
    expect(component.printPageCount()).toBe(5);

    component.printLabels();
    expect(component.printPreviewProducts().map((p: any) => p.productCode)).toEqual(['A', 'A', 'A', 'B', 'B']);

    component.setProductCopyCount(firstRow, 999);
    expect(component.getProductCopyCount(firstRow)).toBe(50);

    component.setProductCopyCount(firstRow, 0);
    expect(component.getProductCopyCount(firstRow)).toBe(1);

    component.resetAllCopyCounts();
    expect(component.hasCustomCopyCounts()).toBeFalse();
    expect(component.labelPrintProducts().map((p: any) => p.productCode)).toEqual(['A', 'B']);
  });

  it('preserves compact barcode render options for A5 six-up and A4 eight-up grids', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: KasaIslemleriService, useValue: {} },
        { provide: InPlacePrintService, useValue: {} },
        { provide: Dialog, useValue: {} }
      ]
    });

    const component = TestBed.runInInjectionContext(
      () => new EtiketBelgeleriListComponent()
    ) as any;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('compact-grid-barcode');

    component.printPreviewLabelConfig.set(
      ETIKET_TIPLERI.find((label) => label.etiketTipi === 'a5_six_pricelabel') ?? null
    );
    expect(component.getPrintBarcodeOptions(svg)).toEqual({
      barWidth: 0.68,
      barHeight: 19,
      fontSize: 7,
      marginX: 0,
      marginTop: 0
    });

    component.printPreviewLabelConfig.set(
      ETIKET_TIPLERI.find((label) => label.etiketTipi === 'a4_eight_pricelabel') ?? null
    );
    expect(component.getPrintBarcodeOptions(svg)).toEqual({
      barWidth: 0.9,
      barHeight: 19,
      fontSize: 7,
      marginX: 0,
      marginTop: 0
    });

    const rackSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    rackSvg.classList.add('barcode-svg');
    component.printPreviewLabelConfig.set(
      ETIKET_TIPLERI.find((label) => label.etiketTipi === 'rack_label') ?? null
    );
    expect(component.getPrintBarcodeOptions(rackSvg)).toEqual({
      barWidth: 1.1,
      barHeight: 24,
      fontSize: 10,
      marginX: 0,
      marginTop: 0,
      textMargin: 1
    });

    component.printPreviewLabelConfig.set(
      ETIKET_TIPLERI.find((label) => label.etiketTipi === 'a4_pricelabel') ?? null
    );
    expect(component.getPrintBarcodeOptions(rackSvg)).toEqual({
      barWidth: 1,
      barHeight: 35,
      fontSize: 13,
      marginX: 0,
      marginTop: 0
    });
  });

  it('allows printing standalone posters without loading any products', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: KasaIslemleriService, useValue: {} },
        { provide: InPlacePrintService, useValue: {} },
        { provide: Dialog, useValue: {} }
      ]
    });

    const component = TestBed.runInInjectionContext(
      () => new EtiketBelgeleriListComponent()
    ) as any;
    const printSpy = spyOn(component, 'printWithStylesheet').and.returnValue(Promise.resolve());
    component.setPromoTopFoldMm(45);

    for (const posterType of [
      'a5_promo_banner',
      'a4_promo_banner',
      'a4_poster_vertical',
      'a4_announcement_poster',
      'a5_manual_price_poster',
      'a5_brand_discount_card',
      'a4_dual_brand_discount_card'
    ]) {
      component.filtersForm.controls.labelType.setValue(posterType);
      component.setPromoBannerCopies(2);
      component.setPromoPrice(posterType === 'a5_manual_price_poster' ? '99,90' : '');

      expect(component.products().length).toBe(0);
      expect(component.canPrintLabels()).toBeTrue();
      expect(component.printPageCount()).toBe(2);
      expect(component.printLabelCount()).toBe(
        posterType === 'a4_dual_brand_discount_card' ? 4 : 2
      );

      component.printLabels();
      expect(component.printPreviewLabelConfig()?.etiketTipi).toBe(posterType);
    }

    expect(printSpy).toHaveBeenCalledTimes(7);
    expect(component.promoTopFoldMm()).toBe(30);
    expect(component.promoTopFoldOptions()).toEqual([0, 15, 20, 25, 30]);
  });

  it('blocks manual price posters with missing, invalid or non-discount prices', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: KasaIslemleriService, useValue: {} },
        { provide: InPlacePrintService, useValue: {} },
        { provide: Dialog, useValue: {} }
      ]
    });

    const component = TestBed.runInInjectionContext(
      () => new EtiketBelgeleriListComponent()
    ) as any;
    component.filtersForm.controls.labelType.setValue('a5_manual_price_poster');

    expect(component.canPrintLabels()).toBeFalse();
    expect(component.posterPriceValidationMessage()).toContain('satış fiyatı');

    component.setPromoPrice('abc');
    expect(component.canPrintLabels()).toBeFalse();

    component.setPromoPrice('99,90');
    component.setPromoOldPrice('89,90');
    expect(component.canPrintLabels()).toBeFalse();
    expect(component.posterPriceValidationMessage()).toContain('büyük olmalıdır');

    component.setPromoOldPrice('149,90');
    expect(component.canPrintLabels()).toBeTrue();
    expect(component.posterPriceValidationMessage()).toBe('');
  });

  it('prints A5 price posters directly from loaded products and clears stale brand-card subtext', () => {
    const documentProducts = [
      { productCode: '1', productName: 'ÇAYKUR RİZE 1KG', barcode: '101', price: 180, oldPrice: 210, pluNo: 0 },
      { productCode: '2', productName: 'SÜTAŞ SÜT 1L', barcode: '102', price: 35, oldPrice: 35, pluNo: 0 }
    ];
    const getEtiketBelgesi = jasmine.createSpy('getEtiketBelgesi').and.returnValue(of(documentProducts));

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: KasaIslemleriService, useValue: { getEtiketBelgesi } },
        { provide: InPlacePrintService, useValue: {} },
        { provide: Dialog, useValue: {} }
      ]
    });

    const component = TestBed.runInInjectionContext(
      () => new EtiketBelgeleriListComponent()
    ) as any;

    component.setPromoSubtext('FİYATLAR ETİKETLERE YANSITILMIŞTIR');
    component.filtersForm.controls.documentId.setValue(42);
    component.loadSelectedDocument();
    component.filtersForm.controls.labelType.setValue('a5_manual_price_poster');

    expect(component.promoSubtext()).toBe('');
    expect(component.isStandalonePromoBannerReady()).toBeFalse();
    expect(component.posterPriceValidationMessage()).toBe('');
    expect(component.canPrintLabels()).toBeTrue();
    expect(component.printLabelCount()).toBe(2);
  });

  it('filters visible table, label print, and price change report by multiple Turkish leading letters', () => {
    const documentProducts = [
      { productCode: '1', productName: 'İÇİM SÜT 1L', barcode: '101', price: 35, oldPrice: 40, pluNo: 0 },
      { productCode: '2', productName: 'ıspanak 500G', barcode: '102', price: 25, oldPrice: 30, pluNo: 0 },
      { productCode: '3', productName: 'ÇAYKUR RİZE 1KG', barcode: '103', price: 180, oldPrice: 200, pluNo: 0 },
      { productCode: '4', productName: 'ÜLKER ÇİKOLATA', barcode: '104', price: 22, oldPrice: 25, pluNo: 0 },
      { productCode: '5', productName: '3M SÜNGER', barcode: '105', price: 45, oldPrice: 50, pluNo: 0 }
    ];
    const getEtiketBelgesi = jasmine.createSpy('getEtiketBelgesi').and.returnValue(of(documentProducts));

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: KasaIslemleriService, useValue: { getEtiketBelgesi } },
        { provide: InPlacePrintService, useValue: {} },
        { provide: Dialog, useValue: {} }
      ]
    });

    const component = TestBed.runInInjectionContext(
      () => new EtiketBelgeleriListComponent()
    ) as any;
    component.filtersForm.controls.documentSearch.setValue('77');
    component.searchDocument();

    expect(component.availableProductLetters().map((item: any) => item.letter)).toEqual([
      'Ç',
      'I',
      'İ',
      'Ü',
      '0-9'
    ]);

    component.toggleProductLetter('İ');
    expect(component.visibleProducts().map((p: any) => p.productCode)).toEqual(['1']);
    expect(component.labelPrintProducts().map((p: any) => p.productCode)).toEqual(['1']);

    component.toggleProductLetter('Ç');
    expect(component.visibleProducts().map((p: any) => p.productCode)).toEqual(['1', '3']);
    expect(component.priceChangePrintProducts().map((p: any) => p.productCode)).toEqual(['1', '3']);
    expect(component.priceChangeReportScope()).toContain('Baş harf: Ç, İ');
    expect(component.hasActiveTableTools()).toBeTrue();

    component.toggleProductLetter('İ');
    expect(component.visibleProducts().map((p: any) => p.productCode)).toEqual(['3']);

    component.clearProductTableTools();
    expect(component.selectedProductLetters()).toEqual([]);
    expect(component.visibleProducts().length).toBe(5);
  });
});

describe('Etiket Belgeleri label registry', () => {
  it('keeps every ready label component and physical page capacity in the config', () => {
    const readyLabels = ETIKET_TIPLERI.filter((label) => label.kullanimaHazir);

    expect(readyLabels.length).toBeGreaterThan(0);
    expect(readyLabels.every((label) => !!label.component)).toBeTrue();
    expect(readyLabels.every((label) => label.sayfaKapasitesi > 0)).toBeTrue();
    expect(readyLabels.every((label) => !!label.kategori && !!label.formatEtiketi)).toBeTrue();
  });

  it('keeps legacy and physical A5 rack labels as separate options', () => {
    const legacyLabel = ETIKET_TIPLERI.find((label) => label.etiketTipi === 'rack_label_a4');
    const physicalA5Label = ETIKET_TIPLERI.find(
      (label) => label.etiketTipi === 'rack_label_a5_landscape'
    );

    expect(legacyLabel?.ozelCss).toBe('/assets/rack-label-a4-print.css');
    expect(physicalA5Label?.ozelCss).toBe('/assets/rack-label-a5-landscape-print.css');
    expect(physicalA5Label?.component).toBe(legacyLabel?.component);
    expect(physicalA5Label?.sayfaKapasitesi).toBe(12);
    expect(physicalA5Label?.kullanimaHazir).toBeFalse();
  });

  it('registers a standalone A4 landscape campaign card without replacing the A5 card', () => {
    const a5Campaign = ETIKET_TIPLERI.find((label) => label.etiketTipi === 'a5_promo_banner');
    const a4Campaign = ETIKET_TIPLERI.find((label) => label.etiketTipi === 'a4_promo_banner');

    expect(a4Campaign?.kullanimaHazir).toBeTrue();
    expect(a4Campaign?.ozelCss).toBe('/assets/a4-promo-banner-print.css');
    expect(a4Campaign?.formatEtiketi).toBe('A4 yatay');
    expect(a4Campaign?.manuelTasarim).toBeTrue();
    expect(a4Campaign?.component).toBe(a5Campaign?.component);
  });

  it('registers compact A5 six-up and A4 eight-up price layouts', () => {
    const a5Six = ETIKET_TIPLERI.find((label) => label.etiketTipi === 'a5_six_pricelabel');
    const a4Eight = ETIKET_TIPLERI.find((label) => label.etiketTipi === 'a4_eight_pricelabel');

    expect(a5Six?.kullanimaHazir).toBeTrue();
    expect(a5Six?.sayfaKapasitesi).toBe(6);
    expect(a5Six?.ozelCss).toBe('/assets/a5-six-price-print.css');
    expect(a4Eight?.kullanimaHazir).toBeTrue();
    expect(a4Eight?.sayfaKapasitesi).toBe(8);
    expect(a4Eight?.ozelCss).toBe('/assets/a4-eight-price-print.css');
    expect(a4Eight?.component).toBe(a5Six?.component);
  });
});
