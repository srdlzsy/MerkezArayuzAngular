import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { IEtiketBasimProduct } from '@interfaces';

import {
  DEFAULT_PROMO_HEADLINE,
  type PromoCardStyle,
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

  protected get bannerCards(): readonly BannerCardViewModel[] {
    const customTitle = this.promoBannerTitle?.trim();

    if (customTitle) {
      const copies = Math.min(20, Math.max(1, Math.floor(Number(this.promoBannerCopies) || 1)));
      const headline = this.promoHeadline?.trim() || DEFAULT_PROMO_HEADLINE;
      const subtext = this.promoSubtext?.trim() || '';
      const dateRange = this.promoDateRange?.trim() || '';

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
        title: product.productName?.trim() || 'KAMPANYALI ÜRÜN',
        headline: resolvePromoHeadline(product, this.promoHeadline),
        subtext: resolvePromoSubtext(product, this.promoSubtext),
        dateRange: resolvePromoDateRange(product, this.promoDateRange)
      }));
    }

    return [
      {
        key: 'banner-fallback-0',
        title: 'SEÇİLİ ÜRÜN ÇEŞİTLERİNDE',
        headline: this.promoHeadline?.trim() || DEFAULT_PROMO_HEADLINE,
        subtext: this.promoSubtext?.trim() || '',
        dateRange: this.promoDateRange?.trim() || ''
      }
    ];
  }

  protected isLongTitle(title: string): boolean {
    return title.length > 34;
  }

  protected isExtraLongTitle(title: string): boolean {
    return title.length > 70;
  }

  protected getHeadlineSizeClass(headline: string): string {
    if (headline.length > 26) {
      return headline.length > 44 ? 'is-extra-long' : 'is-long';
    }
    if (headline.length > 17) {
      return 'is-medium';
    }
    return '';
  }

  protected readonly trackByCard = (_index: number, card: BannerCardViewModel): string => card.key;
}
