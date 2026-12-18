import { TestBed } from '@angular/core/testing';
import type { IEtiketBasimProduct } from '@interfaces';

import { createPromoSampleProduct } from '../etiket-promo.util';
import { A5GrupKampanyaEtiketiComponent } from './a5-grup-kampanya-etiketi.component';

function createSampleProduct(overrides: Partial<IEtiketBasimProduct> = {}): IEtiketBasimProduct {
  return createPromoSampleProduct({
    productName: 'ZÜBER Hİ PROTEIN BAR 35GR',
    productCode: '034210',
    barcode: '8681630123456',
    price: 71.95,
    priceChangeDate: '2026-12-14 09:00',
    unitPriceFactor: 2055.71,
    alternativeUnitName: 'KG',
    ...overrides
  });
}

describe('A5GrupKampanyaEtiketiComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [A5GrupKampanyaEtiketiComponent]
    }).compileComponents();
  });

  it('renders standalone group banner copies with top fold zone and bold date badge', () => {
    const fixture = TestBed.createComponent(A5GrupKampanyaEtiketiComponent);
    fixture.componentInstance.promoBannerTitle = 'ZÜBER Hİ BAR ÇEŞİTLERİNDE';
    fixture.componentInstance.promoHeadline = '1 ALANA 1 BEDAVA';
    fixture.componentInstance.promoSubtext = 'AYNI ÜRÜNDE GEÇERLİDİR';
    fixture.componentInstance.promoDateRange = '16 ARALIK - 03 OCAK';
    fixture.componentInstance.promoBannerCopies = 3;
    fixture.componentInstance.promoTopFoldMm = 25;
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const pages = host.querySelectorAll('.a5-promo-page');
    expect(pages.length).toBe(3);
    expect(pages[0].querySelector('.a5-promo-fold-zone')).not.toBeNull();
    expect(pages[0].querySelector('.a5-banner-title')?.textContent?.trim()).toBe(
      'ZÜBER Hİ BAR ÇEŞİTLERİNDE'
    );
    expect(pages[0].querySelector('.a5-banner-headline')?.textContent?.trim()).toBe(
      '1 ALANA 1 BEDAVA'
    );
    expect(pages[0].querySelector('.a5-banner-date-value')?.textContent?.trim()).toBe(
      '16 ARALIK - 03 OCAK'
    );
    expect(pages[0].querySelector('.a5-banner-subtext')?.textContent?.trim()).toBe(
      'AYNI ÜRÜNDE GEÇERLİDİR'
    );
  });

  it('renders one card per loaded product when custom group title is empty', () => {
    const fixture = TestBed.createComponent(A5GrupKampanyaEtiketiComponent);
    fixture.componentInstance.productsToPrint = [
      createSampleProduct({ productName: 'AİR WİCK ODA SPREYİ' }),
      createSampleProduct({ productName: 'GLİNT BANYO TEMİZLEYİCİ', productCode: '023694' })
    ];
    fixture.componentInstance.promoHeadline = 'AYNI ÜRÜNDEN 1 ALANA 1 BEDAVA';
    fixture.componentInstance.promoCardStyle = 'solid';
    fixture.componentInstance.promoTopFoldMm = 0;
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const pages = host.querySelectorAll('.a5-promo-page');
    expect(pages.length).toBe(2);
    expect(pages[0].querySelector('.a5-promo-fold-zone')).toBeNull();
    expect(pages[0].querySelector('.a5-banner-title')?.textContent?.trim()).toBe(
      'AİR WİCK ODA SPREYİ'
    );
    expect(pages[1].querySelector('.a5-banner-title')?.textContent?.trim()).toBe(
      'GLİNT BANYO TEMİZLEYİCİ'
    );
    expect(pages[0].querySelector('.a5-banner-headline-box')?.classList.contains('is-solid')).toBeTrue();
  });

  it('renders an A4 manual campaign card with top fold zone and without a brand logo', () => {
    const fixture = TestBed.createComponent(A5GrupKampanyaEtiketiComponent);
    fixture.componentInstance.pageFormat = 'a4';
    fixture.componentInstance.showBrandLogo = false;
    fixture.componentInstance.promoBannerTitle = 'AKSU BAHARAT ÇEŞİTLERİNDE';
    fixture.componentInstance.promoHeadline = '%40 İNDİRİM';
    fixture.componentInstance.promoSubtext = 'FİYATLAR ETİKETLERE YANSITILMIŞTIR';
    fixture.componentInstance.promoTopFoldMm = 25;
    fixture.componentInstance.productsToPrint = [
      createSampleProduct({ expirationDate: '2026-12-31' })
    ];
    fixture.detectChanges();

    const page = fixture.nativeElement.querySelector('.a5-promo-page') as HTMLElement;
    expect(page.classList).toContain('is-a4');
    expect(page.querySelector('.a5-promo-fold-zone')).not.toBeNull();
    expect(page.querySelector('.a5-banner-logo')).toBeNull();
    expect(page.querySelector('.a5-banner-header')).toBeNull();
    expect(page.querySelector('.a5-banner-title')?.textContent?.trim()).toBe(
      'AKSU BAHARAT ÇEŞİTLERİNDE'
    );
    expect(page.querySelector('.a5-banner-headline')?.textContent?.trim()).toBe('%40 İNDİRİM');
  });

  it('limits long API product titles and applies compact banner typography', () => {
    const fixture = TestBed.createComponent(A5GrupKampanyaEtiketiComponent);
    fixture.componentInstance.productsToPrint = [
      createSampleProduct({ productName: 'ÇOK UZUN GRUP VE ÜRÜN BAŞLIĞI '.repeat(5) })
    ];
    fixture.detectChanges();

    const title = fixture.nativeElement.querySelector('.a5-banner-title') as HTMLElement;
    expect(title.textContent?.trim().length).toBeLessThanOrEqual(60);
    expect(title.textContent?.trim().length).toBeGreaterThan(50);
    expect(title.classList).toContain('is-extra-long');
  });
});
