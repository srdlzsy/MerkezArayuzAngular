import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

import {
  DEFAULT_PROMO_HEADLINE,
  DEFAULT_PROMO_TOP_FOLD_MM,
  PROMO_TEXT_LIMITS,
  type PromoCardStyle,
  normalizePromoTopFoldMm
} from '../etiket-promo.util';

export type SerbestAfisVariant = 'a4-campaign' | 'a4-announcement' | 'a5-price';

@Component({
  selector: 'app-serbest-afis-etiketi',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './serbest-afis-etiketi.component.html',
  styleUrl: './serbest-afis-etiketi.component.css'
})
export class SerbestAfisEtiketiComponent {
  @Input() variant: SerbestAfisVariant = 'a4-campaign';
  @Input() promoEyebrow = '';
  @Input() promoBannerTitle = '';
  @Input() promoHeadline = '';
  @Input() promoBody = '';
  @Input() promoSubtext = '';
  @Input() promoDateRange = '';
  @Input() promoPrice = '';
  @Input() promoOldPrice = '';
  @Input() promoUnit = 'ADET';
  @Input() promoCardStyle: PromoCardStyle = 'framed';
  @Input() promoBannerCopies = 1;
  @Input() promoTopFoldMm = DEFAULT_PROMO_TOP_FOLD_MM;
  @Input() showBrandLogo = true;

  protected get resolvedTopFoldMm(): number {
    return this.variant === 'a5-price' ? normalizePromoTopFoldMm(this.promoTopFoldMm) : 0;
  }

  protected get copyIndexes(): readonly number[] {
    const count = Math.min(20, Math.max(1, Math.floor(Number(this.promoBannerCopies) || 1)));
    return Array.from({ length: count }, (_, index) => index);
  }

  protected get resolvedEyebrow(): string {
    const custom = this.promoEyebrow?.trim().slice(0, PROMO_TEXT_LIMITS.eyebrow);
    if (custom) {
      return custom;
    }

    if (this.variant === 'a4-announcement') {
      return 'BİLGİLENDİRME';
    }

    return 'HAFTANIN FIRSATI';
  }

  protected get resolvedTitle(): string {
    const custom = this.promoBannerTitle?.trim().slice(0, PROMO_TEXT_LIMITS.bannerTitle);
    if (custom) {
      return custom;
    }

    if (this.variant === 'a4-announcement') {
      return 'KASAMIZ KAPALIDIR';
    }

    if (this.variant === 'a5-price') {
      return 'SEÇİLİ ÜRÜN ÇEŞİTLERİ';
    }

    return 'SEÇİLİ ÜRÜNLERDE BÜYÜK FIRSAT';
  }

  protected get resolvedHeadline(): string {
    const custom = this.promoHeadline?.trim().slice(0, PROMO_TEXT_LIMITS.headline);
    if (custom) {
      return custom;
    }

    return DEFAULT_PROMO_HEADLINE;
  }

  protected get resolvedBodyLines(): readonly string[] {
    const raw = (this.promoBody?.trim() || 'LÜTFEN DİĞER KASAMIZI KULLANINIZ').slice(
      0,
      PROMO_TEXT_LIMITS.body
    );

    return raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }

  protected get resolvedSubtext(): string {
    return this.promoSubtext?.trim().slice(0, PROMO_TEXT_LIMITS.subtext) || '';
  }

  protected get resolvedDateRange(): string {
    return this.promoDateRange?.trim().slice(0, PROMO_TEXT_LIMITS.dateRange) || '';
  }

  protected get resolvedPrice(): string {
    const custom = this.promoPrice?.trim().slice(0, PROMO_TEXT_LIMITS.price);
    return custom || '';
  }

  protected get resolvedOldPrice(): string {
    return this.promoOldPrice?.trim().slice(0, PROMO_TEXT_LIMITS.price) || '';
  }

  protected get resolvedUnit(): string {
    return this.promoUnit?.trim().slice(0, PROMO_TEXT_LIMITS.unit) || 'ADET';
  }

  protected get isLongTitle(): boolean {
    return this.resolvedTitle.length > 34;
  }

  protected get headlineSizeClass(): string {
    const len = this.resolvedHeadline.length;
    if (len > 26) {
      return 'is-long';
    }
    if (len > 16) {
      return 'is-medium';
    }
    return '';
  }

  protected get isCompactPrice(): boolean {
    return this.resolvedPrice.length >= 7;
  }
}
