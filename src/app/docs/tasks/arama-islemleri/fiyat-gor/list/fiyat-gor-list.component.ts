import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import type { ProductLastTagDto, ProductLookupItemDto } from '@interfaces';
import { finalize } from 'rxjs';

import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { currentUserCanUseAllWarehouses } from '../../../core/admin-warehouse.helpers';

const ALL_WAREHOUSES_PERMISSION = 'arama-islemleri.fiyat-gor.all-warehouses';

@Component({
  selector: 'app-fiyat-gor-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './fiyat-gor-list.component.html',
  styleUrl: './fiyat-gor-list.component.scss'
})
export class FiyatGorListComponent {
  private readonly aramaService = inject(AramaService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly pendingSearches = new Set<string>();
  private activeSearch: string | null = null;

  protected readonly results = signal<ProductLookupItemDto[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly lastTagLoadingStockCode = signal<string | null>(null);
  protected readonly lastTags = signal<Record<string, ProductLastTagDto | null>>({});
  protected readonly hasSearched = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly lastTagErrorMessage = signal('');
  protected readonly totalCount = computed(() => this.results().length);
  protected readonly canUseWarehouseScope = computed(() =>
    currentUserCanUseAllWarehouses(this.authService.currentUser(), ALL_WAREHOUSES_PERMISSION)
  );

  protected searchQuery = '';
  protected warehouseNo: number | null = null;
  protected take = 20;
  protected hideDelistedProducts = false;

  protected search(): void {
    const query = this.searchQuery.trim();

    this.errorMessage.set('');
    this.hasSearched.set(true);

    if (!query) {
      this.activeSearch = null;
      this.isLoading.set(false);
      this.results.set([]);
      this.errorMessage.set('Aramak icin barkod, stok kodu veya urun adi gir.');
      return;
    }

    const warehouseNo = this.normalizeWarehouseNo();
    const take = Math.min(this.take, 100);
    const includeDelisted = this.resolveIncludeDelisted();
    const key = JSON.stringify([query, warehouseNo, take, includeDelisted]);

    // Reuse a pending lookup even if the user switched away and back to it.
    this.activeSearch = key;
    this.isLoading.set(true);
    if (this.pendingSearches.has(key)) {
      return;
    }
    this.pendingSearches.add(key);

    this.aramaService
      .searchPrices(query, warehouseNo, take, includeDelisted)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.pendingSearches.delete(key);
          if (this.activeSearch === key) {
            this.activeSearch = null;
            this.isLoading.set(false);
          }
        })
      )
      .subscribe({
        next: (results: ProductLookupItemDto[]) => {
          if (this.activeSearch !== key) {
            return;
          }
          this.results.set(results ?? []);
          this.lastTags.set({});
          this.lastTagErrorMessage.set('');
        },
        error: (error: HttpErrorResponse) => {
          if (this.activeSearch !== key) {
            return;
          }
          this.results.set([]);
          this.errorMessage.set(this.resolveErrorMessage(error, 'Fiyat sorgusu yapilamadi.'));
        }
      });
  }

  protected clear(): void {
    this.activeSearch = null;
    this.isLoading.set(false);
    this.searchQuery = '';
    this.warehouseNo = null;
    this.hideDelistedProducts = false;
    this.results.set([]);
    this.lastTags.set({});
    this.lastTagLoadingStockCode.set(null);
    this.lastTagErrorMessage.set('');
    this.errorMessage.set('');
    this.hasSearched.set(false);
  }

  protected loadLastTag(item: ProductLookupItemDto): void {
    const stockCode = item.stockCode?.trim();

    if (!stockCode) {
      this.lastTagErrorMessage.set('Son kunye icin stok kodu okunamadi.');
      return;
    }

    if (this.lastTagLoadingStockCode() === stockCode) {
      return;
    }

    this.lastTagErrorMessage.set('');
    this.lastTagLoadingStockCode.set(stockCode);

    this.aramaService
      .getProductLastTag(stockCode, this.getLastTagWarehouseNo(item))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.lastTagLoadingStockCode.set(null))
      )
      .subscribe({
        next: (tag: ProductLastTagDto | null) => {
          this.lastTags.update((current) => ({
            ...current,
            [stockCode]: tag
          }));
        },
        error: (error: HttpErrorResponse) => {
          this.lastTagErrorMessage.set(this.resolveErrorMessage(error, 'Son kunye bilgisi alinamadi.'));
        }
      });
  }

  protected getLastTag(item: ProductLookupItemDto): ProductLastTagDto | null | undefined {
    const stockCode = item.stockCode?.trim();
    return stockCode ? this.lastTags()[stockCode] : undefined;
  }

  protected hasLastTagResult(item: ProductLookupItemDto): boolean {
    const stockCode = item.stockCode?.trim();
    return !!stockCode && Object.prototype.hasOwnProperty.call(this.lastTags(), stockCode);
  }

  protected formatPrice(value: number | null | undefined): string {
    return new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(Number(value ?? 0));
  }

  protected hasBarcodeLookupInfo(item: ProductLookupItemDto): boolean {
    return (
      !!item.requestedBarcode?.trim() ||
      !!item.lookupBarcode?.trim() ||
      !!item.isVariableWeightBarcode ||
      (item.embeddedQuantity !== null && item.embeddedQuantity !== undefined) ||
      (item.isBarcodeCheckDigitValid !== null && item.isBarcodeCheckDigitValid !== undefined)
    );
  }

  protected hasPackInfo(item: ProductLookupItemDto): boolean {
    return !!item.secondaryUnitName?.trim() && Number(item.unitMultiplier ?? 0) > 1;
  }

  protected formatQuantity(value: number | null | undefined): string {
    return new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 3
    }).format(Number(value ?? 0));
  }

  protected formatCheckDigit(value: boolean | null | undefined): string {
    if (value === null || value === undefined) {
      return '-';
    }

    return value ? 'Gecerli' : 'Kontrol edilmeli';
  }

  protected getBlockedLabels(item: ProductLookupItemDto): string[] {
    return [
      item.isSalesBlocked ? 'Satis Engelli' : '',
      item.isOrderBlocked ? 'Siparis Engelli' : '',
      item.isGoodsAcceptanceBlocked ? 'Mal Kabul Engelli' : ''
    ].filter((label): label is string => !!label);
  }

  protected getProductStateLabels(item: ProductLookupItemDto): string[] {
    return [
      item.isPassive ? 'Pasif' : '',
      item.isDelisted ? item.delistReason?.trim() || 'DLS/99' : '',
      ...this.getBlockedLabels(item)
    ].filter((label): label is string => !!label);
  }

  protected formatDate(value: string | null | undefined): string {
    if (!value) {
      return '-';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat('tr-TR', {
      dateStyle: 'short'
    }).format(date);
  }

  protected readonly trackByProduct = (
    index: number,
    item: ProductLookupItemDto
  ): string => item.stockCode?.trim() || item.barcode?.trim() || `${index}`;

  private normalizeWarehouseNo(): number | undefined {
    if (!this.canUseWarehouseScope()) {
      return undefined;
    }

    const value = Number(this.warehouseNo ?? Number.NaN);
    return Number.isFinite(value) && value > 0 ? value : undefined;
  }

  private resolveIncludeDelisted(): boolean | undefined {
    return this.hideDelistedProducts ? false : undefined;
  }

  private getLastTagWarehouseNo(item: ProductLookupItemDto): number | undefined {
    if (!this.canUseWarehouseScope()) {
      return undefined;
    }

    return this.normalizeWarehouseNo() ?? item.warehouseNo;
  }

  private resolveErrorMessage(error: HttpErrorResponse, fallback: string): string {
    if (typeof error.error === 'string' && error.error.trim()) {
      return error.error;
    }

    if (typeof error.error === 'object' && error.error !== null) {
      if ('detail' in error.error && typeof error.error.detail === 'string' && error.error.detail.trim()) {
        return error.error.detail;
      }

      if ('message' in error.error && typeof error.error.message === 'string' && error.error.message.trim()) {
        return error.error.message;
      }
    }

    return fallback;
  }
}
