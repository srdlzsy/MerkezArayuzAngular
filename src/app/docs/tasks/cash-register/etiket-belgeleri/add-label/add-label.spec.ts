import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { DialogRef } from '@angular/cdk/dialog';
import { signal } from '@angular/core';
import { Subject, of, throwError } from 'rxjs';
import type { IEtiketBasimProduct, ProductLookupItemDto } from '@interfaces';

import { AddLabel } from './add-label';
import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';

describe('AddLabel', () => {
  let component: AddLabel;
  let fixture: ComponentFixture<AddLabel>;
  let dialogRef: jasmine.SpyObj<DialogRef>;
  let kasaIslemleriService: jasmine.SpyObj<KasaIslemleriService>;
  let aramaService: jasmine.SpyObj<AramaService>;

  beforeEach(async () => {
    dialogRef = jasmine.createSpyObj<DialogRef>('DialogRef', ['close']);
    kasaIslemleriService = jasmine.createSpyObj<KasaIslemleriService>(
      'KasaIslemleriService',
      ['getEtiketUrunDetayi']
    );
    aramaService = jasmine.createSpyObj<AramaService>('AramaService', ['searchPrices']);
    aramaService.searchPrices.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [AddLabel],
      providers: [
        {
          provide: DialogRef,
          useValue: dialogRef
        },
        {
          provide: AramaService,
          useValue: aramaService
        },
        { provide: KasaIslemleriService, useValue: kasaIslemleriService },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({
              depoNo: 110,
              depoIsmi: 'Test Depo',
              permissions: [],
              sorumluluklar: []
            })
          }
        }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddLabel);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('keeps the pending price search on Enter and allows a new search after completion', fakeAsync(() => {
    const page = component as any;
    const results = new Subject<ProductLookupItemDto[]>();
    aramaService.searchPrices.and.returnValue(results);
    page.searchText = 'süt';
    page.onSearchChange();
    tick(300);
    page.searchText += ' ';
    page.onSearchChange();
    tick(300);
    page.onSearchEnter();
    page.onSearchEnter();
    expect(aramaService.searchPrices).toHaveBeenCalledTimes(1);
    results.next([{ stockCode: '123' } as ProductLookupItemDto]);
    results.complete();
    expect(page.findProducts[0].stockCode).toBe('123');
    page.onSearchEnter();
    expect(aramaService.searchPrices).toHaveBeenCalledTimes(2);
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('selects first and only adds the resolved label when explicitly confirmed, without closing', () => {
    const resolvedProduct = {
      productCode: '016222',
      productName: 'Kampanyali Urun',
      oldPrice: 120,
      price: 100,
      promotion: {
        isActive: true,
        promotionCode: 'PROMO-1',
        promotionType: 'Discount',
        promotionName: 'Haftanin Urunu',
        description: '',
        normalPrice: 100,
        promotionPrice: 80,
        discountRate: 20,
        discountAmount: 20,
        startDate: null,
        expirationDate: null
      }
    } as any;
    kasaIslemleriService.getEtiketUrunDetayi.and.returnValue(of(resolvedProduct));
    const added = jasmine.createSpy('productAdded');
    component.productAdded.subscribe(added);

    (component as any).selectProduct({ stockCode: '016222' });

    expect(kasaIslemleriService.getEtiketUrunDetayi).not.toHaveBeenCalled();
    expect(added).not.toHaveBeenCalled();
    (component as any).addSelectedProduct();

    expect(kasaIslemleriService.getEtiketUrunDetayi).toHaveBeenCalledWith('016222', 110);
    expect(added).toHaveBeenCalledOnceWith(resolvedProduct);
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect((component as any).selectedProduct).toBeNull();
    expect((component as any).addedCount).toBe(1);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.primary-button').disabled).toBeTrue();
    expect(fixture.nativeElement.querySelector('.feedback-success').textContent).toContain('Kampanyali Urun');
  });

  it('supports consecutive additions and prevents duplicate clicks during a request', () => {
    const request = new Subject<IEtiketBasimProduct>();
    const first = { productCode: '001', productName: 'Birinci' } as IEtiketBasimProduct;
    const second = { productCode: '002', productName: 'Ikinci' } as IEtiketBasimProduct;
    const added = jasmine.createSpy('productAdded');
    component.productAdded.subscribe(added);
    kasaIslemleriService.getEtiketUrunDetayi.and.returnValue(request);

    (component as any).selectProduct({ stockCode: '001' });
    (component as any).addSelectedProduct();
    (component as any).addSelectedProduct();
    (component as any).selectProduct({ stockCode: '002' });
    expect(kasaIslemleriService.getEtiketUrunDetayi).toHaveBeenCalledTimes(1);
    request.next(first);
    request.complete();

    kasaIslemleriService.getEtiketUrunDetayi.and.returnValue(of(second));
    (component as any).selectProduct({ stockCode: '002' });
    (component as any).addSelectedProduct();

    expect(added.calls.allArgs()).toEqual([[first], [second]]);
    expect((component as any).addedCount).toBe(2);
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('keeps the selection on error so the product can be retried', () => {
    kasaIslemleriService.getEtiketUrunDetayi.and.returnValue(throwError(() => new Error('Network')));
    const added = jasmine.createSpy('productAdded');
    component.productAdded.subscribe(added);
    const product = { stockCode: '016222' };

    (component as any).selectProduct(product);
    (component as any).addSelectedProduct();

    expect((component as any).selectedProduct).toBe(product);
    expect((component as any).isResolvingProduct).toBeFalse();
    expect((component as any).feedbackMessage).toContain('tekrar deneyin');
    expect(added).not.toHaveBeenCalled();
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('cancels outdated search results when the query is cleared or changed', fakeAsync(() => {
    const request = new Subject<ProductLookupItemDto[]>();
    aramaService.searchPrices.and.returnValue(request);
    (component as any).searchText = 'sut';
    (component as any).onSearchChange();
    tick(280);
    expect(request.observed).toBeTrue();

    (component as any).searchText = '';
    (component as any).onSearchChange();
    expect(request.observed).toBeFalse();
    request.next([{ stockCode: 'OLD' } as ProductLookupItemDto]);
    expect((component as any).findProducts).toEqual([]);
    expect((component as any).isSearching).toBeFalse();
  }));

  it('cancels an unfinished addition when the dialog is destroyed', () => {
    const request = new Subject<IEtiketBasimProduct>();
    kasaIslemleriService.getEtiketUrunDetayi.and.returnValue(request);
    (component as any).selectProduct({ stockCode: '001' });
    (component as any).addSelectedProduct();
    expect(request.observed).toBeTrue();
    fixture.destroy();
    expect(request.observed).toBeFalse();
  });

  it('renders the full dialog heading and supports clearing and Enter-triggered search', () => {
    const heading = fixture.nativeElement.querySelector('.dialog-head h3') as HTMLElement;
    expect(heading.textContent?.trim()).toBe('Etiket için ürün seç');

    aramaService.searchPrices.and.returnValue(of([{ stockCode: '001', stockName: 'Sut', price: 10 } as ProductLookupItemDto]));
    (component as any).searchText = 'sut';
    (component as any).onSearchEnter();
    expect(aramaService.searchPrices).toHaveBeenCalledOnceWith('sut', 110);
    expect((component as any).findProducts.length).toBe(1);

    (component as any).clearSearch();
    expect((component as any).searchText).toBe('');
    expect((component as any).findProducts).toEqual([]);
  });
});

