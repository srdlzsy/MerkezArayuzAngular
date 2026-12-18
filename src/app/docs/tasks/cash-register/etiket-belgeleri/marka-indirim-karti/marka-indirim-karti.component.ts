import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

import {
  DEFAULT_BRAND_DISCOUNT_HEADLINE,
  DEFAULT_BRAND_DISCOUNT_SUBTEXT,
  DEFAULT_BRAND_DISCOUNT_TITLE,
  DEFAULT_PROMO_TOP_FOLD_MM,
  MAX_A4_DUAL_BRAND_TOP_FOLD_MM,
  PROMO_TEXT_LIMITS,
  type PromoCardStyle,
  normalizePromoTopFoldMm
} from '../etiket-promo.util';

export type MarkaIndirimPageMode = 'a5-single' | 'a4-dual';

@Component({
  selector: 'app-marka-indirim-karti',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './marka-indirim-karti.component.html',
  styleUrl: './marka-indirim-karti.component.css'
})
export class MarkaIndirimKartiComponent {
  @Input() pageMode: MarkaIndirimPageMode = 'a5-single';
  @Input() promoBannerTitle = '';
  @Input() promoHeadline = '';
  @Input() promoSubtext = '';
  @Input() promoSubtextCleared = false;
  @Input() promoDateRange = '';
  @Input() promoCardStyle: PromoCardStyle = 'framed';
  @Input() promoBannerCopies = 1;
  @Input() promoTopFoldMm = DEFAULT_PROMO_TOP_FOLD_MM;
  @Input() showBrandLogo = false;

  protected readonly dualSlots: readonly number[] = [0, 1];

  protected get resolvedTopFoldMm(): number {
    const normalized = normalizePromoTopFoldMm(this.promoTopFoldMm);
    return this.pageMode === 'a4-dual'
      ? Math.min(normalized, MAX_A4_DUAL_BRAND_TOP_FOLD_MM)
      : normalized;
  }

  protected get copyIndexes(): readonly number[] {
    const count = Math.min(20, Math.max(1, Math.floor(Number(this.promoBannerCopies) || 1)));
    return Array.from({ length: count }, (_, index) => index);
  }

  protected get resolvedTitle(): string {
    return (
      this.promoBannerTitle?.trim().slice(0, PROMO_TEXT_LIMITS.bannerTitle) ||
      DEFAULT_BRAND_DISCOUNT_TITLE
    );
  }

  protected get resolvedHeadline(): string {
    return (
      this.promoHeadline?.trim().slice(0, PROMO_TEXT_LIMITS.headline) ||
      DEFAULT_BRAND_DISCOUNT_HEADLINE
    );
  }

  protected get resolvedSubtext(): string {
    const custom = this.promoSubtext?.trim().slice(0, PROMO_TEXT_LIMITS.subtext);
    if (custom) {
      return custom;
    }

    return this.promoSubtextCleared ? '' : DEFAULT_BRAND_DISCOUNT_SUBTEXT;
  }

  protected get resolvedDateRange(): string {
    return this.promoDateRange?.trim().slice(0, PROMO_TEXT_LIMITS.dateRange) || '';
  }

  protected get titleSizeClass(): string {
    const len = this.resolvedTitle.length;
    if (len > 44) {
      return 'is-extra-long';
    }
    if (len > 28) {
      return 'is-long';
    }
    return '';
  }

  protected get headlineSizeClass(): string {
    const len = this.resolvedHeadline.length;
    if (len > 22) {
      return 'is-long';
    }
    if (len > 14) {
      return 'is-medium';
    }
    return '';
  }
}
