import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { IEtiketBasimProduct } from '@interfaces';

import {
  DEFAULT_PROMO_HEADLINE,
  DEFAULT_PROMO_TOP_FOLD_MM,
  PROMO_TEXT_LIMITS,
  type PromoCardStyle,
  normalizePromoTopFoldMm,
  resolvePromoDateRange,
  resolvePromoHeadline,
  resolvePromoSubtext
} from '../etiket-promo.util';

interface BannerCardViewModel {
  readonly key: string;
  readonly title: string;
  readonly headline: string;
  readonly subtext: string;
  readonly dateRange: string;
}

@Component({
  selector: 'app-a5-grup-kampanya-etiketi',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './a5-grup-kampanya-etiketi.component.html',
  styleUrl: './a5-grup-kampanya-etiketi.component.css'
})
export class A5GrupKampanyaEtiketiComponent {
  @Input() productsToPrint: readonly IEtiketBasimProduct[] = [];
  @Input() promoBannerTitle = '';
  @Input() promoHeadline = '';
  @Input() promoSubtext = '';
  @Input() promoDateRange = '';
  @Input() promoCardStyle: PromoCardStyle = 'framed';
  @Input() promoBannerCopies = 1;
  @Input() promoTopFoldMm = DEFAULT_PROMO_TOP_FOLD_MM;
  @Input() pageFormat: 'a5' | 'a4' = 'a5';
  @Input() showBrandLogo = true;

  protected get resolvedTopFoldMm(): number {
    return this.pageFormat === 'a4' ? 0 : normalizePromoTopFoldMm(this.promoTopFoldMm);
  }

  protected get bannerCards(): readonly BannerCardViewModel[] {
    const customTitle = this.promoBannerTitle?.trim().slice(0, PROMO_TEXT_LIMITS.bannerTitle);

    if (customTitle) {
      const copies = Math.min(20, Math.max(1, Math.floor(Number(this.promoBannerCopies) || 1)));
      const headline = this.promoHeadline?.trim() || DEFAULT_PROMO_HEADLINE;
      const subtext = this.promoSubtext?.trim() || '';
      const dateRange =
        this.promoDateRange?.trim() ||
        (this.pageFormat === 'a4' ? '' : resolvePromoDateRange(this.productsToPrint[0], ''));

      return Array.from({ length: copies }, (_, index) => ({
        key: `banner-custom-${index}`,
        title: customTitle,
        headline,
        subtext,
        dateRange
      }));
    }

    if (this.productsToPrint.length > 0) {
      return this.productsToPrint.map((product, index) => ({
        key: `${product.productCode}-${product.barcode}-${index}`,
        title: (product.productName?.trim() || 'KAMPANYALI ÜRÜN').slice(
          0,
          PROMO_TEXT_LIMITS.bannerTitle
        ),
        headline: resolvePromoHeadline(product, this.promoHeadline),
        subtext: resolvePromoSubtext(product, this.promoSubtext),
        dateRange: resolvePromoDateRange(product, this.promoDateRange)
      }));
    }

    const copies = Math.min(20, Math.max(1, Math.floor(Number(this.promoBannerCopies) || 1)));
    const fallbackHeadline = this.promoHeadline?.trim() || DEFAULT_PROMO_HEADLINE;
    const fallbackSubtext = this.promoSubtext?.trim() || '';
    const fallbackDateRange = this.promoDateRange?.trim() || '16.12.2026 - 03.01.2027';

    return Array.from({ length: copies }, (_, index) => ({
      key: `banner-fallback-${index}`,
      title: 'ZÜBER Hİ BAR ÇEŞİTLERİNDE',
      headline: fallbackHeadline,
      subtext: fallbackSubtext,
      dateRange: fallbackDateRange
    }));
  }

  protected isLongTitle(title: string): boolean {
    return title.length > 34;
  }

  protected isExtraLongTitle(title: string): boolean {
    return title.length > 50;
  }

  protected getHeadlineSizeClass(headline: string): string {
    if (headline.length > 26) {
      return 'is-long';
    }
    if (headline.length > 17) {
      return 'is-medium';
    }
    return '';
  }

  protected readonly trackByCard = (_index: number, card: BannerCardViewModel): string => card.key;
}
