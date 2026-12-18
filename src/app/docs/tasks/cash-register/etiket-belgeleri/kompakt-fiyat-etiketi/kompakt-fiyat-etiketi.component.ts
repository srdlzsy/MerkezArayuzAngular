import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  SimpleChanges,
  inject
} from '@angular/core';
import type { IEtiketBasimProduct } from '@interfaces';

import { renderBarcodeSvg } from '../etiket-barcode.util';

export type KompaktFiyatEtiketiDuzeni = 'a5-six' | 'a4-eight';

const PRICE_FORMATTER = new Intl.NumberFormat('tr-TR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

@Component({
  selector: 'app-kompakt-fiyat-etiketi',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './kompakt-fiyat-etiketi.component.html',
  styleUrl: './kompakt-fiyat-etiketi.component.scss'
})
export class KompaktFiyatEtiketiComponent implements AfterViewInit, OnChanges {
  @Input() productsToPrint: readonly IEtiketBasimProduct[] = [];
  @Input() layout: KompaktFiyatEtiketiDuzeni = 'a5-six';

  private readonly hostRef: ElementRef<HTMLElement> = inject(ElementRef);

  protected productGroups: Array<Array<IEtiketBasimProduct | null>> = [];

  protected get capacity(): number {
    return this.layout === 'a4-eight' ? 8 : 6;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['productsToPrint'] || changes['layout']) {
      this.productGroups = this.chunkProducts(this.productsToPrint, this.capacity);
      this.renderBarcodesSafe();
    }
  }

  ngAfterViewInit(): void {
    this.renderBarcodesSafe();
  }

  protected hasOldPrice(product: IEtiketBasimProduct): boolean {
    return Number.isFinite(product.oldPrice) && product.oldPrice > product.price;
  }

  protected formatPrice(value: number): string {
    return PRICE_FORMATTER.format(Number.isFinite(value) ? value : 0);
  }

  protected nameDensityClass(productName: string): string {
    if (productName.length > 52) {
      return 'is-extra-long';
    }

    return productName.length > 34 ? 'is-long' : '';
  }

  protected readonly trackByProduct = (
    index: number,
    product: IEtiketBasimProduct | null
  ): string => product ? `${product.productCode}-${product.barcode}-${index}` : `empty-${index}`;

  private chunkProducts(
    products: readonly IEtiketBasimProduct[],
    capacity: number
  ): Array<Array<IEtiketBasimProduct | null>> {
    const groups: Array<Array<IEtiketBasimProduct | null>> = [];

    for (let index = 0; index < products.length; index += capacity) {
      const group: Array<IEtiketBasimProduct | null> = products.slice(index, index + capacity);

      while (group.length < capacity) {
        group.push(null);
      }

      groups.push(group);
    }

    return groups;
  }

  private renderBarcodesSafe(): void {
    requestAnimationFrame(() => requestAnimationFrame(() => this.renderBarcodes()));
  }

  private renderBarcodes(): void {
    this.hostRef.nativeElement
      .querySelectorAll<SVGSVGElement>('svg.compact-grid-barcode')
      .forEach((svg) => {
      renderBarcodeSvg(svg, svg.getAttribute('data-code'), {
        barWidth: this.layout === 'a4-eight' ? 0.9 : 0.68,
        barHeight: 19,
        fontSize: 7,
        marginX: 0,
        marginTop: 0
      });
    });
  }
}
