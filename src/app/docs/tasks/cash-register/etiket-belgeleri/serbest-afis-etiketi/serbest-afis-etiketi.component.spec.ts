import { TestBed } from '@angular/core/testing';

import { createPromoSampleProduct } from '../etiket-promo.util';
import { SerbestAfisEtiketiComponent } from './serbest-afis-etiketi.component';

describe('SerbestAfisEtiketiComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SerbestAfisEtiketiComponent]
    }).compileComponents();
  });

  it('renders A4 vertical campaign poster with optional price and copies without products', () => {
    const fixture = TestBed.createComponent(SerbestAfisEtiketiComponent);
    fixture.componentInstance.variant = 'a4-campaign';
    fixture.componentInstance.promoEyebrow = 'HAFTANIN FIRSATI';
    fixture.componentInstance.promoBannerTitle = 'TEMİZLİK ÜRÜNLERİNDE';
    fixture.componentInstance.promoHeadline = '%40 İNDİRİM';
    fixture.componentInstance.promoPrice = '99,90';
    fixture.componentInstance.promoOldPrice = '149,90';
    fixture.componentInstance.promoUnit = 'ADET';
    fixture.componentInstance.promoDateRange = '16 ARALIK - 03 OCAK';
    fixture.componentInstance.promoBannerCopies = 2;
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const pages = host.querySelectorAll('.poster-page.is-a4-portrait');
    expect(pages.length).toBe(2);
    expect(pages[0].querySelector('.a5-promo-fold-zone')).not.toBeNull();
    expect(pages[0].querySelector('.poster-v-title')?.textContent?.trim()).toBe(
      'TEMİZLİK ÜRÜNLERİNDE'
    );
    expect(pages[0].querySelector('.poster-v-headline')?.textContent?.trim()).toBe('%40 İNDİRİM');
    expect(pages[0].querySelector('.poster-v-current-price strong')?.textContent?.trim()).toBe(
      '99,90'
    );
    expect(pages[0].querySelector('.poster-date-value')?.textContent?.trim()).toBe(
      '16 ARALIK - 03 OCAK'
    );
  });

  it('renders A4 vertical store announcement poster with multiline body', () => {
    const fixture = TestBed.createComponent(SerbestAfisEtiketiComponent);
    fixture.componentInstance.variant = 'a4-announcement';
    fixture.componentInstance.promoBannerTitle = 'ÇALIŞMA SAATLERİMİZ';
    fixture.componentInstance.promoBody = 'HER GÜN\n08:30 - 21:30';
    fixture.componentInstance.promoSubtext = 'KEYİFLİ ALIŞVERİŞLER DİLERİZ';
    fixture.componentInstance.promoCardStyle = 'solid';
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const lines = [...host.querySelectorAll('.poster-notice-message p')].map((p) =>
      p.textContent?.trim()
    );
    expect(host.querySelector('.poster-notice-title')?.textContent?.trim()).toBe(
      'ÇALIŞMA SAATLERİMİZ'
    );
    expect(lines).toEqual(['HER GÜN', '08:30 - 21:30']);
    expect(host.querySelector('.poster-notice-title-box')?.classList.contains('is-solid')).toBeTrue();
  });

  it('renders A5 standalone price card with top fold zone and price callout', () => {
    const fixture = TestBed.createComponent(SerbestAfisEtiketiComponent);
    fixture.componentInstance.variant = 'a5-price';
    fixture.componentInstance.promoBannerTitle = 'SEÇİLİ KURUYEMİŞ ÇEŞİTLERİ';
    fixture.componentInstance.promoPrice = '149,90';
    fixture.componentInstance.promoOldPrice = '189,90';
    fixture.componentInstance.promoUnit = 'KG';
    fixture.componentInstance.promoTopFoldMm = 25;
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.a5-promo-fold-zone')).not.toBeNull();
    expect(host.querySelector('.poster-a5-price-title')?.textContent?.trim()).toBe(
      'SEÇİLİ KURUYEMİŞ ÇEŞİTLERİ'
    );
    expect(host.querySelector('.poster-a5-current-price strong')?.textContent?.trim()).toBe(
      '149,90'
    );
  });

  it('does not invent a sample price when the manual price is empty', () => {
    const fixture = TestBed.createComponent(SerbestAfisEtiketiComponent);
    fixture.componentInstance.variant = 'a5-price';
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.poster-a5-current-price')).toBeNull();
    expect(host.querySelector('.poster-a5-price-required')?.textContent?.trim()).toBe('FİYAT GİRİN');
  });

  it('renders one A5 price poster per loaded product when manual title and price are empty', () => {
    const fixture = TestBed.createComponent(SerbestAfisEtiketiComponent);
    fixture.componentInstance.variant = 'a5-price';
    fixture.componentInstance.productsToPrint = [
      createPromoSampleProduct({
        productCode: '1001',
        productName: 'DOĞAL SÜZME ÇİÇEK BALI 850GR',
        price: 189.9,
        oldPrice: 229.9,
        unitName: 'ADET'
      }),
      createPromoSampleProduct({
        productCode: '1002',
        productName: 'ANTEP FISTIĞI KAVRULMUŞ',
        price: 549.5,
        oldPrice: 549.5,
        unitName: 'KG'
      })
    ];
    fixture.detectChanges();

    const pages = fixture.nativeElement.querySelectorAll('.poster-page.is-a5-price');
    expect(pages.length).toBe(2);
    expect(pages[0].querySelector('.poster-a5-price-title')?.textContent?.trim()).toBe(
      'DOĞAL SÜZME ÇİÇEK BALI 850GR'
    );
    expect(pages[0].querySelector('.poster-a5-current-price strong')?.textContent?.trim()).toBe(
      '189,90'
    );
    expect(pages[0].querySelector('.poster-a5-old-price del')?.textContent?.trim()).toBe(
      '229,90 TL'
    );
    expect(pages[1].querySelector('.poster-a5-old-price')).toBeNull();
    expect(pages[1].querySelector('.poster-a5-currency-stack small')?.textContent?.trim()).toBe(
      '/ KG'
    );
  });
});
