import { TestBed } from '@angular/core/testing';
import type { IEtiketBasimProduct } from '@interfaces';

import { createPromoSampleProduct, formatPromoShortDate } from '../etiket-promo.util';
import { A5PromosyonEtiketiComponent } from './a5-promosyon-etiketi.component';

function createSampleProduct(overrides: Partial<IEtiketBasimProduct> = {}): IEtiketBasimProduct {
  return createPromoSampleProduct(overrides);
}

describe('A5PromosyonEtiketiComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [A5PromosyonEtiketiComponent]
    }).compileComponents();
  });

  it('renders legal price fields, top fold zone, stacked hero campaign, and bold date badge', () => {
    const fixture = TestBed.createComponent(A5PromosyonEtiketiComponent);
    fixture.componentInstance.productsToPrint = [
      createSampleProduct({
        promotion: {
          isActive: true,
          promotionCode: 'P001',
          promotionType: 'BuyXGetY',
          promotionName: '1+1 Kampanya',
          description: '',
          campaignText: 'AYNI ÜRÜNDEN 1 ALANA 1 BEDAVA',
          requiredQuantity: 2,
          discountedQuantity: 1,
          discountType: 'Percentage',
          discountValue: 100,
          normalPrice: 99,
          promotionPrice: 99,
          effectiveUnitPrice: 49.5,
          discountRate: 50,
          discountAmount: 49.5,
          startDate: '2026-12-16',
          expirationDate: '2027-01-03'
        }
      })
    ];
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.a5-promo-fold-zone')).not.toBeNull();
    expect(host.querySelector('.a5-promo-product-name')?.textContent).toContain('GLİNT BİTKİSEL');
    expect(host.querySelector('.a5-promo-price-value')?.textContent?.trim()).toBe('99,00');
    expect(host.querySelector('.a5-promo-callout-ribbon')?.textContent).toContain('AYNI ÜRÜNDEN');
    const lines = [...host.querySelectorAll('.a5-promo-headline-line')].map((el) =>
      el.textContent?.trim()
    );
    expect(lines).toEqual(['1 ALANA', '1 BEDAVA']);
    expect(host.querySelector('.a5-promo-subtext')?.textContent?.trim()).toContain('49,50 TL');
    expect(host.querySelector('.a5-promo-date-value')?.textContent?.trim()).toBe(
      '16.12.2026 - 03.01.2027'
    );
    expect(host.querySelector('.a5-promo-domestic-logo')).not.toBeNull();
    expect(host.querySelector('svg.a5-promo-barcode')?.getAttribute('data-code')).toBe(
      '8684451439897'
    );
  });

  it('prefers custom headline, subtext, date range, solid card style, and zero fold when configured', () => {
    const fixture = TestBed.createComponent(A5PromosyonEtiketiComponent);
    fixture.componentInstance.productsToPrint = [createSampleProduct()];
    fixture.componentInstance.promoHeadline = '2 ALANA 1 BEDAVA';
    fixture.componentInstance.promoSubtext = 'AYNI ÜRÜNDE GEÇERLİDİR';
    fixture.componentInstance.promoDateRange = '16 ARALIK - 03 OCAK';
    fixture.componentInstance.promoCardStyle = 'solid';
    fixture.componentInstance.promoTopFoldMm = 0;
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.a5-promo-fold-zone')).toBeNull();
    const lines = [...host.querySelectorAll('.a5-promo-headline-line')].map((el) =>
      el.textContent?.trim()
    );
    expect(lines).toEqual(['2 ALANA', '1 BEDAVA']);
    expect(host.querySelector('.a5-promo-subtext')?.textContent?.trim()).toBe(
      'AYNI ÜRÜNDE GEÇERLİDİR'
    );
    expect(host.querySelector('.a5-promo-date-value')?.textContent?.trim()).toBe(
      '16 ARALIK - 03 OCAK'
    );
    expect(host.querySelector('.a5-promo-callout')?.classList.contains('is-solid')).toBeTrue();
  });

  it('preserves DD.MM.YYYY Turkish dates without swapping day and month', () => {
    expect(formatPromoShortDate('03.01.2027')).toBe('03.01.2027');
    expect(formatPromoShortDate('2027-01-03T00:00:00')).toBe('03.01.2027');
  });

  it('falls back to a valid promotion price and base unit when API price fields are empty', () => {
    const fixture = TestBed.createComponent(A5PromosyonEtiketiComponent);
    fixture.componentInstance.productsToPrint = [
      createSampleProduct({
        price: 0,
        promotionPrice: 79.9,
        unitPriceFactor: 0,
        unitName: 'ADET',
        alternativeUnitName: 'KG'
      })
    ];
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.a5-promo-price-value')?.textContent?.trim()).toBe('79,90');
    expect(host.querySelector('.a5-promo-meta-row:last-child dd')?.textContent?.trim()).toBe(
      '79,90 TL/ADET'
    );
  });

  it('uses extra compact typography for long API product and campaign text', () => {
    const fixture = TestBed.createComponent(A5PromosyonEtiketiComponent);
    fixture.componentInstance.productsToPrint = [
      createSampleProduct({ productName: 'ÇOK UZUN ÜRÜN ADI '.repeat(5) })
    ];
    fixture.componentInstance.promoHeadline = 'ÇOK UZUN KAMPANYA BAŞLIĞI '.repeat(3);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.a5-promo-product-name')?.classList).toContain('is-extra-long');
    expect(host.querySelector('.a5-promo-headline')?.classList).toContain('is-extra-long');
  });
});
