import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
  inject
} from '@angular/core';
import type { IEtiketBasimProduct } from '@interfaces';

import { isDomesticOrigin, renderBarcodeSvg } from '../etiket-barcode.util';
import {
  DEFAULT_PROMO_TOP_FOLD_MM,
  type PromoCardStyle,
  type PromoHeadlineDisplay,
  buildPromoHeadlineDisplay,
  formatPromoPrice,
  formatPromoPriceChangeDate,
  normalizePromoTopFoldMm,
  resolvePromoDateRange,
  resolvePromoDisplayPrice,
  resolvePromoHeadline,
  resolvePromoSubtext
} from '../etiket-promo.util';

@Component({
  selector: 'app-a5-promosyon-etiketi',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './a5-promosyon-etiketi.component.html',
  styleUrl: './a5-promosyon-etiketi.component.css'
})
export class A5PromosyonEtiketiComponent
  implements OnInit, AfterViewInit, OnChanges, OnDestroy
{
  @Input() productsToPrint: readonly IEtiketBasimProduct[] = [];
  @Input() promoHeadline = '';
  @Input() promoSubtext = '';
  @Input() promoDateRange = '';
  @Input() promoCardStyle: PromoCardStyle = 'framed';
  @Input() promoTopFoldMm = DEFAULT_PROMO_TOP_FOLD_MM;

  private readonly hostRef: ElementRef<HTMLElement> = inject(ElementRef);

  protected readonly labelPrintDate = new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(new Date());

  private readonly beforePrintHandler = () => this.renderBarcodesSafe();

  protected get resolvedTopFoldMm(): number {
    return normalizePromoTopFoldMm(this.promoTopFoldMm);
  }

  ngOnInit(): void {
    window.addEventListener('beforeprint', this.beforePrintHandler);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['productsToPrint']) {
      this.renderBarcodesSafe();
    }
  }

  ngAfterViewInit(): void {
    this.renderBarcodesSafe();
  }

  ngOnDestroy(): void {
    window.removeEventListener('beforeprint', this.beforePrintHandler);
  }

  protected isDomestic(origin: string | null | undefined): boolean {
    return isDomesticOrigin(origin);
  }

  protected formatPrice(price: number | null | undefined): string {
    return formatPromoPrice(price);
  }

  protected displayPrice(product: IEtiketBasimProduct): number {
    return resolvePromoDisplayPrice(product);
  }

  protected formatUnitPrice(product: IEtiketBasimProduct): string {
    const unitPriceFactor = Number(product.unitPriceFactor ?? 0);
    const hasUnitPriceFactor = Number.isFinite(unitPriceFactor) && unitPriceFactor > 0;
    const price = hasUnitPriceFactor ? unitPriceFactor : this.displayPrice(product);
    const unit = hasUnitPriceFactor
      ? product.alternativeUnitName?.trim() || product.unitName?.trim() || 'ADET'
      : product.unitName?.trim() || 'ADET';

    return `${formatPromoPrice(price)} TL/${unit}`;
  }

  protected formatPriceChangeDate(value: string | null | undefined): string {
    return formatPromoPriceChangeDate(value);
  }

  protected getHeadlineDisplay(product: IEtiketBasimProduct): PromoHeadlineDisplay {
    return buildPromoHeadlineDisplay(resolvePromoHeadline(product, this.promoHeadline));
  }

  protected getSubtext(product: IEtiketBasimProduct): string {
    return resolvePromoSubtext(product, this.promoSubtext);
  }

  protected getDateRange(product: IEtiketBasimProduct): string {
    return resolvePromoDateRange(product, this.promoDateRange);
  }

  protected isLongProductName(product: IEtiketBasimProduct): boolean {
    return (product.productName?.trim().length ?? 0) > 40;
  }

  protected isExtraLongProductName(product: IEtiketBasimProduct): boolean {
    return (product.productName?.trim().length ?? 0) > 70;
  }

  protected isCompactPrice(product: IEtiketBasimProduct): boolean {
    return this.displayPrice(product) >= 1000;
  }

  protected readonly trackByProduct = (
    index: number,
    product: IEtiketBasimProduct
  ): string => `${product.productCode}-${product.barcode}-${index}`;

  private renderBarcodesSafe(): void {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => this.renderBarcodes());
    });
  }

  private renderBarcodes(): void {
    const hostElement = this.hostRef.nativeElement;
    hostElement.querySelectorAll<SVGSVGElement>('svg.a5-promo-barcode').forEach((svg) => {
      renderBarcodeSvg(svg, svg.getAttribute('data-code'), {
        barWidth: 1,
        barHeight: 34,
        fontSize: 12,
        marginX: 0,
        marginTop: 0
      });
    });
  }
}
