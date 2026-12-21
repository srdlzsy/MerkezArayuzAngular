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
import { finalize, Subscription } from 'rxjs';
import type {
  ExpiryShelfActionType,
  ExpiryShelfCheckDto,
  ExpiryShelfCreateHttpRequest,
  ExpiryShelfListItemDto,
  ExpiryShelfListResponse,
  ExpiryShelfMovementEstimateDto,
  ExpiryShelfStatus,
  ExpiryShelfSuggestionDto,
} from '@interfaces';

import { StokIslemleriService } from '../../../../core/api/module-services/stok-islemleri.service';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { generateClientRequestId } from '../../../../core/api/furpa-merkez-api.utils';
import { currentUserCanUseAllWarehouses } from '../../core/admin-warehouse.helpers';
import { getErrorMessage } from '../../settings/settings-task.helpers';

interface DraftBatch {
  expiryDate: string;
  quantity: number | null;
}

const PERMISSION_PREFIX = 'stok-islemleri.skt-raf-kontrolu';
const ALL_WAREHOUSES_PERMISSION = `${PERMISSION_PREFIX}.all-warehouses`;
const DATE_TIME_FORMAT = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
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
  'TrackingClosed',
  'RecordCancelled',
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
  protected readonly modalError = signal<string | null>(null);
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
  protected readonly historyOpen = signal(false);
  protected readonly historyLoading = signal(false);
  protected readonly history = signal<ExpiryShelfCheckDto[]>([]);
  protected readonly historyStockCode = signal('');
  protected readonly historyWarehouseNo = signal<number | null>(null);

  private readonly service = inject(StokIslemleriService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private createRequestId = '';
  private listSubscription?: Subscription;
  private suggestionSubscription?: Subscription;
  private historySubscription?: Subscription;

  protected readonly currentWarehouseNo = computed(() => this.auth.currentUser()?.depoNo ?? null);
  protected readonly canUseAllWarehouses = computed(() =>
    currentUserCanUseAllWarehouses(this.auth.currentUser(), ALL_WAREHOUSES_PERMISSION),
  );
  protected readonly canCreate = computed(() => this.hasPermission(`${PERMISSION_PREFIX}.create`));
  protected readonly canUpdate = computed(() => this.hasPermission(`${PERMISSION_PREFIX}.update`));
  protected readonly canDetail = computed(() => this.hasPermission(`${PERMISSION_PREFIX}.detail`));
  protected readonly isClosingAction = computed(() =>
    this.actionType() === 'TrackingClosed' || this.actionType() === 'RecordCancelled',
  );
  protected readonly hasActiveFilters = computed(
    () =>
      !!this.status() ||
      !!this.search().trim() ||
      !!this.expiryTo() ||
      (this.canUseAllWarehouses() && !!this.warehouseNo().trim()),
  );
  protected readonly movementEstimateByFirstRow = computed(() => {
    const response = this.response();
    const result = new Map<string, ExpiryShelfMovementEstimateDto>();
    const estimates = new Map<string, ExpiryShelfMovementEstimateDto>((response?.movementEstimates ?? []).map(item =>
      [`${item.warehouseNo}:${item.stockCode}`, item]));
    const seen = new Set<string>();
    for (const row of response?.items ?? []) {
      const key = `${row.warehouseNo}:${row.stockCode}`;
      const estimate = estimates.get(key);
      if (estimate && !seen.has(key)) result.set(row.batchId, estimate);
      seen.add(key);
    }
    return result;
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.listSubscription?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    this.listSubscription = this.service
      .getExpiryShelfChecks({
        warehouseNo: this.resolveWarehouseNo(),
        status: this.status() || null,
        search: this.search().trim() || null,
        expiryTo: this.expiryTo() || null,
        take: 500,
        includeMovementEstimates: true,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (value: ExpiryShelfListResponse) => this.response.set(value),
        error: (e: unknown) => this.error.set(getErrorMessage(e, 'SKT kayıtları yüklenemedi.')),
      });
  }

  protected toggleStatusFilter(target: ExpiryShelfStatus): void {
    this.status.update((current) => (current === target ? '' : target));
    this.load();
  }

  protected clearFilters(): void {
    this.warehouseNo.set('');
    this.status.set('');
    this.search.set('');
    this.expiryTo.set('');
    this.load();
  }

  protected openCreate(): void {
    if (this.saving()) return;
    this.resetCreate();
    this.modalError.set(null);
    this.createOpen.set(true);
    this.searchSuggestions();
  }

  protected searchSuggestions(): void {
    this.suggestionSubscription?.unsubscribe();
    this.suggestionLoading.set(true);
    this.modalError.set(null);
    this.suggestionSubscription = this.service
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
        error: (e: unknown) => this.modalError.set(getErrorMessage(e, 'Ürünler getirilemedi.')),
      });
  }

  protected selectProduct(product: ExpiryShelfSuggestionDto): void {
    if (this.saving()) return;
    this.suggestionSubscription?.unsubscribe();
    if (this.selectedProduct()?.stockCode !== product.stockCode) {
      this.batches.set([{ expiryDate: '', quantity: null }]);
      this.note.set('');
      this.createRequestId = this.newId();
    }
    this.selectedProduct.set(product);
    this.modalError.set(null);
  }

  protected addBatch(): void {
    if (this.saving()) return;
    this.batches.update((items) => [...items, { expiryDate: '', quantity: null }]);
    this.modalError.set(null);
  }

  protected removeBatch(index: number): void {
    if (this.saving() || this.batches().length <= 1) return;
    this.batches.update((items) => items.filter((_, i) => i !== index));
    this.modalError.set(null);
  }

  protected updateBatch(index: number, key: keyof DraftBatch, value: string | number | null): void {
    if (this.saving()) return;
    this.batches.update((items) =>
      items.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    );
    this.modalError.set(null);
  }

  protected save(): void {
    if (this.saving()) return;
    const product = this.selectedProduct();
    const batches = this.batches();
    if (
      !product || !batches.length ||
      batches.some((item) => !item.expiryDate || !item.quantity || !Number.isFinite(Number(item.quantity)) || item.quantity <= 0)
    ) {
      this.modalError.set('Ürün, SKT ve sıfırdan büyük miktar zorunludur.');
      return;
    }
    if (new Set(batches.map((item) => item.expiryDate)).size !== batches.length) {
      this.modalError.set('Aynı SKT tarihi iki kez girilemez.');
      return;
    }
    if (
      product.requiresIntegerQuantity &&
      batches.some((item) => !Number.isInteger(Number(item.quantity)))
    ) {
      this.modalError.set(`${product.unitName} birimli ürünlerde küsuratlı miktar girilemez.`);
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
    this.modalError.set(null);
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
          this.info.set(`${product.stockName} raf kontrolü kaydedildi.`);
          this.load();
        },
        error: (e: unknown) =>
          this.modalError.set(getErrorMessage(e, 'Raf kontrolü kaydedilemedi.')),
      });
  }

  protected openRecheck(row: ExpiryShelfListItemDto): void {
    if (this.saving()) return;
    this.resetCreate();
    if (this.canUseAllWarehouses()) this.warehouseNo.set(String(row.warehouseNo));
    this.selectedProduct.set({
      stockCode: row.stockCode, stockName: row.stockName, unitName: row.unitName,
      requiresIntegerQuantity: row.requiresIntegerQuantity ?? row.unitName === 'ADET',
      barcode: row.barcode, isExpiryFlagged: false, shelfLifeDays: null, lastCheckedAtUtc: row.checkedAtUtc,
    });
    this.batches.set([{ expiryDate: row.expiryDate, quantity: row.quantity }]);
    this.modalError.set(null);
    this.createOpen.set(true);
  }

  protected openAction(row: ExpiryShelfListItemDto, type: ExpiryShelfActionType = 'CheckedNoIssue'): void {
    if (this.saving()) return;
    this.modalError.set(null);
    this.actionRow.set(row);
    this.actionType.set(type);
    this.actionQuantity.set(null);
    this.actionNote.set('');
  }

  protected closeAction(): void {
    if (!this.saving()) {
      this.actionRow.set(null);
      this.modalError.set(null);
    }
  }

  protected saveAction(): void {
    const row = this.actionRow();
    if (!row || this.saving()) return;
    const actionType = this.actionType();
    if (this.isClosingAction() && this.actionNote().trim().length < 5) {
      this.modalError.set('Kapatma veya silme nedeni en az 5 karakter olmalıdır.');
      return;
    }
    this.saving.set(true);
    this.modalError.set(null);
    this.service
      .addExpiryShelfAction(row.checkId, {
        batchId: row.batchId,
        type: actionType,
        quantity: this.isClosingAction() ? null : this.actionQuantity(),
        note: this.actionNote().trim() || null,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => {
          this.actionRow.set(null);
          this.info.set(actionType === 'TrackingClosed' ? 'SKT takibi kapatıldı.'
            : actionType === 'RecordCancelled' ? 'SKT kaydı iptal edildi.' : `${row.stockName} için aksiyon kaydedildi.`);
          this.load();
        },
        error: (e: unknown) => this.modalError.set(getErrorMessage(e, 'Aksiyon kaydedilemedi.')),
      });
  }

  protected openHistory(row?: ExpiryShelfListItemDto): void {
    this.historySubscription?.unsubscribe();
    this.history.set([]);
    this.modalError.set(null);
    this.historyStockCode.set(row?.stockCode ?? '');
    this.historyWarehouseNo.set(row?.warehouseNo ?? this.resolveWarehouseNo() ?? this.currentWarehouseNo());
    this.historyOpen.set(true);
    if (row) this.loadHistory();
  }

  protected loadHistory(): void {
    this.historySubscription?.unsubscribe();
    const warehouseNo = this.historyWarehouseNo();
    const stockCode = this.historyStockCode().trim();
    if (!warehouseNo || warehouseNo <= 0 || !stockCode) {
      this.modalError.set('Depo numarası ve stok kodu zorunludur.');
      return;
    }
    this.historyLoading.set(true);
    this.modalError.set(null);
    this.history.set([]);
    this.historySubscription = this.service.getExpiryShelfHistory({ warehouseNo, stockCode, take: 50 })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.historyLoading.set(false)))
      .subscribe({
        next: (items: ExpiryShelfCheckDto[]) => this.history.set(items),
        error: (e: unknown) => this.modalError.set(getErrorMessage(e, 'SKT geçmişi getirilemedi.')),
      });
  }

  protected closeHistory(): void {
    this.historySubscription?.unsubscribe();
    this.historyOpen.set(false);
    this.modalError.set(null);
  }

  protected statusLabel(value: ExpiryShelfStatus): string {
    return {
      Expired: 'Süresi geçti',
      Critical: 'Kritik (0-3 gün)',
      Approaching: 'Yaklaşıyor (4-7 gün)',
      RecheckDue: 'Tekrar kontrol',
      Tracked: 'Takipte',
      Safe: 'Güvenli',
    }[value];
  }

  protected statusShortLabel(value: ExpiryShelfStatus): string {
    return {
      Expired: 'Süresi geçti',
      Critical: 'Kritik',
      Approaching: 'Yaklaşıyor',
      RecheckDue: 'Tekrar kontrol',
      Tracked: 'Takipte',
      Safe: 'Güvenli',
    }[value];
  }

  protected formatDaysRemaining(days: number): string {
    if (days < 0) return `${Math.abs(days)} gün geçti`;
    if (days === 0) return 'Bugün son gün';
    return `${days} gün kaldı`;
  }

  protected actionLabel(value: ExpiryShelfActionType | null): string {
    if (!value) return '—';
    return {
      CheckedNoIssue: 'Kontrol edildi',
      BroughtForward: 'Öne alındı',
      Discounted: 'İndirim yapıldı',
      SupplierReturn: 'Tedarikçi iadesi',
      RemovedFromShelf: 'Raftan kaldırıldı',
      Disposed: 'Zayiat',
      TrackingClosed: 'Takibi kapat',
      RecordCancelled: 'Kaydı sil (iptal)',
    }[value];
  }

  protected actionIcon(value: ExpiryShelfActionType): string {
    return {
      CheckedNoIssue: 'fa-circle-check',
      BroughtForward: 'fa-angles-right',
      Discounted: 'fa-tag',
      SupplierReturn: 'fa-rotate-left',
      RemovedFromShelf: 'fa-box-archive',
      Disposed: 'fa-trash-can',
      TrackingClosed: 'fa-check-double',
      RecordCancelled: 'fa-ban',
    }[value];
  }

  protected historyActionLabel(value: ExpiryShelfActionType): string {
    return value === 'TrackingClosed' ? 'Takip kapatıldı'
      : value === 'RecordCancelled' ? 'Kayıt iptal edildi' : this.actionLabel(value);
  }

  protected historyActionDate(check: ExpiryShelfCheckDto, batchId: string | null): string | null {
    return check.batches.find(batch => batch.id === batchId)?.expiryDate ?? null;
  }

  protected formatDate(value: string | null | undefined): string {
    if (!value) return '—';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;
    return DATE_TIME_FORMAT.format(parsed);
  }

  protected closeCreate(): void {
    if (!this.saving()) {
      this.suggestionSubscription?.unsubscribe();
      this.createOpen.set(false);
      this.modalError.set(null);
    }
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
    if (this.saving()) return;
    this.actionType.set(value);
    if (this.isClosingAction()) this.actionQuantity.set(null);
  }
  protected setActionQuantity(value: number | null): void {
    this.actionQuantity.set(value);
  }
  protected setActionNote(value: string): void {
    this.actionNote.set(value);
  }

  protected trackRow = (_: number, item: ExpiryShelfListItemDto): string => item.batchId;
  protected trackBatch = (index: number): number => index;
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
    this.suggestionSubscription?.unsubscribe();
    this.createRequestId = this.newId();
    this.selectedProduct.set(null);
    this.suggestionSearch.set('');
    this.suggestions.set([]);
    this.note.set('');
    this.batches.set([{ expiryDate: '', quantity: null }]);
  }

  private newId(): string {
    return generateClientRequestId();
  }
}
