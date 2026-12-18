import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { IEtiketBasimProduct } from '@interfaces';

import { KompaktFiyatEtiketiComponent } from './kompakt-fiyat-etiketi.component';

describe('KompaktFiyatEtiketiComponent', () => {
  let fixture: ComponentFixture<KompaktFiyatEtiketiComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [KompaktFiyatEtiketiComponent]
    });
    fixture = TestBed.createComponent(KompaktFiyatEtiketiComponent);
  });

  it('places six labels on each A5 page', () => {
    fixture.componentRef.setInput('layout', 'a5-six');
    fixture.componentRef.setInput('productsToPrint', createProducts(7));
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('.layout-a5-six').length).toBe(2);
    expect(element.querySelectorAll('.compact-price-card').length).toBe(12);
    expect(element.querySelectorAll('.compact-price-card:not(.is-empty)').length).toBe(7);
  });

  it('places eight labels on each A4 page', () => {
    fixture.componentRef.setInput('layout', 'a4-eight');
    fixture.componentRef.setInput('productsToPrint', createProducts(9));
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('.layout-a4-eight').length).toBe(2);
    expect(element.querySelectorAll('.compact-price-card').length).toBe(16);
    expect(element.querySelectorAll('.compact-grid-barcode').length).toBe(9);
  });

  it('shows the old price only for a real price decrease', () => {
    const products = createProducts(2);
    products[0] = { ...products[0], oldPrice: 20, price: 15 };
    products[1] = { ...products[1], oldPrice: 10, price: 15 };
    fixture.componentRef.setInput('productsToPrint', products);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('.compact-old-price').length).toBe(1);
  });
});

function createProducts(count: number): IEtiketBasimProduct[] {
  return Array.from({ length: count }, (_, index) => ({
    productCode: `00000${index + 1}`,
    productName: `Test Ürün ${index + 1}`,
    barcode: `86900000000${index + 1}`,
    price: 10 + index,
    oldPrice: 10 + index,
    priceChangeDate: '2026-12-18',
    origin: 'TÜRKİYE',
    unitPriceFactor: 10 + index,
    alternativeUnitName: 'ADET',
    unitName: 'ADET'
  } as IEtiketBasimProduct));
}
