import { CommonModule } from '@angular/common';
import { formatDateOnly } from '../../../../../core/api/furpa-merkez-api.utils';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import type {
  GreenGrocerOperationsAdjustmentApplyDto,
  GreenGrocerOperationsAdjustmentApplyHttpRequest,
  GreenGrocerOperationsAdjustmentDirection,
  GreenGrocerOperationsAdjustmentLineHttpRequest,
  GreenGrocerOperationsAdjustmentPreviewDto,
  GreenGrocerOperationsAdjustmentPreviewHttpRequest,
  GreenGrocerOperationsOverviewDto,
  GreenGrocerOperationsOverviewHttpRequest,
  GreenGrocerOperationsOverviewItemDto,
  GreenGrocerOperationsStatusSummaryDto,
  GreenGrocerOperationsTypeCode,
  IOfflineOperationResponseApiDto
} from '@interfaces';
import { finalize } from 'rxjs';

import { GreenGrocerService } from '../../../../../core/api/module-services/green-grocer.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import {
  currentUserHasPermission,
  formatCurrentWarehouseLabel,
  toPositiveWarehouseNo
} from '../../../core/admin-warehouse.helpers';
import {
  SafeCreatePendingStore,
  buildSafeCreatePendingScope,
  buildSafeCreateUserId
} from '../../../core/safe-create-pending.store';
import {
  SafeCreateFailure,
  classifySafeCreateFailure
} from '../../../core/safe-create-retry.helpers';

type FeedbackTone = 'error' | 'info' | 'success';
type SortDirection = 'asc' | 'desc';
type QuickRangeKey = 'today' | 'yesterday' | 'last3' | 'last7' | 'thisMonth';
type SortKey =
  | 'status'
  | 'stock'
  | 'purchase'
  | 'adjustment'
  | 'order'
  | 'estimated'
  | 'shipment'
  | 'currentStock'
  | 'count';

interface PageFeedback {
  tone: FeedbackTone;
  title: string;
  message: string;
}

interface SelectOption<TValue extends string = string> {
  value: TValue;
  label: string;
}

interface MetricCard {
  label: string;
  value: string;
  hint: string;
  tone?: 'default' | 'danger' | 'accent';
  filterStatusCode?: string | null;
}

const TASK_ID = 'green-grocer-operations';
const LIST_PERMISSION = 'green-grocer.operations.list';
const CREATE_PERMISSION = 'green-grocer.operations.create';
const ALL_WAREHOUSES_PERMISSION = 'green-grocer.operations.all-warehouses';
const ADJUSTMENT_OPERATION_CODE = 'green-grocer-adjustment.create';

const TYPE_OPTIONS: readonly SelectOption<GreenGrocerOperationsTypeCode>[] = [
  { value: 'all', label: 'Tüm Tipler' },
  { value: '10', label: 'Meyve' },
  { value: '11', label: 'Sebze' },
  { value: '12', label: 'Yeşillik' },
  { value: '23', label: 'Manav Sarf' }
];

const DIRECTION_OPTIONS: readonly SelectOption<GreenGrocerOperationsAdjustmentDirection>[] = [
  { value: 'increase', label: 'Stok Artış (Giriş)' },
  { value: 'decrease', label: 'Stok Azalış (Çıkış)' }
];

const REASON_OPTIONS: readonly SelectOption[] = [
  { value: 'weighing-difference', label: 'Hal Faturası / İç Tartım Farkı' },
  { value: 'spoilage', label: 'Fire / Çürük Çıkışı' },
  { value: 'tare-difference', label: 'Kasa / Dara Farkı' },
  { value: 'count-review', label: 'Sayım Kontrol Düzeltmesi' },
  { value: 'manual-correction', label: 'Manuel Stok Düzeltme' }
];

const INCREASE_SERIE_OPTIONS: readonly SelectOption[] = [
  { value: 'MNVE', label: 'MNVE (Standart Artış)' },
  { value: 'MNVİ', label: 'MNVİ (İç Tartım / Giriş)' },
  { value: 'MNVG', label: 'MNVG (Manav Giriş)' }
];

const DECREASE_SERIE_OPTIONS: readonly SelectOption[] = [
  { value: 'MNVF', label: 'MNVF (Fire / Azalış)' }
];

const QUICK_RANGES: readonly SelectOption<QuickRangeKey>[] = [
  { value: 'today', label: 'Bugün' },
  { value: 'yesterday', label: 'Dün' },
  { value: 'last3', label: 'Son 3 Gün' },
  { value: 'last7', label: 'Son 7 Gün' },
  { value: 'thisMonth', label: 'Bu Ay' }
];

const FLAG_LABELS: Readonly<Record<string, string>> = {
  'negative-stock': 'Eksi Stok',
  'current-stock': 'Stok Var',
  purchase: 'Alış',
  'adjustment-in': 'MNV Artış',
  'adjustment-out': 'MNV Azalış',
  order: 'Şube Siparişi',
  shipment: 'Şubeye Sevk',
  'incoming-transfer': 'Şubeden İade',
  'order-case-snapshot-missing': 'Kasa Snapshot Yok',
  count: 'Sayım Kaydı',
  'count-difference': 'Sayım Farkı',
  'no-activity': 'Hareket Yok'
};

@Component({
  selector: 'app-manav-operasyon-paneli-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './manav-operasyon-paneli-list.component.html',
  styleUrl: './manav-operasyon-paneli-list.component.scss'
})
export class ManavOperasyonPaneliListComponent {
  protected readonly page: DocsContentPage = DOCS_PAGES[TASK_ID];
  protected readonly typeOptions = TYPE_OPTIONS;
  protected readonly directionOptions = DIRECTION_OPTIONS;
  protected readonly reasonOptions = REASON_OPTIONS;
  protected readonly quickRanges = QUICK_RANGES;
  protected readonly maxDate = this.getToday();

  protected readonly filtersForm = new FormGroup({
    startDate: new FormControl(this.addDays(this.getToday(), -7), {
      nonNullable: true,
      validators: [Validators.required]
    }),
    endDate: new FormControl(this.getToday(), {
      nonNullable: true,
      validators: [Validators.required]
    }),
    warehouseNo: new FormControl<number | null>(56, {
      validators: [Validators.min(1)]
    }),
    typeCode: new FormControl<GreenGrocerOperationsTypeCode>('all', { nonNullable: true }),
    search: new FormControl('', { nonNullable: true }),
    onlyWithActivity: new FormControl(true, { nonNullable: true }),
    take: new FormControl(500, {
      nonNullable: true,
      validators: [Validators.min(1), Validators.max(2000)]
    })
  });

  protected readonly adjustmentForm = new FormGroup({
    warehouseNo: new FormControl<number | null>(56, {
      validators: [Validators.min(1)]
    }),
    stockCode: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(50)]
    }),
    direction: new FormControl<GreenGrocerOperationsAdjustmentDirection>('increase', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    quantity: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0.0001)]
    }),
    movementDate: new FormControl(this.getToday(), {
      nonNullable: true,
      validators: [Validators.required]
    }),
    documentDate: new FormControl(this.getToday(), { nonNullable: true }),
    documentNo: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(50)] }),
    documentSerie: new FormControl('MNVE', {
      nonNullable: true,
      validators: [Validators.maxLength(12)]
    }),
    counterWarehouseNo: new FormControl<number | null>(1, { validators: [Validators.min(1)] }),
    reasonCode: new FormControl('weighing-difference', {
      nonNullable: true,
      validators: [Validators.maxLength(80)]
    }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(250)] }),
    creator: new FormControl('MANAV', { nonNullable: true, validators: [Validators.maxLength(50)] }),
    acceptor: new FormControl('MERKEZ', { nonNullable: true, validators: [Validators.maxLength(50)] }),
    unitPrice: new FormControl<number | null>(0, { validators: [Validators.min(0)] })
  });

  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly greenGrocerService = inject(GreenGrocerService);
  private readonly safeCreatePendingStore = inject(SafeCreatePendingStore);
  private readonly quantityFormatter = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
  private readonly amountFormatter = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
  private loadSequence = 0;

  protected readonly overview = signal<GreenGrocerOperationsOverviewDto | null>(null);
  protected readonly feedback = signal<PageFeedback | null>(null);
  protected readonly adjustmentFeedback = signal<PageFeedback | null>(null);
  protected readonly adjustmentFailure = signal<SafeCreateFailure | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly isPreviewing = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly sortKey = signal<SortKey>('currentStock');
  protected readonly sortDirection = signal<SortDirection>('asc');
  protected readonly selectedStatusCode = signal<string | null>(null);
  protected readonly activeQuickRange = signal<QuickRangeKey | null>('last7');
  protected readonly selectedDetail = signal<GreenGrocerOperationsOverviewItemDto | null>(null);
  protected readonly adjustmentSourceItem = signal<GreenGrocerOperationsOverviewItemDto | null>(null);
  protected readonly isDetailDialogOpen = signal(false);
  protected readonly isAdjustmentDialogOpen = signal(false);
  protected readonly showAdvancedAdjustmentFields = signal(false);
  protected readonly adjustmentPreview = signal<GreenGrocerOperationsAdjustmentPreviewDto | null>(null);
  protected readonly adjustmentResult = signal<GreenGrocerOperationsAdjustmentApplyDto | null>(null);
  protected readonly clientRequestId = signal('');
  protected readonly forceCreateNew = signal(false);
  protected readonly adjustmentDirectionSignal = signal<GreenGrocerOperationsAdjustmentDirection>('increase');
  protected readonly adjustmentClientRequestId = computed(() => this.clientRequestId());
  protected readonly pendingAdjustmentCount = computed(() =>
    this.safeCreatePendingStore.findForOperation<GreenGrocerOperationsAdjustmentApplyHttpRequest>(
      buildSafeCreateUserId(this.currentUser()),
      'web',
      ADJUSTMENT_OPERATION_CODE
    ).length
  );
  protected readonly previewSignature = signal('');

  protected readonly availableSeries = computed<readonly SelectOption[]>(() =>
    this.adjustmentDirectionSignal() === 'decrease' ? DECREASE_SERIE_OPTIONS : INCREASE_SERIE_OPTIONS
  );

  protected readonly permissionCodes = computed(() =>
    this.uniquePermissionCodes(this.authService.getTaskPermissionCodes(TASK_ID))
  );
  protected readonly currentUser = computed(() => this.authService.currentUser());
  protected readonly canOpenPage = computed(() => this.authService.hasTaskAccess(TASK_ID));
  protected readonly canListOperations = computed(() => this.hasPermission(LIST_PERMISSION));
  protected readonly canCreateAdjustment = computed(() => this.hasPermission(CREATE_PERMISSION));
  protected readonly canUseAllWarehouses = computed(() =>
    currentUserHasPermission(this.currentUser(), ALL_WAREHOUSES_PERMISSION)
  );
  protected readonly warehouseScopeLabel = computed(() => {
    if (this.canUseAllWarehouses()) {
      return 'Depo seçilebilir';
    }

    return formatCurrentWarehouseLabel(this.currentUser());
  });
  protected readonly userWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.currentUser())
  );
  protected readonly pageRangeLabel = computed(() => {
    const overview = this.overview();
    const startDate = overview?.startDate ?? this.filtersForm.controls.startDate.value;
    const endDate = overview?.endDate ?? this.filtersForm.controls.endDate.value;

    return `${this.formatDate(startDate)} - ${this.formatDate(endDate)}`;
  });

  protected readonly metricCards = computed<MetricCard[]>(() => {
    const current = this.overview();
    const negativeCount = current?.negativeStockProductCount
      ?? (current?.items ?? []).filter((item) => item.currentStockQuantity < -0.01).length;
    const incomingTransfer = this.toNumber(current?.totalIncomingTransferQuantity);

    const cards: MetricCard[] = [
      {
        label: 'Ürün',
        value: String(current?.productCount ?? 0),
        hint: 'Aktif satır'
      },
      {
        label: 'Alış',
        value: this.formatQuantity(current?.totalPurchaseQuantity),
        hint: this.formatMoney(current?.totalPurchaseAmount)
      },
      {
        label: 'MNV Net',
        value: this.formatSignedQuantity(current?.totalAdjustmentNetQuantity),
        hint: `G ${this.formatQuantity(current?.totalAdjustmentInQuantity)} / Ç ${this.formatQuantity(current?.totalAdjustmentOutQuantity)}`
      },
      {
        label: 'Talep / Tahmin',
        value: this.formatQuantity(current?.totalOrderEstimatedQuantity),
        hint: `Kasa girişi: ${this.formatQuantity(current?.totalOrderInputQuantity)}`
      },
      {
        label: 'Sevk',
        value: this.formatQuantity(current?.totalShipmentQuantity),
        hint: incomingTransfer > 0 ? `Şubeden iade: +${this.formatQuantity(incomingTransfer)}` : 'Şubelere giden'
      },
      {
        label: 'Güncel Stok',
        value: this.formatQuantity(current?.totalCurrentStockQuantity),
        hint: current?.warehouseName?.trim() || 'Manav Depo',
        tone: this.toNumber(current?.totalCurrentStockQuantity) < 0 ? 'danger' : 'default'
      },
      {
        label: 'Eksi Stok',
        value: String(negativeCount),
        hint: negativeCount > 0 ? 'Filtrelemek için tıkla' : 'Sorun yok',
        tone: negativeCount > 0 ? 'danger' : 'accent',
        filterStatusCode: negativeCount > 0 ? 'negative-stock' : null
      }
    ];

    return cards;
  });

  protected readonly allItems = computed(() => this.overview()?.items ?? []);

  protected readonly sortedItems = computed(() => {
    const activeStatus = this.selectedStatusCode();
    const sourceRows = this.allItems();
    const filteredRows =
      activeStatus === 'negative-stock'
        ? sourceRows.filter(
            (item) => item.primaryStatusCode === 'negative-stock' || item.currentStockQuantity < -0.01
          )
        : activeStatus
          ? sourceRows.filter((item) => item.primaryStatusCode === activeStatus)
          : [...sourceRows];
    const key = this.sortKey();
    const directionMultiplier = this.sortDirection() === 'asc' ? 1 : -1;

    return [...filteredRows].sort((left, right) => this.compareRows(left, right, key) * directionMultiplier);
  });

  protected readonly statusSummaries = computed(() => this.overview()?.statusSummaries ?? []);
  protected readonly selectedDetailTitle = computed(() => {
    const item = this.selectedDetail();
    return item ? this.getProductTitle(item) : 'Satır Detayı';
  });
  protected readonly adjustmentDialogTitle = computed(() => {
    const item = this.adjustmentSourceItem();
    return item ? this.getProductTitle(item) : 'MNV Düzeltme';
  });
  protected readonly selectedDetailItem = computed(() => this.selectedDetail());
  protected readonly selectedAdjustmentItem = computed(() => this.adjustmentSourceItem());
  protected readonly preview = computed(() => this.adjustmentPreview());
  protected readonly isPreviewFresh = computed(
    () => !!this.adjustmentPreview() && this.previewSignature() === this.buildAdjustmentSignature()
  );

  protected readonly trackByMetric = (_index: number, item: MetricCard): string => item.label;
  protected readonly trackByStatus = (_index: number, item: GreenGrocerOperationsStatusSummaryDto): string =>
    item.statusCode;
  protected readonly trackByItem = (_index: number, item: GreenGrocerOperationsOverviewItemDto): string =>
    item.stockCode;
  protected readonly trackByOption = (_index: number, item: SelectOption): string => item.value;

  constructor() {
    this.adjustmentForm.controls.direction.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((direction: GreenGrocerOperationsAdjustmentDirection) => {
        this.adjustmentDirectionSignal.set(direction);
        this.syncDocumentSerie(direction);
      });

    this.adjustmentForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.adjustmentPreview.set(null);
        this.adjustmentResult.set(null);
        this.previewSignature.set('');
      });

    this.loadOverview();
    this.checkPendingAdjustments();
  }

  protected applyQuickRange(range: QuickRangeKey): void {
    const today = this.getToday();
    let startDate = today;
    let endDate = today;

    switch (range) {
      case 'today':
        startDate = today;
        endDate = today;
        break;
      case 'yesterday':
        startDate = this.addDays(today, -1);
        endDate = startDate;
        break;
      case 'last3':
        startDate = this.addDays(today, -2);
        endDate = today;
        break;
      case 'last7':
        startDate = this.addDays(today, -6);
        endDate = today;
        break;
      case 'thisMonth':
        startDate = `${today.slice(0, 7)}-01`;
        endDate = today;
        break;
    }

    this.activeQuickRange.set(range);
    this.filtersForm.patchValue({ startDate, endDate });
    this.loadOverview();
  }

  protected onManualDateChange(): void {
    this.activeQuickRange.set(null);
  }

  protected toggleStatusFilter(statusCode: string | null | undefined): void {
    if (!statusCode) {
      this.selectedStatusCode.set(null);
      return;
    }

    this.selectedStatusCode.update((current) => (current === statusCode ? null : statusCode));
  }

  protected loadOverview(successFeedback?: PageFeedback): void {
    if (!this.canListOperations()) {
      this.feedback.set({
        tone: 'error',
        title: 'Yetki Yok',
        message: 'Manav operasyon özetini listelemek için list yetkisi gerekiyor.'
      });
      return;
    }

    if (this.filtersForm.invalid) {
      this.filtersForm.markAllAsTouched();
      this.feedback.set({
        tone: 'error',
        title: 'Filtre Eksik',
        message: 'Tarih aralığı, limit ve depo alanlarını kontrol edin.'
      });
      return;
    }

    const request = this.buildOverviewRequest();
    const sequence = ++this.loadSequence;

    this.feedback.set(null);
    this.isLoading.set(true);
    this.greenGrocerService
      .getOperationsOverview(request)
      .pipe(
        finalize(() => {
          if (sequence === this.loadSequence) {
            this.isLoading.set(false);
          }
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (overview: GreenGrocerOperationsOverviewDto) => {
          if (sequence !== this.loadSequence) {
            return;
          }

          const normalized = this.normalizeOverview(overview);
          this.overview.set(normalized);

          const activeStatus = this.selectedStatusCode();
          const hasActiveStatus =
            activeStatus === 'negative-stock'
              ? (normalized.negativeStockProductCount ?? 0) > 0 ||
                normalized.statusSummaries.some((summary) => summary.statusCode === activeStatus)
              : normalized.statusSummaries.some((summary) => summary.statusCode === activeStatus);
          if (activeStatus && !hasActiveStatus) {
            this.selectedStatusCode.set(null);
          }

          this.feedback.set(successFeedback ?? null);
        },
        error: (error: unknown) => {
          if (sequence !== this.loadSequence) {
            return;
          }

          this.overview.set(null);
          this.feedback.set({
            tone: 'error',
            title: 'Liste Alınamadı',
            message: this.getErrorMessage(error)
          });
        }
      });
  }

  protected exportCsv(): void {
    const rows = this.sortedItems();
    if (!rows.length) {
      return;
    }

    const headers = [
      'Stok Kodu',
      'Ürün Adı',
      'Tip',
      'Birim',
      'Durum',
      'Alış Miktar',
      'Alış Tutar (TL)',
      'Alış Evrak',
      'MNV Giriş',
      'MNV Çıkış',
      'MNV Net',
      'Şube Talep (Kasa)',
      'Şube Tahmini',
      'Şube Mikro Sipariş',
      'Sevk Miktar',
      'Şubeden İade',
      'Güncel Stok',
      'Son Sayım',
      'Sayım Farkı',
      'Son Sayım Tarihi'
    ];

    const escapeCell = (value: unknown): string => {
      const text = value === null || value === undefined ? '' : String(value);
      return `"${text.replace(/"/g, '""')}"`;
    };

    const csvLines = [
      headers.map(escapeCell).join(';'),
      ...rows.map((item) =>
        [
          item.stockCode,
          item.stockName,
          this.getTypeLabel(item.modelCode, item.modelName),
          item.unitName || '',
          item.primaryStatusName || '',
          this.formatQuantity(item.purchaseQuantity),
          this.formatQuantity(item.purchaseAmount),
          item.purchaseDocumentCount,
          this.formatQuantity(item.adjustmentInQuantity),
          this.formatQuantity(item.adjustmentOutQuantity),
          this.formatSignedQuantity(item.adjustmentNetQuantity),
          this.formatQuantity(item.orderInputQuantity),
          this.formatQuantity(item.orderEstimatedQuantity),
          this.formatQuantity(item.orderMicroQuantity),
          this.formatQuantity(item.shipmentQuantity),
          this.formatQuantity(item.incomingTransferQuantity),
          this.formatQuantity(item.currentStockQuantity),
          item.lastCountQuantity !== null ? this.formatQuantity(item.lastCountQuantity) : '',
          item.countDifferenceAtCountDate !== null ? this.formatSignedQuantity(item.countDifferenceAtCountDate) : '',
          this.formatDate(item.lastCountDate)
        ]
          .map(escapeCell)
          .join(';')
      )
    ];

    const blob = new Blob([`\uFEFF${csvLines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const raw = this.filtersForm.getRawValue();
    link.href = url;
    link.download = `manav-operasyon-depo-${raw.warehouseNo ?? 56}-${raw.startDate}_${raw.endDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  protected sortBy(key: SortKey): void {
    if (this.sortKey() === key) {
      this.sortDirection.update((direction) => (direction === 'asc' ? 'desc' : 'asc'));
      return;
    }

    this.sortKey.set(key);
    this.sortDirection.set(key === 'stock' || key === 'status' || key === 'currentStock' ? 'asc' : 'desc');
  }

  protected getSortMark(key: SortKey): string {
    if (this.sortKey() !== key) {
      return '';
    }

    return this.sortDirection() === 'asc' ? ' ↑' : ' ↓';
  }

  protected setSort(key: SortKey): void {
    this.sortBy(key);
  }

  protected getSortLabel(key: SortKey): string {
    return this.getSortMark(key);
  }

  protected openDetail(item: GreenGrocerOperationsOverviewItemDto): void {
    this.selectedDetail.set(item);
    this.isDetailDialogOpen.set(true);
  }

  protected openDetailDialog(item: GreenGrocerOperationsOverviewItemDto): void {
    this.openDetail(item);
  }

  protected closeDetailDialog(): void {
    this.isDetailDialogOpen.set(false);
    this.selectedDetail.set(null);
  }

  protected openAdjustmentDialog(item: GreenGrocerOperationsOverviewItemDto | null = null): void {
    if (!this.canCreateAdjustment()) {
      this.feedback.set({
        tone: 'error',
        title: 'Yetki Yok',
        message: 'MNV düzeltmesi kaydetmek için create yetkisi gerekiyor.'
      });
      return;
    }

    const suggestion = this.getSuggestedAdjustment(item);
    const direction = suggestion.direction;
    const quantity = suggestion.quantity > 0 ? suggestion.quantity : null;
    const warehouseNo = this.getEffectiveWarehouseNo();

    this.adjustmentSourceItem.set(item);
    this.adjustmentDirectionSignal.set(direction);
    this.showAdvancedAdjustmentFields.set(false);
    this.clientRequestId.set(this.generateClientRequestId());
    this.forceCreateNew.set(false);
    this.adjustmentFailure.set(null);
    this.adjustmentPreview.set(null);
    this.adjustmentResult.set(null);
    this.previewSignature.set('');
    this.adjustmentFeedback.set(null);
    this.adjustmentForm.reset({
      warehouseNo,
      stockCode: item?.stockCode ?? '',
      direction,
      quantity,
      movementDate: this.getToday(),
      documentDate: this.getToday(),
      documentNo: '',
      documentSerie: this.getDefaultDocumentSerie(direction),
      counterWarehouseNo: 1,
      reasonCode: suggestion.reasonCode,
      description: suggestion.description,
      creator: 'MANAV',
      acceptor: 'MERKEZ',
      unitPrice: item && item.purchaseUnitPrice > 0 ? Number(item.purchaseUnitPrice.toFixed(2)) : 0
    });
    this.isAdjustmentDialogOpen.set(true);
  }

  protected toggleAdvancedAdjustmentFields(): void {
    this.showAdvancedAdjustmentFields.update((open) => !open);
  }

  protected closeAdjustmentDialog(): void {
    if (this.isSaving() || this.isPreviewing()) {
      return;
    }

    this.isAdjustmentDialogOpen.set(false);
    this.adjustmentSourceItem.set(null);
    this.adjustmentFeedback.set(null);
    this.adjustmentPreview.set(null);
    this.adjustmentResult.set(null);
    this.previewSignature.set('');
  }

  protected applyDirectionDefaults(): void {
    const dir = this.adjustmentForm.controls.direction.value;
    this.adjustmentDirectionSignal.set(dir);
    this.syncDocumentSerie(dir);
  }

  protected previewAdjustment(): void {
    if (this.adjustmentForm.invalid) {
      this.adjustmentForm.markAllAsTouched();
      this.adjustmentFeedback.set({
        tone: 'error',
        title: 'Bilgi Eksik',
        message: 'Stok kodu, yön, tarih ve miktar alanlarını kontrol edin.'
      });
      return;
    }

    const request = this.buildAdjustmentPreviewRequest();
    const signature = this.buildAdjustmentSignature();

    this.isPreviewing.set(true);
    this.adjustmentFeedback.set(null);
    this.greenGrocerService
      .previewOperationsAdjustment(request)
      .pipe(
        finalize(() => this.isPreviewing.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (preview: GreenGrocerOperationsAdjustmentPreviewDto) => {
          this.adjustmentPreview.set(preview);
          this.previewSignature.set(signature);
          this.adjustmentFeedback.set({
            tone: 'success',
            title: 'Önizleme Hazır',
            message: `${preview.directionName} / ${preview.documentSerie} / ${this.formatQuantity(preview.totalQuantity)}`
          });
        },
        error: (error: unknown) => {
          this.adjustmentPreview.set(null);
          this.previewSignature.set('');
          this.adjustmentFeedback.set({
            tone: 'error',
            title: 'Önizleme Alınamadı',
            message: this.getErrorMessage(error)
          });
        }
      });
  }

  protected saveAdjustment(): void {
    if (!this.canCreateAdjustment() || this.adjustmentFailure()?.blocksSubmit) {
      return;
    }

    if (!this.isPreviewFresh()) {
      this.adjustmentFeedback.set({
        tone: 'error',
        title: 'Önizleme Gerekli',
        message: 'Kaydetmeden önce güncel bilgilerle önizleme alın.'
      });
      return;
    }

    const request = this.buildAdjustmentApplyRequest();
    const pendingScope = {
      ...buildSafeCreatePendingScope(
        this.currentUser(),
        ADJUSTMENT_OPERATION_CODE,
        request
      ),
      warehouseNo: request.warehouseNo ?? this.currentUser()?.depoNo ?? 0
    };
    this.safeCreatePendingStore.save(pendingScope, request);

    this.isSaving.set(true);
    this.adjustmentFeedback.set(null);
    this.greenGrocerService
      .applyOperationsAdjustment(request)
      .pipe(
        finalize(() => this.isSaving.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (result: GreenGrocerOperationsAdjustmentApplyDto) => {
          this.safeCreatePendingStore.remove(pendingScope, request.clientRequestId);
          this.forceCreateNew.set(false);
          this.adjustmentFailure.set(null);
          this.adjustmentResult.set(result);
          this.adjustmentFeedback.set({
            tone: 'success',
            title: 'Düzeltme Kaydedildi',
            message: `${result.documentSerie}/${result.documentOrderNo} fişi oluşturuldu.`
          });
          this.loadOverview({
            tone: 'success',
            title: 'Panel Güncellendi',
            message: `${result.documentSerie}/${result.documentOrderNo} kaydı sonrası operasyon özeti yenilendi.`
          });
        },
        error: (error: HttpErrorResponse) => {
          const failure = classifySafeCreateFailure(error, 'MNV düzeltmesi kaydedilemedi.');
          this.adjustmentFailure.set(failure);
          if (failure.retryable === true || error.status === 409) {
            this.safeCreatePendingStore.markFailure(
              pendingScope,
              request.clientRequestId,
              failure
            );
          } else {
            this.safeCreatePendingStore.remove(pendingScope, request.clientRequestId);
          }
          this.adjustmentFeedback.set({
            tone: 'error',
            title: 'Kayıt Başarısız',
            message: failure.message
          });
        }
      });
  }

  protected startNewAdjustmentAttempt(): void {
    this.clientRequestId.set(this.generateClientRequestId());
    this.forceCreateNew.set(true);
    this.adjustmentFailure.set(null);
    this.adjustmentFeedback.set(null);
    this.saveAdjustment();
  }

  protected checkPendingAdjustments(): void {
    const records = this.safeCreatePendingStore
      .findForOperation<GreenGrocerOperationsAdjustmentApplyHttpRequest>(
        buildSafeCreateUserId(this.currentUser()),
        'web',
        ADJUSTMENT_OPERATION_CODE
      );

    for (const record of records) {
      const clientRequestId = record.request.clientRequestId;
      this.greenGrocerService
        .getOperationsAdjustmentOfflineStatus(clientRequestId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (status: IOfflineOperationResponseApiDto<GreenGrocerOperationsAdjustmentApplyDto>) => {
            const normalizedStatus = status.status.trim().toLocaleLowerCase('tr-TR');
            const recommendedAction = status.recommendedAction?.trim() || null;
            if (normalizedStatus === 'completed' || recommendedAction === 'Completed') {
              this.safeCreatePendingStore.remove(record.scope, clientRequestId);
              return;
            }

            if (normalizedStatus === 'cancelled' || recommendedAction === 'ClearCancelled') {
              this.safeCreatePendingStore.remove(record.scope, clientRequestId);
              return;
            }

            this.safeCreatePendingStore.markFailure(record.scope, clientRequestId, {
              message: status.errorMessage
                || (normalizedStatus === 'processing'
                  ? 'MNV düzeltmesi backend tarafında işleniyor.'
                  : 'MNV düzeltmesi tamamlanamadı.'),
              errorCode: status.errorCode,
              retryable: normalizedStatus === 'processing' ? true : status.retryable,
              recoveryState: status.recoveryState,
              recommendedAction:
                recommendedAction || (normalizedStatus === 'processing' ? 'WaitAndCheck' : 'NeedsReview'),
              blocksSubmit: recommendedAction !== 'RetrySameRequest',
              allowsNewAttempt: false
            });
          },
          error: () => {
            // Yerel istek korunur; kullanıcı yeni bir düzeltme açmaya devam edebilir.
          }
        });
    }
  }

  protected formatQuantity(value: number | null | undefined): string {
    return this.quantityFormatter.format(this.toNumber(value));
  }

  protected formatSignedQuantity(value: number | null | undefined): string {
    const numberValue = this.toNumber(value);
    const prefix = numberValue > 0 ? '+' : '';
    return `${prefix}${this.formatQuantity(numberValue)}`;
  }

  protected formatMoney(value: number | null | undefined): string {
    return `${this.amountFormatter.format(this.toNumber(value))} TL`;
  }

  protected formatDate(value: string | null | undefined): string {
    if (!value?.trim()) {
      return '-';
    }

    return value.slice(0, 10).split('-').reverse().join('.');
  }

  protected getProductTitle(item: GreenGrocerOperationsOverviewItemDto): string {
    return item.stockName?.trim() || item.stockCode;
  }

  protected getTypeLabel(typeCode: string | null | undefined, typeName?: string | null): string {
    if (typeName?.trim()) {
      return typeName.trim();
    }

    switch (typeCode?.trim()) {
      case '10':
        return 'Meyve';
      case '11':
        return 'Sebze';
      case '12':
        return 'Yeşillik';
      case '23':
        return 'Manav Sarf';
      default:
        return typeCode?.trim() || '-';
    }
  }

  protected getStatusClass(
    itemOrStatusCode: GreenGrocerOperationsOverviewItemDto | string | null | undefined
  ): string {
    const status = (
      typeof itemOrStatusCode === 'string'
        ? itemOrStatusCode
        : itemOrStatusCode?.primaryStatusCode ?? ''
    ).toLowerCase();

    if (
      status === 'negative-stock' ||
      status === 'count-difference' ||
      status.includes('risk') ||
      status.includes('negative') ||
      status.includes('problem')
    ) {
      return 'status-danger';
    }

    if (
      status === 'order-waiting-shipment' ||
      status === 'purchase-without-adjustment' ||
      status.includes('missing') ||
      status.includes('warning') ||
      status.includes('open')
    ) {
      return 'status-warning';
    }

    if (status === 'watch') {
      return 'status-neutral';
    }

    return 'status-balanced';
  }

  protected getFlagLabels(item: GreenGrocerOperationsOverviewItemDto): string[] {
    if (!item.flags?.length) {
      return [];
    }

    return item.flags.map((flag) => FLAG_LABELS[flag] ?? flag);
  }

  protected getFlagText(item: GreenGrocerOperationsOverviewItemDto): string {
    const labels = this.getFlagLabels(item);
    return labels.length ? labels.join(', ') : '-';
  }

  private buildOverviewRequest(): GreenGrocerOperationsOverviewHttpRequest {
    const raw = this.filtersForm.getRawValue();
    const warehouseNo = this.canUseAllWarehouses()
      ? toPositiveWarehouseNo(raw.warehouseNo)
      : null;
    const typeCode = raw.typeCode === 'all' || raw.typeCode === 'tum' ? null : raw.typeCode;
    const take = Math.min(Math.max(Number(raw.take) || 500, 1), 2000);

    return {
      startDate: raw.startDate,
      endDate: raw.endDate,
      warehouseNo,
      typeCode,
      search: raw.search.trim() || null,
      onlyWithActivity: raw.onlyWithActivity,
      take
    };
  }

  private buildAdjustmentPreviewRequest(): GreenGrocerOperationsAdjustmentPreviewHttpRequest {
    const raw = this.adjustmentForm.getRawValue();

    return {
      warehouseNo: this.canUseAllWarehouses() ? toPositiveWarehouseNo(raw.warehouseNo) : null,
      direction: raw.direction,
      movementDate: raw.movementDate,
      documentSerie: raw.documentSerie.trim() || null,
      reasonCode: raw.reasonCode.trim() || null,
      lines: [this.buildAdjustmentLine()]
    };
  }

  private buildAdjustmentApplyRequest(): GreenGrocerOperationsAdjustmentApplyHttpRequest {
    const raw = this.adjustmentForm.getRawValue();

    return {
      ...this.buildAdjustmentPreviewRequest(),
      clientRequestId: this.clientRequestId(),
      ...(this.forceCreateNew() ? { forceCreateNew: true } : {}),
      documentDate: raw.documentDate || null,
      documentNo: raw.documentNo.trim() || null,
      counterWarehouseNo: toPositiveWarehouseNo(raw.counterWarehouseNo),
      description: raw.description.trim() || null,
      creator: raw.creator.trim() || null,
      acceptor: raw.acceptor.trim() || null
    };
  }

  private buildAdjustmentLine(): GreenGrocerOperationsAdjustmentLineHttpRequest {
    const raw = this.adjustmentForm.getRawValue();

    return {
      stockCode: raw.stockCode.trim(),
      quantity: Number(raw.quantity) || 0,
      unitPointer: 1,
      unitPrice: raw.unitPrice,
      description: raw.description.trim() || null
    };
  }

  private buildAdjustmentSignature(): string {
    const raw = this.adjustmentForm.getRawValue();

    return JSON.stringify({
      warehouseNo: this.canUseAllWarehouses() ? toPositiveWarehouseNo(raw.warehouseNo) : null,
      stockCode: raw.stockCode.trim(),
      direction: raw.direction,
      quantity: Number(raw.quantity) || 0,
      movementDate: raw.movementDate,
      documentSerie: raw.documentSerie.trim(),
      reasonCode: raw.reasonCode.trim(),
      unitPointer: 1,
      unitPrice: raw.unitPrice,
      description: raw.description.trim()
    });
  }

  private getEffectiveWarehouseNo(): number | null {
    if (this.canUseAllWarehouses()) {
      return toPositiveWarehouseNo(this.filtersForm.controls.warehouseNo.value) ?? 56;
    }

    return null;
  }

  private getSuggestedAdjustment(
    item: GreenGrocerOperationsOverviewItemDto | null
  ): {
    direction: GreenGrocerOperationsAdjustmentDirection;
    quantity: number;
    reasonCode: string;
    description: string;
  } {
    if (!item) {
      return {
        direction: 'increase',
        quantity: 0,
        reasonCode: 'weighing-difference',
        description: ''
      };
    }

    const currentStock = this.toNumber(item.currentStockQuantity);
    if (currentStock < -0.01) {
      return {
        direction: 'increase',
        quantity: Number(Math.abs(currentStock).toFixed(2)),
        reasonCode: 'weighing-difference',
        description: `${item.stockCode} eksi stok düzeltmesi`
      };
    }

    const countDifference = this.toNumber(item.countDifferenceAtCountDate);
    if (Math.abs(countDifference) > 0.01) {
      return {
        direction: countDifference < 0 ? 'decrease' : 'increase',
        quantity: Number(Math.abs(countDifference).toFixed(2)),
        reasonCode: 'count-review',
        description: `${item.stockCode} sayım farkı düzeltmesi`
      };
    }

    return {
      direction: 'increase',
      quantity: 0,
      reasonCode: 'weighing-difference',
      description: `${item.stockCode} iç tartım farkı`
    };
  }

  private syncDocumentSerie(direction: GreenGrocerOperationsAdjustmentDirection): void {
    this.adjustmentForm.controls.documentSerie.setValue(this.getDefaultDocumentSerie(direction), {
      emitEvent: false
    });
  }

  private getDefaultDocumentSerie(direction: GreenGrocerOperationsAdjustmentDirection): string {
    return direction === 'decrease' ? 'MNVF' : 'MNVE';
  }

  private normalizeOverview(
    overview: GreenGrocerOperationsOverviewDto | null | undefined
  ): GreenGrocerOperationsOverviewDto {
    const items = (overview?.items ?? []).map((item) => ({
      ...item,
      incomingTransferQuantity: this.toNumber(item.incomingTransferQuantity),
      incomingTransferDocumentCount: item.incomingTransferDocumentCount ?? 0,
      lastIncomingTransferDate: item.lastIncomingTransferDate ?? null
    }));

    return {
      warehouseNo: overview?.warehouseNo ?? null,
      warehouseName: overview?.warehouseName ?? null,
      startDate: overview?.startDate ?? this.filtersForm.controls.startDate.value,
      endDate: overview?.endDate ?? this.filtersForm.controls.endDate.value,
      productCount: overview?.productCount ?? items.length,
      totalCurrentStockQuantity: this.toNumber(overview?.totalCurrentStockQuantity),
      totalPurchaseQuantity: this.toNumber(overview?.totalPurchaseQuantity),
      totalPurchaseAmount: this.toNumber(overview?.totalPurchaseAmount),
      totalAdjustmentInQuantity: this.toNumber(overview?.totalAdjustmentInQuantity),
      totalAdjustmentOutQuantity: this.toNumber(overview?.totalAdjustmentOutQuantity),
      totalAdjustmentNetQuantity: this.toNumber(overview?.totalAdjustmentNetQuantity),
      totalOrderInputQuantity: this.toNumber(overview?.totalOrderInputQuantity),
      totalOrderEstimatedQuantity: this.toNumber(overview?.totalOrderEstimatedQuantity),
      totalShipmentQuantity: this.toNumber(overview?.totalShipmentQuantity),
      totalLatestCountQuantity: this.toNumber(overview?.totalLatestCountQuantity),
      totalIncomingTransferQuantity: this.toNumber(overview?.totalIncomingTransferQuantity),
      negativeStockProductCount:
        overview?.negativeStockProductCount ?? items.filter((item) => item.currentStockQuantity < -0.01).length,
      statusSummaries: overview?.statusSummaries ?? [],
      items
    };
  }

  private compareRows(
    left: GreenGrocerOperationsOverviewItemDto,
    right: GreenGrocerOperationsOverviewItemDto,
    key: SortKey
  ): number {
    switch (key) {
      case 'status':
        return (left.primaryStatusName || '').localeCompare(right.primaryStatusName || '', 'tr-TR');
      case 'stock':
        return this.getProductTitle(left).localeCompare(this.getProductTitle(right), 'tr-TR', {
          numeric: true,
          sensitivity: 'base'
        });
      case 'purchase':
        return this.toNumber(left.purchaseQuantity) - this.toNumber(right.purchaseQuantity);
      case 'adjustment':
        return this.toNumber(left.adjustmentNetQuantity) - this.toNumber(right.adjustmentNetQuantity);
      case 'order':
        return this.toNumber(left.orderEstimatedQuantity) - this.toNumber(right.orderEstimatedQuantity);
      case 'estimated':
        return this.toNumber(left.orderEstimatedQuantity) - this.toNumber(right.orderEstimatedQuantity);
      case 'shipment':
        return this.toNumber(left.shipmentQuantity) - this.toNumber(right.shipmentQuantity);
      case 'currentStock':
        return this.toNumber(left.currentStockQuantity) - this.toNumber(right.currentStockQuantity);
      case 'count':
        return this.toNumber(left.lastCountQuantity) - this.toNumber(right.lastCountQuantity);
      default:
        return 0;
    }
  }

  private hasPermission(permissionCode: string): boolean {
    const normalizedCode = this.normalizePermission(permissionCode);

    return (
      this.permissionCodes().some((code) => this.normalizePermission(code) === normalizedCode) ||
      currentUserHasPermission(this.currentUser(), permissionCode)
    );
  }

  private uniquePermissionCodes(values: readonly string[]): string[] {
    return values.filter((value, index, items) => !!value && items.indexOf(value) === index);
  }

  private normalizePermission(value: string): string {
    return value.trim().toLocaleLowerCase('tr-TR');
  }

  private toNumber(value: number | null | undefined): number {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : 0;
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const message = this.readErrorMessage(error.error);
      return message || `API hatası: ${error.status}`;
    }

    return error instanceof Error ? error.message : 'İşlem tamamlanamadı.';
  }

  private readErrorMessage(errorBody: unknown): string {
    if (!errorBody) {
      return '';
    }

    if (typeof errorBody === 'string') {
      return errorBody;
    }

    if (typeof errorBody === 'object') {
      const body = errorBody as { message?: unknown; detail?: unknown; title?: unknown };
      return String(body.message ?? body.detail ?? body.title ?? '');
    }

    return '';
  }

  private generateClientRequestId(): string {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  private getToday(): string {
    return formatDateOnly(new Date());
  }

  private addDays(dateValue: string, days: number): string {
    const date = new Date(`${dateValue}T00:00:00`);
    date.setDate(date.getDate() + days);
    return formatDateOnly(date);
  }
}
