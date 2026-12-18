import { TestBed } from '@angular/core/testing';

import { applyBrandTitleSuffix } from '../etiket-promo.util';
import { MarkaIndirimKartiComponent } from './marka-indirim-karti.component';

describe('MarkaIndirimKartiComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MarkaIndirimKartiComponent]
    }).compileComponents();
  });

  it('renders A5 beveled brand discount card with defaults inspired by store signage', () => {
    const fixture = TestBed.createComponent(MarkaIndirimKartiComponent);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('.brand-a5-page').length).toBe(1);
    expect(host.querySelector('.brand-bevel-svg')).not.toBeNull();
    expect(host.querySelector('.a5-promo-fold-zone')).not.toBeNull();
    expect(host.querySelector('.brand-bevel-title')?.textContent?.trim()).toBe(
      'SİNBO MARKALI ÜRÜNLERDE'
    );
    expect(host.querySelector('.brand-bevel-headline')?.textContent?.trim()).toBe('%40 İNDİRİM');
    expect(host.querySelector('.brand-bevel-subtext')?.textContent?.trim()).toBe(
      'FİYATLAR ETİKETLERE YANSITILMIŞTIR'
    );
  });

  it('renders two stacked cards with a center cut guide in a4-dual mode', () => {
    const fixture = TestBed.createComponent(MarkaIndirimKartiComponent);
    fixture.componentInstance.pageMode = 'a4-dual';
    fixture.componentInstance.promoBannerTitle = 'PAKMAYA MARKALI ÜRÜNLERDE';
    fixture.componentInstance.promoHeadline = '%40 İNDİRİM';
    fixture.componentInstance.promoBannerCopies = 2;
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('.brand-a4-dual-page').length).toBe(2);
    expect(host.querySelectorAll('.brand-a4-dual-half').length).toBe(4);
    expect(host.querySelectorAll('.brand-cut-guide').length).toBe(2);
  });

  it('replaces existing brand title suffixes cleanly', () => {
    expect(applyBrandTitleSuffix('PAKMAYA', 'MARKALI ÜRÜNLERDE')).toBe(
      'PAKMAYA MARKALI ÜRÜNLERDE'
    );
    expect(applyBrandTitleSuffix('PAKMAYA MARKALI ÜRÜNLERDE', 'ÇEŞİTLERİNDE')).toBe(
      'PAKMAYA ÇEŞİTLERİNDE'
    );
    expect(applyBrandTitleSuffix('AKSU BAHARAT ÇEŞİTLERİNDE', 'ÜRÜNLERİNDE')).toBe(
      'AKSU BAHARAT ÜRÜNLERİNDE'
    );
  });
});
