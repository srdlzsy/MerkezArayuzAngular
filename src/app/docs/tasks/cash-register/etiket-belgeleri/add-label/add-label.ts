import { DialogRef } from '@angular/cdk/dialog';
import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, DestroyRef, ElementRef, OnDestroy, ViewChild, inject, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Subscription, catchError, finalize, of } from 'rxjs';
import type { IEtiketBasimProduct, ProductLookupItemDto } from '@interfaces';

import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';

@Component({
  selector: 'app-add-label',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './add-label.html',
  styleUrls: ['./add-label.css']
})
export class AddLabel implements AfterViewInit, OnDestroy {
  @ViewChild('searchInput') private searchInputRef?: ElementRef<HTMLInputElement>;
  readonly productAdded = output<IEtiketBasimProduct>();
  protected searchText = '';
  protected isSearching = false;
  protected isResolvingProduct = false;
  protected feedbackMessage = '';
  protected findProducts: ProductLookupItemDto[] = [];
  protected selectedProduct: ProductLookupItemDto | null = null;
  protected addedCount = 0;
  protected lastAddedName = '';

  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogRef = inject(DialogRef<void>);
  private readonly aramaService = inject(AramaService);
  private readonly kasaIslemleriService = inject(KasaIslemleriService);
  private readonly authService = inject(AuthService);
  private searchTimer: number | undefined;
  private focusTimer: number | undefined;
  private searchRequestId = 0;
  private searchSubscription?: Subscription;
  private activeSearch = '';

  ngAfterViewInit(): void {
    this.focusTimer = window.setTimeout(() => {
      this.searchInputRef?.nativeElement.focus();
    }, 0);
  }

  ngOnDestroy(): void {
    this.clearSearchTimer();
    if (this.focusTimer !== undefined) {
      window.clearTimeout(this.focusTimer);
      this.focusTimer = undefined;
    }
    this.searchSubscription?.unsubscribe();
  }

  protected clearSearch(): void {
    this.searchText = '';
    this.onSearchChange();
    this.searchInputRef?.nativeElement.focus();
  }

  protected onSearchEnter(): void {
    if (this.selectedProduct && !this.isResolvingProduct) {
      this.addSelectedProduct();
      return;
    }

    const query = this.searchText.trim();
    if (query.length >= 2) {
      this.clearSearchTimer();
      if (this.isSearching && this.activeSearch === query) {
        return;
      }
      this.searchSubscription?.unsubscribe();
      this.searchProducts(query);
    }
  }

  protected trackByProduct = (index: number, item: ProductLookupItemDto): string =>
    `${item.stockCode || ''}|${item.barcode || ''}|${index}`;

  protected onSearchChange(): void {
    const query = this.searchText.trim();
    this.clearSearchTimer();
    if (this.isSearching && this.activeSearch === query) {
      return;
    }
    ++this.searchRequestId;
    this.searchSubscription?.unsubscribe();
    this.isSearching = false;
    this.findProducts = [];
    if (!this.isResolvingProduct) {
      this.selectedProduct = null;
    }

    if (!query) {
      this.findProducts = [];
      this.feedbackMessage = '';
      this.isSearching = false;
      return;
    }

    if (query.length < 2) {
      this.findProducts = [];
      this.feedbackMessage = 'Arama yapmak için en az 2 karakter girin.';
      this.isSearching = false;
      return;
    }

    this.feedbackMessage = '';
    this.searchTimer = window.setTimeout(() => this.searchProducts(query), 280);
  }

  private searchProducts(query: string): void {
    const requestId = ++this.searchRequestId;
    this.activeSearch = query;
    this.isSearching = true;
    this.feedbackMessage = '';

    const warehouseNo = this.authService.currentUser()?.depoNo ?? undefined;

    this.searchSubscription = this.aramaService
      .searchPrices(query, warehouseNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(() => {
          if (requestId === this.searchRequestId) {
            this.feedbackMessage = 'Stok araması şu anda yapılamadı.';
          }
          return of([] as ProductLookupItemDto[]);
        }),
        finalize(() => {
          if (requestId === this.searchRequestId) {
            this.isSearching = false;
          }
        })
      )
      .subscribe((products: ProductLookupItemDto[]) => {
        if (requestId !== this.searchRequestId) {
          return;
        }

        this.findProducts = products;

        if (!this.findProducts.length && !this.feedbackMessage) {
          this.feedbackMessage = 'Sonuç bulunamadı.';
        }
      });
  }

  protected selectProduct(product: ProductLookupItemDto): void {
    if (this.isResolvingProduct) {
      return;
    }

    if (!product.stockCode?.trim()) {
      this.feedbackMessage = 'Seçilen ürünün stok kodu bulunamadı.';
      return;
    }

    this.selectedProduct = product;
    this.feedbackMessage = '';
  }

  protected onResultDoubleClick(product: ProductLookupItemDto): void {
    this.selectProduct(product);
    if (this.selectedProduct === product) {
      this.addSelectedProduct();
    }
  }

  protected addSelectedProduct(): void {
    if (this.isResolvingProduct || !this.selectedProduct) {
      return;
    }

    const productCode = this.selectedProduct.stockCode?.trim();
    const warehouseNo = this.authService.currentUser()?.depoNo ?? undefined;

    if (!productCode) {
      this.feedbackMessage = 'Seçilen ürünün stok kodu bulunamadı.';
      return;
    }

    this.isResolvingProduct = true;
    this.feedbackMessage = 'Fiyat ve indirim bilgisi kontrol ediliyor...';

    this.kasaIslemleriService
      .getEtiketUrunDetayi(productCode, warehouseNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.isResolvingProduct = false;
        })
      )
      .subscribe({
        next: (labelProduct: IEtiketBasimProduct) => {
          this.selectedProduct = null;
          this.addedCount += 1;
          this.lastAddedName = labelProduct.productName || labelProduct.productCode || '';
          this.feedbackMessage = '';
          this.productAdded.emit(labelProduct);
        },
        error: () => {
          this.feedbackMessage =
            'Ürünün güncel fiyat ve indirim bilgisi alınamadı. Lütfen tekrar deneyin.';
        }
      });
  }

  protected closeDialog(): void {
    this.dialogRef.close();
  }

  private clearSearchTimer(): void {
    if (this.searchTimer !== undefined) {
      window.clearTimeout(this.searchTimer);
      this.searchTimer = undefined;
    }
  }

}
