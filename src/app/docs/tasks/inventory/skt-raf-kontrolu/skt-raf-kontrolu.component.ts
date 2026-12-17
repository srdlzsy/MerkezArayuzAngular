import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import type {
  ExpiryShelfActionType,
  ExpiryShelfCreateHttpRequest,
  ExpiryShelfListItemDto,
  ExpiryShelfListResponse,
  ExpiryShelfStatus,
  ExpiryShelfSuggestionDto,
} from '@interfaces';

import { StokIslemleriService } from '../../../../core/api/module-services/stok-islemleri.service';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { currentUserCanUseAllWarehouses } from '../../core/admin-warehouse.helpers';
import { getErrorMessage } from '../../settings/settings-task.helpers';

interface DraftBatch {
  expiryDate: string;
  quantity: number | null;
}

const PERMISSION_PREFIX = 'stok-islemleri.skt-raf-kontrolu';
const ALL_WAREHOUSES_PERMISSION = `${PERMISSION_PREFIX}.all-warehouses`;
const STATUSES: readonly ExpiryShelfStatus[] = [
  'Expired',
  'Critical',
  'Approaching',
  'RecheckDue',
  'Tracked',
  'Safe',
];
const ACTIONS: readonly ExpiryShelfActionType[] = [
  'CheckedNoIssue',
  'BroughtForward',
  'Discounted',
  'SupplierReturn',
  'RemovedFromShelf',
  'Disposed',
];

@Component({
  selector: 'app-skt-raf-kontrolu',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './skt-raf-kontrolu.component.html',
  styleUrl: './skt-raf-kontrolu.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SktRafKontroluComponent implements OnInit {
  protected readonly statuses = STATUSES;
  protected readonly actions = ACTIONS;
  protected readonly response = signal<ExpiryShelfListResponse | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);
  protected readonly warehouseNo = signal('');
  protected readonly status = signal<ExpiryShelfStatus | ''>('');
  protected readonly search = signal('');
  protected readonly expiryTo = signal('');
  protected readonly createOpen = signal(false);
  protected readonly suggestionSearch = signal('');
  protected readonly suggestionLoading = signal(false);
  protected readonly suggestions = signal<ExpiryShelfSuggestionDto[]>([]);
  protected readonly selectedProduct = signal<ExpiryShelfSuggestionDto | null>(null);
  protected readonly note = signal('');
  protected readonly batches = signal<DraftBatch[]>([{ expiryDate: '', quantity: null }]);
  protected readonly actionRow = signal<ExpiryShelfListItemDto | null>(null);
  protected readonly actionType = signal<ExpiryShelfActionType>('CheckedNoIssue');
  protected readonly actionQuantity = signal<number | null>(null);
  protected readonly actionNote = signal('');

  private readonly service = inject(StokIslemleriService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private createRequestId = '';

  protected readonly currentWarehouseNo = computed(() => this.auth.currentUser()?.depoNo ?? null);
  protected readonly canUseAllWarehouses = computed(() =>
    currentUserCanUseAllWarehouses(this.auth.currentUser(), ALL_WAREHOUSES_PERMISSION),
  );
  protected readonly canCreate = computed(() => this.hasPermission(`${PERMISSION_PREFIX}.create`));
  protected readonly canUpdate = computed(() => this.hasPermission(`${PERMISSION_PREFIX}.update`));

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service
      .getExpiryShelfChecks({
        warehouseNo: this.resolveWarehouseNo(),
        status: this.status() || null,
        search: this.search().trim() || null,
        expiryTo: this.expiryTo() || null,
        take: 500,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (value: ExpiryShelfListResponse) => this.response.set(value),
        error: (e: unknown) => this.error.set(getErrorMessage(e, 'SKT kayitlari yuklenemedi.')),
      });
  }

  protected openCreate(): void {
    this.resetCreate();
    this.createOpen.set(true);
    this.searchSuggestions();
  }

  protected searchSuggestions(): void {
    this.suggestionLoading.set(true);
    this.service
      .searchExpiryShelfSuggestions({
        warehouseNo: this.resolveWarehouseNo() ?? this.currentWarehouseNo(),
        search: this.suggestionSearch().trim() || null,
        onlyExpiryFlagged: this.suggestionSearch().trim().length === 0,
        take: 50,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.suggestionLoading.set(false)),
      )
      .subscribe({
        next: (items: ExpiryShelfSuggestionDto[]) => this.suggestions.set(items),
        error: (e: unknown) => this.error.set(getErrorMessage(e, 'Urunler getirilemedi.')),
      });
  }

  protected selectProduct(product: ExpiryShelfSuggestionDto): void {
    this.selectedProduct.set(product);
  }
  protected addBatch(): void {
    this.batches.update((items) => [...items, { expiryDate: '', quantity: null }]);
  }
  protected removeBatch(index: number): void {
    this.batches.update((items) => items.filter((_, i) => i !== index));
  }
  protected updateBatch(index: number, key: keyof DraftBatch, value: string | number | null): void {
    this.batches.update((items) =>
      items.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    );
  }

  protected save(): void {
    const product = this.selectedProduct();
    const batches = this.batches();
    if (
      !product ||
      batches.some((item) => !item.expiryDate || !item.quantity || item.quantity <= 0)
    ) {
      this.error.set('Urun, SKT ve sifirdan buyuk miktar zorunludur.');
      return;
    }
    if (new Set(batches.map((item) => item.expiryDate)).size !== batches.length) {
      this.error.set('Ayni SKT tarihi iki kez girilemez.');
      return;
    }
    if (
      product.requiresIntegerQuantity &&
      batches.some((item) => !Number.isInteger(Number(item.quantity)))
    ) {
      this.error.set(`${product.unitName} birimli urunlerde kusuratli miktar girilemez.`);
      return;
    }
    const request: ExpiryShelfCreateHttpRequest = {
      clientRequestId: this.createRequestId,
      warehouseNo: this.resolveWarehouseNo() ?? this.currentWarehouseNo(),
      stockCode: product.stockCode,
      barcode: product.barcode,
      note: this.note().trim() || null,
      batches: batches.map((item) => ({
        expiryDate: item.expiryDate,
        quantity: Number(item.quantity),
      })),
    };
    this.saving.set(true);
    this.error.set(null);
    this.service
      .createExpiryShelfCheck(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => {
          this.createOpen.set(false);
          this.info.set(`${product.stockName} raf kontrolu kaydedildi.`);
          this.load();
        },
        error: (e: unknown) => this.error.set(getErrorMessage(e, 'Raf kontrolu kaydedilemedi.')),
      });
  }

  protected openAction(row: ExpiryShelfListItemDto): void {
    this.actionRow.set(row);
    this.actionType.set('CheckedNoIssue');
    this.actionQuantity.set(null);
    this.actionNote.set('');
  }

  protected saveAction(): void {
    const row = this.actionRow();
    if (!row) return;
    this.saving.set(true);
    this.service
      .addExpiryShelfAction(row.checkId, {
        batchId: row.batchId,
        type: this.actionType(),
        quantity: this.actionQuantity(),
        note: this.actionNote().trim() || null,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => {
          this.actionRow.set(null);
          this.info.set('Aksiyon kaydedildi.');
          this.load();
        },
        error: (e: unknown) => this.error.set(getErrorMessage(e, 'Aksiyon kaydedilemedi.')),
      });
  }

  protected statusLabel(value: ExpiryShelfStatus): string {
    return {
      Expired: 'Suresi gecti',
      Critical: 'Kritik (0-3 gun)',
      Approaching: 'Yaklasiyor (4-7 gun)',
      RecheckDue: 'Tekrar kontrol',
      Tracked: 'Takipte',
      Safe: 'Guvenli',
    }[value];
  }
  protected actionLabel(value: ExpiryShelfActionType | null): string {
    if (!value) return '-';
    return {
      CheckedNoIssue: 'Kontrol edildi',
      BroughtForward: 'One alindi',
      Discounted: 'Indirim yapildi',
      SupplierReturn: 'Tedarikci iadesi',
      RemovedFromShelf: 'Raftan kaldirildi',
      Disposed: 'Zayiat',
    }[value];
  }
  protected formatDate(value: string): string {
    return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short' }).format(
      new Date(value),
    );
  }
  protected closeCreate(): void {
    if (!this.saving()) this.createOpen.set(false);
  }
  protected setWarehouse(value: string): void {
    this.warehouseNo.set(value);
  }
  protected setStatus(value: ExpiryShelfStatus | ''): void {
    this.status.set(value);
  }
  protected setSearch(value: string): void {
    this.search.set(value);
  }
  protected setExpiryTo(value: string): void {
    this.expiryTo.set(value);
  }
  protected setSuggestionSearch(value: string): void {
    this.suggestionSearch.set(value);
  }
  protected setNote(value: string): void {
    this.note.set(value);
  }
  protected setActionType(value: ExpiryShelfActionType): void {
    this.actionType.set(value);
  }
  protected setActionQuantity(value: number | null): void {
    this.actionQuantity.set(value);
  }
  protected setActionNote(value: string): void {
    this.actionNote.set(value);
  }
  protected trackRow = (_: number, item: ExpiryShelfListItemDto): string => item.batchId;
  protected trackSuggestion = (_: number, item: ExpiryShelfSuggestionDto): string => item.stockCode;

  private resolveWarehouseNo(): number | null {
    if (!this.canUseAllWarehouses()) return this.currentWarehouseNo();
    const parsed = Number(this.warehouseNo());
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }
  private hasPermission(code: string): boolean {
    const normalized = code.trim().toLowerCase();
    return (
      this.auth
        .currentUser()
        ?.permissions.some((item) => item.trim().toLowerCase() === normalized) ?? false
    );
  }
  private resetCreate(): void {
    this.createRequestId = this.newId();
    this.selectedProduct.set(null);
    this.suggestionSearch.set('');
    this.suggestions.set([]);
    this.note.set('');
    this.batches.set([{ expiryDate: '', quantity: null }]);
  }
  private newId(): string {
    return (
      globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
    );
  }
}
