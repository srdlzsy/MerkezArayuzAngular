import { CommonModule } from '@angular/common';
import { Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import type {
  ITrendyolGoBatchItemsRequestApiDto,
  ITrendyolGoInvoiceLinkRequestApiDto,
  ITrendyolGoInvoiceRequestApiDto,
  ITrendyolGoCatalogPreviewItemApiDto,
  ITrendyolGoPriceStockPreviewItemApiDto,
  ITrendyolGoDirectPriceStockItemApiDto,
  ITrendyolGoDirectPriceStockPreviewApiDto,
  ITrendyolGoDirectPriceStockDispatchHttpRequestApiDto,
  ITrendyolGoDirectPriceStockDispatchResultApiDto,
  ITrendyolGoDirectStoreDispatchResultApiDto,
  ITrendyolGoCatalogAutoCreateResultApiDto,
  ITrendyolGoBatchWorkflowApiDto,
  ITrendyolGoBranchPosSyncTaskApiDto,
  ITrendyolGoWorkflowStatusApiDto,
  ITrendyolGoAdministrationOverviewApiDto,
  ITrendyolGoStoreSettingApiDto,
  ITrendyolGoCategorySyncResultApiDto,
  ITrendyolGoCategoryMappingApiDto,
  ITrendyolGoBrandMappingApiDto,
  ITrendyolGoProductCategoryOverrideApiDto
} from '@interfaces';
import { finalize, firstValueFrom, Observable } from 'rxjs';

import {
  EntegrasyonIslemleriService,
  TrendyolGoConnectionStatusDto,
  TrendyolGoJsonDto,
  TrendyolGoStoreMappingDto,
  TrendyolGoPriceStockPreviewDto,
  TrendyolGoPriceStockRefreshStatusDto,
  TrendyolGoPriceStockDispatchDto,
  TrendyolGoCatalogPreviewDto,
  TrendyolGoCatalogDispatchDto
} from '../../../../../core/api/module-services/entegrasyon-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import {
  currentUserHasPermission,
  normalizePermissionCode
} from '../../../core/admin-warehouse.helpers';
import { exportRowsToExcel } from '../../../core/excel-export/excel-export.utils';
import { DocumentPrintService } from '../../../core/document-print/document-print.service';
import { getErrorMessage } from '../../../settings/settings-task.helpers';
import {
  buildTrendyolGoClaimTemplate,
  buildTrendyolGoDirectConfirmScopeDetail,
  buildTrendyolGoDirectDispatchButtonLabel,
  buildTrendyolGoDirectDispatchSummary,
  buildTrendyolGoFailedExcelRows,
  buildTrendyolGoModalSessionSummary,
  buildTrendyolGoModalStoreRows,
  buildTrendyolGoOrderCardView,
  buildTrendyolGoPackageTemplate,
  buildTrendyolGoProductBatchTemplate,
  calculateTrendyolGoPriceDelta,
  calculateTrendyolGoStockDelta,
  canDispatchTrendyolGoDirectPriceStock,
  type ClaimAction,
  type DirectDispatchModalFilter,
  type DirectTargetScope,
  extractTrendyolGoBatchIds,
  extractTrendyolGoOrderLines,
  extractTrendyolGoRows,
  filterTrendyolGoWorkflows,
  formatTrendyolGoBatchRequestTypeLabel,
  formatTrendyolGoBatchWorkflowKindLabel,
  formatTrendyolGoBatchWorkflowLabel,
  formatTrendyolGoDateIso,
  formatTrendyolGoDirectStoreStatusLabel,
  formatTrendyolGoEnvironmentLabel,
  formatTrendyolGoPreviewItemStatusLabel,
  formatTrendyolGoSettingSourceLabel,
  formatTrendyolGoSnapshotStatusLabel,
  getTrendyolGoCustomerName,
  getTrendyolGoNumericValue,
  getTrendyolGoOrderAmount,
  getTrendyolGoOrderDate,
  getTrendyolGoOrderId,
  getTrendyolGoOrderNumber,
  getTrendyolGoOrderStatus,
  getTrendyolGoOrderStatusLabel,
  getTrendyolGoOrderStatusTone,
  getTrendyolGoPackageId,
  isTrendyolGoCatalogPending,
  isTrendyolGoRecord,
  type ITrendyolGoBatchFailedItemView,
  type ITrendyolGoBatchItemRowView,
  type ITrendyolGoBatchSummary,
  type ITrendyolGoDirectDispatchSession,
  type ITrendyolGoDirectDispatchStoreProgress,
  type ITrendyolGoDirectStoreLiveStatus,
  type ITrendyolGoInvoiceLimitSummary,
  type ITrendyolGoWorkflowSummaryView,
  parseTrendyolGoWorkflowSummary,
  formatTrendyolGoBranchErrorSummary,
  resolveTrendyolGoConnectionLabel,
  resolveTrendyolGoDirectPreviewStoreId,
  type TrendyolGoWorkflowFilter,
  type ITrendyolGoModalSessionSummary,
  type ITrendyolGoModalStoreRowView,
  type ITrendyolGoOrderCardView,
  type ITrendyolGoOrderLineView,
  type ITrendyolGoClaimCardView,
  type ITrendyolGoStoreProductView,
  type ITrendyolGoRankedBrandOption,
  type ITrendyolGoRankedCategorySuggestion,
  rankTrendyolGoBrandMatches,
  rankTrendyolGoCategorySuggestions,
  type JsonRecord,
  type PackageAction,
  parseTrendyolGoBatchFailedItems,
  parseTrendyolGoBatchItems,
  parseTrendyolGoBatchSummary,
  parseTrendyolGoClaimsResponse,
  parseTrendyolGoStoreProductsResponse,
  parseTrendyolGoMissingCatalogInfo,
  type PriceStockDispatchMode,
  type ProductBatchAction,
  type ReadyCatalogItem,
  resolveTrendyolGoBatchChipTone,
  resolveTrendyolGoDirectStoreLiveStatus,
  shortTrendyolGoBatchId,
  splitTrendyolGoIdentifiers,
  toTrendyolGoTimestamp,
  type TrendyolGoLiveTone,
  unwrapTrendyolGoOrderRecord
} from './trendyol-go-batch.helpers';

const TASK_ID = 'trendyol-go';
const PERMISSION_PREFIX = 'entegrasyon-islemleri.trendyol-go';
const PREVIEW_PAGE_SIZE = 100;
const DIRECT_STORE_DISPATCH_PARALLELISM = 3;

type FeedbackTone = 'success' | 'error' | 'info';

interface FeedbackState {
  tone: FeedbackTone;
  message: string;
}

interface OrderImageLightboxItem {
  imageUrl: string;
  name: string;
  barcode: string;
  brandName: string;
  quantity: string;
  unitPrice: string;
  totalPrice: string;
  orderNumber: string;
}

@Component({
  selector: 'app-trendyol-go-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './trendyol-go-list.component.html',
  styleUrl: './trendyol-go-list.component.scss'
})
export class TrendyolGoListComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly service = inject(EntegrasyonIslemleriService);
  private readonly confirmDialog = inject(AppConfirmDialogService);
  private readonly documentPrintService = inject(DocumentPrintService);
  private previewRequestId = 0;
  private directPreviewRequestId = 0;
  private priceStockPollTimer: number | undefined;
  private workflowPollTimer: number | undefined;
  private catalogPreviewPollTimer: number | undefined;
  private catalogPreviewPollAttempt = 0;
  private workflowPollAttempt = 0;
  private directDispatchCompletionNotified = false;
  private directDispatchSessionSeq = 0;
  private directDispatchAbortFlag = false;
  private componentDestroyed = false;

  protected readonly page: DocsContentPage = DOCS_PAGES[TASK_ID];
  protected readonly statuses = [
    'Created',
    'Picking',
    'Invoiced',
    'Shipped',
    'Cancelled',
    'Delivered',
    'Returned',
    'UnPacked',
    'UnSupplied'
  ] as const;
  protected readonly pageSizes = [20, 50, 100, 200] as const;

  protected readonly connectionStatus = signal<TrendyolGoConnectionStatusDto | null>(null);
  protected readonly stores = signal<TrendyolGoStoreMappingDto[]>([]);
  protected readonly selectedStoreId = signal<number | null>(null);
  protected readonly directTargetScope = signal<DirectTargetScope>('single');
  protected readonly directSyncWebProductStocks = signal<boolean>(true);
  protected readonly selectedDirectStoreIds = signal<ReadonlySet<number>>(new Set());
  protected readonly multiStorePickerOpen = signal(false);
  protected readonly multiStoreSearch = signal('');
  protected readonly activeView = signal<'orders' | 'claims' | 'price-stock' | 'store-products' | 'catalog-sync' | 'workflows' | 'management' | 'advanced'>('orders');
  protected readonly priceStockSubView = signal<'direct' | 'snapshot'>('direct');
  protected readonly directPreview = signal<ITrendyolGoDirectPriceStockPreviewApiDto | null>(null);
  protected readonly directPreviewPage = signal(0);
  protected readonly selectedDirectBarcodes = signal<ReadonlySet<string>>(new Set());
  protected readonly loadingDirectPreview = signal(false);
  protected readonly directDispatchResult = signal<ITrendyolGoDirectPriceStockDispatchResultApiDto | null>(null);
  protected readonly directDispatchAutoCatalogEnabled = signal(false);
  protected readonly directDispatchSession = signal<ITrendyolGoDirectDispatchSession | null>(null);
  protected readonly directDispatchModalOpen = signal(false);
  protected readonly directDispatchModalFilter = signal<DirectDispatchModalFilter>('all');
  protected readonly directDispatchModalSearch = signal('');
  protected readonly expandedModalStoreId = signal<number | null>(null);
  protected readonly batchWorkflows = signal<ITrendyolGoBatchWorkflowApiDto[]>([]);
  protected readonly workflowFilter = signal<TrendyolGoWorkflowFilter>('all');
  protected readonly workflowSearch = signal('');
  protected readonly expandedWorkflowKey = signal<string | null>(null);
  protected readonly branchPosSyncTasks = signal<ITrendyolGoBranchPosSyncTaskApiDto[]>([]);
  protected readonly branchAlertDismissed = signal(false);
  protected readonly workflowBranchPosSyncEnabled = signal<boolean | null>(null);
  protected readonly loadingBatchWorkflows = signal(false);
  protected readonly exportingFailedExcel = signal(false);
  protected readonly batchDetailModalOpen = signal(false);
  protected readonly batchDetailBatchId = signal('');
  protected readonly batchDetailWorkflow = signal<ITrendyolGoBatchWorkflowApiDto | null>(null);
  protected readonly batchDetailLoading = signal(false);
  protected readonly batchDetailError = signal('');
  protected readonly batchDetailFilter = signal<'all' | 'failed' | 'succeeded'>('all');
  protected readonly batchDetailSearch = signal('');
  private readonly lastWorkflowRefreshAtMs = signal(Date.now());
  protected readonly managementOverview = signal<ITrendyolGoAdministrationOverviewApiDto | null>(null);
  protected readonly loadingManagement = signal(false);
  protected readonly priceStockPreview = signal<TrendyolGoPriceStockPreviewDto | null>(null);
  protected readonly selectedBarcodes = signal<ReadonlySet<string>>(new Set());
  protected readonly priceStockBatchIds = signal<readonly string[]>([]);
  protected readonly priceStockBatchResults = signal<Readonly<Record<string, TrendyolGoJsonDto>>>({});
  protected readonly loadingPriceStock = signal(false);
  protected readonly catalogSyncPreview = signal<TrendyolGoCatalogPreviewDto | null>(null);
  protected readonly catalogPreviewPage = signal(0);
  protected readonly selectedCatalogBarcodes = signal<ReadonlySet<string>>(new Set());
  protected readonly selectedCatalogMappingStockCodes = signal<ReadonlySet<string>>(new Set());
  protected readonly quickMappingModalOpen = signal(false);
  protected readonly quickMappingTargets = signal<readonly ITrendyolGoCatalogPreviewItemApiDto[]>([]);
  protected readonly quickMappingActiveTab = signal<'brands' | 'categories' | 'missing-mikro'>('brands');
  protected readonly quickMappingActiveBrandCode = signal<string | null>(null);
  protected readonly quickMappingActiveCategoryKey = signal<string | null>(null);
  protected readonly quickMappingSavedBrands = signal<Readonly<Record<string, { id: number; name: string }>>>({});
  protected readonly quickMappingSavedCategories = signal<
    Readonly<Record<string, { categoryId: number; path: string; scopeLabel: string }>>
  >({});
  protected readonly quickMappingDirty = signal(false);
  protected readonly quickMappingBrandSearch = signal('');
  protected readonly quickMappingBrandResults = signal<readonly { id: number; name: string }[]>([]);
  protected readonly quickMappingBrandSearching = signal(false);
  protected readonly quickMappingSelectedBrand = signal<{ id: number; name: string } | null>(null);
  protected readonly quickMappingCategorySearch = signal('');
  protected readonly quickMappingCategoryMode = signal<'categoryRule' | 'productOverride'>('categoryRule');
  protected readonly quickMappingSelectedCategoryId = signal<number | null>(null);
  protected readonly quickMappingSaving = signal(false);
  protected readonly managementBrandSearchQuery = signal('');
  protected readonly managementBrandSearchResults = signal<readonly { id: number; name: string }[]>([]);
  protected readonly managementBrandSearching = signal(false);

  // Order card inline package actions (unsupplied / alternative / invoice-link)
  protected readonly unsuppliedReasonOptions = [
    { id: 500, label: '500 — Stok tükendi' },
    { id: 501, label: '501 — Hasarlı / kusurlu ürün' },
    { id: 502, label: '502 — SKT / tazelik uygun değil' },
    { id: 504, label: '504 — Müşteri talebi' }
  ] as const;
  protected readonly orderActionModalMode = signal<'unsupplied' | 'alternative' | 'invoice-link' | null>(null);
  protected readonly orderActionCard = signal<ITrendyolGoOrderCardView | null>(null);
  protected readonly orderActionLine = signal<ITrendyolGoOrderLineView | null>(null);
  protected readonly orderActionQuantity = signal(1);
  protected readonly orderActionReasonId = signal(500);
  protected readonly orderActionAlternativeBarcode = signal('');
  protected readonly orderActionInvoiceLink = signal('');
  protected readonly orderActionSubmitting = signal(false);

  // Dedicated visual Claims (İadeler) tab state
  protected readonly claimsStartDate = signal(this.getDaysAgoIso(14));
  protected readonly claimsEndDate = signal(this.getToday());
  protected readonly claimsStatusFilter = signal('');
  protected readonly claimsPage = signal(0);
  protected readonly claimsTotalPages = signal(1);
  protected readonly claimsTotalElements = signal(0);
  protected readonly claimsLoading = signal(false);
  protected readonly claimsList = signal<readonly ITrendyolGoClaimCardView[]>([]);
  protected readonly claimActionModalMode = signal<'reject' | 'objections' | null>(null);
  protected readonly claimActionCard = signal<ITrendyolGoClaimCardView | null>(null);
  protected readonly claimActionItemIds = signal<readonly string[]>([]);
  protected readonly claimActionReasonId = signal(1);
  protected readonly claimActionDescription = signal('');
  protected readonly claimActionSubmitting = signal(false);

  // Dedicated visual Store Products (Mağaza Ürünleri) tab state
  protected readonly storeProductsListType = signal<'ALL_PRODUCT' | 'ON_SALE' | 'OUT_OF_STOCK' | 'NOT_ON_SALE' | 'REJECTED' | 'LOCKED'>('ALL_PRODUCT');
  protected readonly storeProductsBarcode = signal('');
  protected readonly storeProductsStockCode = signal('');
  protected readonly storeProductsPage = signal(0);
  protected readonly storeProductsTotalPages = signal(1);
  protected readonly storeProductsTotalElements = signal(0);
  protected readonly storeProductsLoading = signal(false);
  protected readonly storeProducts = signal<readonly ITrendyolGoStoreProductView[]>([]);
  protected readonly selectedStoreProductBarcodes = signal<ReadonlySet<string>>(new Set());
  protected readonly productEditTarget = signal<ITrendyolGoStoreProductView | null>(null);
  protected readonly productEditTab = signal<'price-stock' | 'info' | 'attributes'>('price-stock');
  protected readonly productEditSellingPrice = signal<number | null>(null);
  protected readonly productEditOriginalPrice = signal<number | null>(null);
  protected readonly productEditStock = signal<number | null>(null);
  protected readonly productEditTitle = signal('');
  protected readonly productEditStockCode = signal('');
  protected readonly productEditVatRate = signal<number>(10);
  protected readonly productEditBrandId = signal<number | null>(null);
  protected readonly productEditCategoryId = signal<number | null>(null);
  protected readonly productEditAttributeId = signal<number | null>(null);
  protected readonly productEditAttributeValue = signal('');
  protected readonly productEditSaving = signal(false);

  protected readonly catalogBatchIds = signal<readonly string[]>([]);
  protected readonly catalogBatchResults = signal<Readonly<Record<string, TrendyolGoJsonDto>>>({});
  protected readonly loadingCatalogSync = signal(false);
  protected readonly orders = signal<JsonRecord[]>([]);
  protected readonly orderResponse = signal<TrendyolGoJsonDto | null>(null);
  protected readonly selectedOrder = signal<JsonRecord | null>(null);
  protected readonly orderDetail = signal<TrendyolGoJsonDto | null>(null);
  protected readonly invoiceLimits = signal<TrendyolGoJsonDto | null>(null);
  protected readonly orderNumberSearch = signal('');
  protected readonly orderCustomerSearch = signal('');
  protected readonly orderOnlyAlternative = signal(false);
  protected readonly ordersScope = signal<'all' | 'selected'>('all');
  protected readonly activeOrderDatePreset = signal<'today' | 'yesterday' | 'last7days' | null>('today');
  protected readonly expandedOrderKeys = signal<ReadonlySet<string>>(new Set());
  protected readonly invoiceOpenOrderKey = signal<string | null>(null);
  protected readonly exportingOrdersExcel = signal(false);
  protected readonly imageLightboxItems = signal<readonly OrderImageLightboxItem[]>([]);
  protected readonly imageLightboxIndex = signal(0);
  protected readonly activeLightboxItem = computed<OrderImageLightboxItem | null>(() => {
    const items = this.imageLightboxItems();
    const index = this.imageLightboxIndex();
    return items[index] ?? null;
  });
  protected readonly catalogResponse = signal<TrendyolGoJsonDto | null>(null);
  protected readonly operationResponse = signal<TrendyolGoJsonDto | null>(null);
  protected readonly feedback = signal<FeedbackState | null>(null);
  protected readonly loadingStatus = signal(false);
  protected readonly loadingStores = signal(false);
  protected readonly loadingOrders = signal(false);
  protected readonly loadingDetail = signal(false);
  protected readonly busyAction = signal<string | null>(null);

  protected readonly canList = computed(
    () => this.authService.hasTaskAccess(TASK_ID) || this.hasPermission('list')
  );
  protected readonly canDetail = computed(() => this.canList() || this.hasPermission('detail'));
  protected readonly canUpdate = computed(() => this.hasPermission('update'));
  protected readonly connectionLabel = computed(() =>
    resolveTrendyolGoConnectionLabel(this.connectionStatus())
  );
  protected readonly selectedStore = computed(() => {
    const storeId = this.selectedStoreId();
    return this.stores().find((store) => store.storeId === storeId) ?? null;
  });
  protected readonly activeWorkflowCount = computed(() =>
    this.batchWorkflows().filter((item) =>
      item.status === 'Pending' || item.status === 'Processing'
    ).length
  );
  protected readonly activeBranchPosSyncCount = computed(() =>
    this.branchPosSyncTasks().filter((item) => item.status === 'Pending' || item.status === 'Processing').length
  );
  protected readonly activeTrackingCount = computed(() =>
    this.activeWorkflowCount() + this.activeBranchPosSyncCount()
  );
  protected readonly branchPosRetryTasks = computed(() =>
    this.branchPosSyncTasks().filter((item) =>
      (item.status === 'Pending' || item.status === 'Processing') && !!item.lastError
    )
  );
  protected readonly branchPosFailedTasks = computed(() =>
    this.branchPosSyncTasks().filter((item) => item.status === 'Failed')
  );
  protected readonly batchIssueWorkflowCount = computed(() =>
    this.batchWorkflows().filter((item) =>
      item.status === 'Failed' || item.status === 'PartiallySucceeded'
    ).length
  );
  protected readonly branchPosIssueCount = computed(() =>
    this.branchPosRetryTasks().length + this.branchPosFailedTasks().length
  );
  protected readonly issueWorkflowCount = computed(() =>
    this.batchIssueWorkflowCount() + this.branchPosIssueCount()
  );
  protected readonly completedWorkflowCount = computed(() =>
    this.batchWorkflows().filter((item) => item.status === 'Succeeded').length
  );
  protected readonly visibleWorkflowPosTasks = computed<ITrendyolGoBranchPosSyncTaskApiDto[]>(() => {
    const filter = this.workflowFilter();
    const query = this.workflowSearch().trim().toLocaleLowerCase('tr-TR');
    const tasks = this.branchPosSyncTasks().filter((item) => {
      if (filter === 'active') {
        return item.status === 'Pending' || item.status === 'Processing';
      }
      if (filter === 'issues') {
        return item.status === 'Failed' || ((item.status === 'Pending' || item.status === 'Processing') && !!item.lastError);
      }
      if (filter === 'all') {
        return item.status !== 'Succeeded';
      }
      return false;
    });

    if (!query) {
      return tasks;
    }

    return tasks.filter((item) =>
      `${item.warehouseNo} ${item.storeName} ${item.storeId} ${item.lastError || ''}`
        .toLocaleLowerCase('tr-TR')
        .includes(query)
    );
  });
  protected readonly hasOnlyRetryingWorkflowPosTasks = computed(() => {
    const list = this.visibleWorkflowPosTasks();
    return list.length > 0 && list.every((item) => item.status !== 'Failed');
  });
  protected readonly filteredBatchWorkflows = computed(() =>
    filterTrendyolGoWorkflows(
      this.batchWorkflows(),
      this.workflowFilter(),
      this.workflowSearch(),
      (warehouseNo, storeId) => this.getStoreLabelForWarehouse(warehouseNo, storeId)
    )
  );
  protected readonly workflowByBatchId = computed(() => {
    const map = new Map<string, ITrendyolGoBatchWorkflowApiDto>();
    for (const item of this.batchWorkflows()) {
      if (item.batchRequestId) {
        map.set(item.batchRequestId, item);
      }
    }
    return map;
  });
  protected readonly directDispatchSummary = computed(() => {
    const res = this.directDispatchResult();
    if (!res) {
      return null;
    }

    return buildTrendyolGoDirectDispatchSummary(
      res,
      this.workflowByBatchId(),
      (id) => this.getManualBatchSummary(id)
    );
  });
  protected readonly directDispatchModalRows = computed<ITrendyolGoModalStoreRowView[]>(() => {
    const session = this.directDispatchSession();
    if (!session) {
      return [];
    }

    return buildTrendyolGoModalStoreRows(
      session,
      this.batchWorkflows(),
      this.branchPosSyncTasks(),
      this.workflowBranchPosSyncEnabled() ??
        this.managementOverview()?.runtimeSettings?.branchPosPriceSyncEnabled ??
        null,
      this.lastWorkflowRefreshAtMs()
    );
  });
  protected readonly directDispatchModalSummary = computed<ITrendyolGoModalSessionSummary | null>(() => {
    const session = this.directDispatchSession();
    if (!session) {
      return null;
    }

    return buildTrendyolGoModalSessionSummary(session, this.directDispatchModalRows());
  });
  protected readonly batchDetailResult = computed<TrendyolGoJsonDto | null>(() => {
    const id = this.batchDetailBatchId();
    return id ? (this.priceStockBatchResults()[id] ?? null) : null;
  });
  protected readonly batchDetailSummary = computed(() => {
    const res = this.batchDetailResult();
    return res ? this.getBatchSummary(res) : null;
  });
  protected readonly batchDetailAllItems = computed<ITrendyolGoBatchItemRowView[]>(() =>
    parseTrendyolGoBatchItems(this.batchDetailResult())
  );
  protected readonly batchDetailFailedCount = computed(() =>
    this.batchDetailAllItems().filter((item) => item.isFailed).length
  );
  protected readonly batchDetailSucceededCount = computed(() =>
    this.batchDetailAllItems().filter((item) => !item.isFailed).length
  );
  protected readonly filteredBatchDetailItems = computed<ITrendyolGoBatchItemRowView[]>(() => {
    const items = this.batchDetailAllItems();
    const filter = this.batchDetailFilter();
    const search = this.batchDetailSearch().trim().toLocaleLowerCase('tr-TR');

    return items.filter((item) => {
      if (filter === 'failed' && !item.isFailed) return false;
      if (filter === 'succeeded' && item.isFailed) return false;
      if (!search) return true;
      const haystack = `${item.barcode} ${item.stockCode} ${item.productName} ${item.statusLabel} ${item.reasons.join(' ')}`
        .toLocaleLowerCase('tr-TR');
      return haystack.includes(search);
    });
  });
  protected readonly filteredDirectDispatchModalRows = computed<ITrendyolGoModalStoreRowView[]>(() => {
    const rows = this.directDispatchModalRows();
    const filter = this.directDispatchModalFilter();
    const search = this.directDispatchModalSearch().trim().toLocaleLowerCase('tr-TR');

    return rows.filter((row) => {
      if (filter !== 'all' && row.overallCategory !== filter) {
        return false;
      }
      if (!search) {
        return true;
      }
      return (
        row.storeName.toLocaleLowerCase('tr-TR').includes(search) ||
        String(row.warehouseNo).includes(search) ||
        String(row.storeId).includes(search) ||
        row.trendyol.label.toLocaleLowerCase('tr-TR').includes(search) ||
        row.branchPos.label.toLocaleLowerCase('tr-TR').includes(search)
      );
    });
  });
  protected readonly directStoreLiveStatusByStoreId = computed(() => {
    const result = this.directDispatchResult();
    const statuses = new Map<number, ITrendyolGoDirectStoreLiveStatus>();
    if (!result) {
      return statuses;
    }

    const workflows = this.workflowByBatchId();
    for (const storeResult of result.storeResults) {
      statuses.set(
        storeResult.storeId,
        resolveTrendyolGoDirectStoreLiveStatus(
          storeResult,
          workflows,
          (id) => this.getManualBatchSummary(id)
        )
      );
    }
    return statuses;
  });
  protected readonly batchChipToneById = computed(() => {
    const result = this.directDispatchResult();
    const tones = new Map<string, TrendyolGoLiveTone>();
    if (!result) {
      return tones;
    }

    const workflows = this.workflowByBatchId();
    for (const batchId of result.storeResults.flatMap((storeResult) => [
      ...(storeResult.batchRequestIds || []),
      ...(storeResult.catalogBatchRequestIds || [])
    ])) {
      tones.set(
        batchId,
        resolveTrendyolGoBatchChipTone(batchId, workflows, this.getManualBatchSummary(batchId))
      );
    }
    return tones;
  });
  protected readonly directItems = computed<ITrendyolGoDirectPriceStockItemApiDto[]>(
    () => this.directPreview()?.items ?? []
  );
  protected readonly directPreviewPageCount = computed(() =>
    Math.max(1, Math.ceil(this.directItems().length / PREVIEW_PAGE_SIZE))
  );
  protected readonly visibleDirectItems = computed(() => {
    const start = this.directPreviewPage() * PREVIEW_PAGE_SIZE;
    return this.directItems().slice(start, start + PREVIEW_PAGE_SIZE);
  });
  protected readonly directChangedCount = computed(
    () => this.directItems().filter((item) => item.priceChangedFlag).length
  );
  protected readonly directSaleBlockedCount = computed(
    () => this.directItems().filter((item) => (item.salesBlocked ?? 0) !== 0).length
  );
  protected readonly directZeroStockCount = computed(
    () => this.directItems().filter((item) => item.quantity <= 0).length
  );
  protected readonly selectedDirectCount = computed(
    () => this.selectedDirectBarcodes().size
  );
  protected readonly selectedDirectStores = computed(() => {
    const selectedIds = this.selectedDirectStoreIds();
    return this.stores().filter((store) => selectedIds.has(store.storeId));
  });
  protected readonly filteredDirectStores = computed(() => {
    const term = this.multiStoreSearch().trim().toLocaleLowerCase('tr-TR');
    const allStores = this.stores();
    if (!term) {
      return allStores;
    }
    return allStores.filter((store) =>
      `${store.storeName} ${store.warehouseNo} ${store.storeId}`
        .toLocaleLowerCase('tr-TR')
        .includes(term)
    );
  });
  protected readonly selectedDirectStoresPreview = computed(() => {
    const selected = this.selectedDirectStores();
    if (selected.length === 0) {
      return '';
    }
    if (selected.length === this.stores().length && selected.length > 1) {
      return 'Tüm şubeler seçili';
    }
    const maxNames = 4;
    const names = selected.slice(0, maxNames).map((store) => store.storeName).join(', ');
    const overflow = selected.length - maxNames;
    return overflow > 0 ? `${names} +${overflow} şube` : names;
  });
  protected readonly directPreviewTargetStoreId = computed(() =>
    resolveTrendyolGoDirectPreviewStoreId(
      this.directTargetScope(),
      this.selectedStoreId(),
      this.selectedDirectStoreIds(),
      this.stores()
    )
  );
  protected readonly isSampleDirectPreview = computed(
    () => this.directTargetScope() !== 'single'
  );
  protected readonly directDispatchButtonLabel = computed(() =>
    buildTrendyolGoDirectDispatchButtonLabel({
      scope: this.directTargetScope(),
      totalStoreCount: this.stores().length,
      selectedMultiStoreCount: this.selectedDirectStoreIds().size,
      selectedBarcodeCount: this.selectedDirectBarcodes().size,
      previewCount: this.directPreview()?.totalCount ?? null
    })
  );
  protected readonly canDispatchDirect = computed(() =>
    canDispatchTrendyolGoDirectPriceStock({
      canUpdate: this.canUpdate(),
      scope: this.directTargetScope(),
      hasPreview: this.directPreview() !== null,
      previewCount: this.directPreview()?.totalCount ?? 0,
      selectedStoreId: this.selectedStore()?.storeId ?? null,
      selectedMultiStoreCount: this.selectedDirectStoreIds().size,
      totalStoreCount: this.stores().length,
      syncWebProductStocks: this.directSyncWebProductStocks()
    })
  );
  protected readonly readyItems = computed(() =>
    this.priceStockPreview()?.items.filter((item) => item.status === 'Ready' && !!item.barcode) ?? []
  );
  protected readonly selectedReadyCount = computed(() =>
    this.readyItems().filter((item) => this.selectedBarcodes().has(item.barcode)).length
  );
  protected readonly canDispatchPriceStock = computed(() => {
    const preview = this.priceStockPreview();
    return !!preview && preview.snapshotStatus === 'Ready' && !!preview.previewHash;
  });
  protected readonly priceStockDispatchCount = computed(() => {
    const preview = this.priceStockPreview();
    if (!preview) return 0;

    switch (this.priceStockForm.controls.dispatchMode.value) {
      case 'selected': return this.selectedReadyCount();
      case 'changed': return preview.readyCount;
      case 'all-existing': return preview.readyCount + preview.unchangedCount;
    }
  });
  protected readonly canSubmitPriceStock = computed(
    () => this.canDispatchPriceStock() && this.priceStockDispatchCount() > 0
  );
  protected readonly catalogReadyItems = computed<ReadyCatalogItem[]>(() =>
    (this.catalogSyncPreview()?.items ?? []).filter(
      (item): item is ReadyCatalogItem => item.status === 'Ready' && !!item.barcode
    )
  );
  protected readonly catalogMappingRequiredItems = computed<ITrendyolGoCatalogPreviewItemApiDto[]>(() =>
    (this.catalogSyncPreview()?.items ?? []).filter(
      (item) => item.status === 'MappingRequired' && !!item.stockCode
    )
  );
  protected readonly selectedCatalogMappingCount = computed(() =>
    this.catalogMappingRequiredItems().filter(
      (item) => !!item.stockCode && this.selectedCatalogMappingStockCodes().has(item.stockCode)
    ).length
  );
  protected readonly quickMappingBrandGroups = computed(() => {
    const targets = this.quickMappingTargets();
    const isSingle = targets.length === 1;
    const savedMap = this.quickMappingSavedBrands();
    const groups = new Map<
      string,
      {
        code: string;
        name: string;
        productCount: number;
        sampleProducts: string[];
        alreadyMappedBrandId: number | null;
        alreadyMappedBrandName: string | null;
      }
    >();

    const existingBrandNames = new Map<string, string>();
    for (const mapping of this.managementOverview()?.brandMappings ?? []) {
      if (mapping.mikroBrandCode && mapping.trendyolBrandName) {
        existingBrandNames.set(mapping.mikroBrandCode.trim().toLocaleUpperCase('tr-TR'), mapping.trendyolBrandName);
      }
    }

    for (const item of targets) {
      const code = item.mikroBrandCode?.trim();
      if (!code) continue;
      if (!isSingle && item.trendyolBrandId) continue;
      const existing = groups.get(code);
      if (existing) {
        existing.productCount++;
        if (existing.sampleProducts.length < 3 && item.productName) {
          existing.sampleProducts.push(item.productName);
        }
      } else {
        groups.set(code, {
          code,
          name: item.mikroBrandName?.trim() || '',
          productCount: 1,
          sampleProducts: item.productName ? [item.productName] : [],
          alreadyMappedBrandId: item.trendyolBrandId ?? null,
          alreadyMappedBrandName: existingBrandNames.get(code.toLocaleUpperCase('tr-TR')) ?? null
        });
      }
    }

    return Array.from(groups.values())
      .map((group) => ({
        ...group,
        saved: savedMap[group.code] ?? null
      }))
      .sort((a, b) => b.productCount - a.productCount || (a.name || a.code).localeCompare(b.name || b.code, 'tr-TR'));
  });

  protected readonly quickMappingCategoryGroups = computed(() => {
    const targets = this.quickMappingTargets();
    const isSingle = targets.length === 1;
    const savedMap = this.quickMappingSavedCategories();
    const groups = new Map<
      string,
      {
        key: string;
        mikroCategoryCode: string | null;
        mikroMainGroupCode: string | null;
        name: string;
        productCount: number;
        stockCodes: string[];
        sampleProducts: string[];
        alreadyMappedCategoryId: number | null;
      }
    >();

    for (const item of targets) {
      if (!isSingle && item.trendyolCategoryId) continue;
      const categoryCode = item.mikroCategoryCode?.trim() || null;
      const stockCode = item.stockCode?.trim() || '';
      if (!categoryCode && !stockCode) continue;
      const key = categoryCode ? `cat:${categoryCode}` : `prod:${stockCode}`;
      const existing = groups.get(key);
      if (existing) {
        existing.productCount++;
        if (stockCode && !existing.stockCodes.includes(stockCode)) {
          existing.stockCodes.push(stockCode);
        }
        if (existing.sampleProducts.length < 3 && item.productName) {
          existing.sampleProducts.push(item.productName);
        }
      } else {
        groups.set(key, {
          key,
          mikroCategoryCode: categoryCode,
          mikroMainGroupCode: item.mikroMainGroupCode?.trim() || null,
          name: categoryCode ? item.mikroCategoryName?.trim() || '' : item.productName || stockCode,
          productCount: 1,
          stockCodes: stockCode ? [stockCode] : [],
          sampleProducts: item.productName ? [item.productName] : [],
          alreadyMappedCategoryId: item.trendyolCategoryId ?? null
        });
      }
    }

    return Array.from(groups.values())
      .map((group) => ({
        ...group,
        saved: savedMap[group.key] ?? null
      }))
      .sort((a, b) => b.productCount - a.productCount || (a.name || a.key).localeCompare(b.name || b.key, 'tr-TR'));
  });

  protected readonly quickMappingEmptyBrandTargets = computed(() => {
    const seen = new Set<string>();
    const result: { stockCode: string; productName: string; barcode: string }[] = [];
    for (const item of this.quickMappingTargets()) {
      if (item.mikroBrandCode?.trim() || item.trendyolBrandId) continue;
      const stockCode = item.stockCode?.trim() || '';
      if (!stockCode || seen.has(stockCode)) continue;
      seen.add(stockCode);
      result.push({
        stockCode,
        productName: item.productName || '-',
        barcode: item.barcode || '-'
      });
    }
    return result;
  });

  protected readonly quickMappingPendingBrandCount = computed(
    () => this.quickMappingBrandGroups().filter((group) => !group.saved && !group.alreadyMappedBrandId).length
  );
  protected readonly quickMappingPendingCategoryCount = computed(
    () => this.quickMappingCategoryGroups().filter((group) => !group.saved && !group.alreadyMappedCategoryId).length
  );
  protected readonly quickMappingActiveBrandGroup = computed(() => {
    const groups = this.quickMappingBrandGroups();
    if (!groups.length) return null;
    const activeCode = this.quickMappingActiveBrandCode();
    return groups.find((group) => group.code === activeCode)
      ?? groups.find((group) => !group.saved)
      ?? groups[0];
  });
  protected readonly quickMappingActiveCategoryGroup = computed(() => {
    const groups = this.quickMappingCategoryGroups();
    if (!groups.length) return null;
    const activeKey = this.quickMappingActiveCategoryKey();
    return groups.find((group) => group.key === activeKey)
      ?? groups.find((group) => !group.saved)
      ?? groups[0];
  });
  protected readonly quickMappingSavedCounts = computed(() => ({
    brands: Object.keys(this.quickMappingSavedBrands()).length,
    categories: Object.keys(this.quickMappingSavedCategories()).length
  }));
  protected readonly quickMappingRankedBrandResults = computed<readonly ITrendyolGoRankedBrandOption[]>(() => {
    const results = this.quickMappingBrandResults();
    if (!results.length) return [];
    const active = this.quickMappingActiveBrandGroup();
    const targetName = active ? active.name || active.code : this.quickMappingBrandSearch();
    return rankTrendyolGoBrandMatches(targetName, results);
  });
  protected readonly quickMappingCategorySuggestions = computed<readonly ITrendyolGoRankedCategorySuggestion[]>(() => {
    const active = this.quickMappingActiveCategoryGroup();
    if (!active) return [];
    return rankTrendyolGoCategorySuggestions(
      active.name || '',
      active.sampleProducts,
      this.managementLeafCategories(),
      6
    );
  });
  protected readonly quickMappingFilteredLeafCategories = computed(() => {
    const leafCategories = this.managementLeafCategories();
    const query = this.quickMappingCategorySearch().trim().toLocaleLowerCase('tr-TR');
    if (!query) {
      return leafCategories.slice(0, 80);
    }
    const tokens = query.split(/\s+/).filter(Boolean);
    return leafCategories
      .filter((category) => {
        const haystack = `${category.categoryId} ${category.name} ${category.path}`.toLocaleLowerCase('tr-TR');
        return tokens.every((token) => haystack.includes(token));
      })
      .slice(0, 80);
  });
  protected readonly quickMappingSelectedCategory = computed(() => {
    const id = this.quickMappingSelectedCategoryId();
    if (!id) return null;
    return this.managementLeafCategories().find((item) => item.categoryId === id) ?? null;
  });
  protected readonly selectedStoreProductBarcodeList = computed(() =>
    Array.from(this.selectedStoreProductBarcodes())
  );
  protected readonly allStoreProductsSelected = computed(() => {
    const all = this.storeProducts();
    const sel = this.selectedStoreProductBarcodes();
    return all.length > 0 && all.every((item) => sel.has(item.barcode));
  });
  protected readonly catalogPreviewPageCount = computed(() =>
    Math.max(1, Math.ceil((this.catalogSyncPreview()?.items?.length ?? 0) / PREVIEW_PAGE_SIZE))
  );
  protected readonly visibleCatalogItems = computed(() => {
    const items = this.catalogSyncPreview()?.items ?? [];
    const start = this.catalogPreviewPage() * PREVIEW_PAGE_SIZE;
    return items.slice(start, start + PREVIEW_PAGE_SIZE);
  });
  protected readonly selectedCatalogReadyCount = computed(() =>
    this.catalogReadyItems().filter((item) => this.selectedCatalogBarcodes().has(item.barcode)).length
  );
  protected readonly canDispatchCatalog = computed(() => {
    const preview = this.catalogSyncPreview();
    return !!preview && !!preview.previewHash && preview.readyCount > 0;
  });
  protected readonly selectedOrderLines = computed<ITrendyolGoOrderLineView[]>(() => {
    const detail = this.orderDetail();
    const order = this.selectedOrder();
    const source = this.isRecord(detail) ? detail : order;
    if (!source) {
      return [];
    }
    return this.extractOrderLinesFromRecord(source);
  });
  protected readonly orderCardViews = computed<ITrendyolGoOrderCardView[]>(() =>
    this.orders().map((order, index) => buildTrendyolGoOrderCardView(order, index))
  );
  protected readonly filteredOrderCardViews = computed<ITrendyolGoOrderCardView[]>(() => {
    const cards = this.orderCardViews();
    const orderNoQuery = this.orderNumberSearch().trim().toLocaleLowerCase('tr-TR');
    const customerQuery = this.orderCustomerSearch().trim().toLocaleLowerCase('tr-TR');
    const onlyAlternative = this.orderOnlyAlternative();

    return cards.filter((card) => {
      if (onlyAlternative && !card.hasAlternativeItems) {
        return false;
      }
      if (orderNoQuery) {
        const matchesOrder =
          card.orderNumber.toLocaleLowerCase('tr-TR').includes(orderNoQuery) ||
          card.packageId.toLocaleLowerCase('tr-TR').includes(orderNoQuery) ||
          card.orderId.toLocaleLowerCase('tr-TR').includes(orderNoQuery);
        if (!matchesOrder) return false;
      }
      if (customerQuery) {
        const storeMeta = this.getOrderStoreMeta(card.storeId);
        const matchesCustomerOrLine =
          card.customerName.toLocaleLowerCase('tr-TR').includes(customerQuery) ||
          (storeMeta?.storeName ?? '').toLocaleLowerCase('tr-TR').includes(customerQuery) ||
          (storeMeta ? String(storeMeta.warehouseNo) : '').includes(customerQuery) ||
          (card.storeId !== null ? String(card.storeId) : '').includes(customerQuery) ||
          card.lines.some(
            (line) =>
              line.name.toLocaleLowerCase('tr-TR').includes(customerQuery) ||
              line.barcode.toLocaleLowerCase('tr-TR').includes(customerQuery) ||
              line.brandName.toLocaleLowerCase('tr-TR').includes(customerQuery) ||
              line.stockCode.toLocaleLowerCase('tr-TR').includes(customerQuery)
          );
        if (!matchesCustomerOrLine) return false;
      }
      return true;
    });
  });
  protected readonly filteredOrdersTotalAmount = computed(() =>
    this.filteredOrderCardViews().reduce((sum, card) => sum + (card.totalPriceNumber ?? 0), 0)
  );
  protected readonly filteredOrdersTotalLines = computed(() =>
    this.filteredOrderCardViews().reduce((sum, card) => sum + card.lines.length, 0)
  );
  protected readonly filteredOrdersStoreCount = computed(() => {
    const ids = new Set<number>();
    for (const card of this.filteredOrderCardViews()) {
      if (card.storeId !== null) ids.add(card.storeId);
    }
    return ids.size;
  });
  protected readonly allOrdersExpanded = computed(() => {
    const visible = this.filteredOrderCardViews();
    if (!visible.length) return false;
    const expanded = this.expandedOrderKeys();
    return visible.every((card) => expanded.has(card.key));
  });
  protected readonly invoiceLimitSummary = computed<ITrendyolGoInvoiceLimitSummary | null>(() => {
    const limits = this.invoiceLimits();
    if (!limits || !this.isRecord(limits)) {
      return null;
    }
    return {
      minAmount: this.getNumericValue(limits, 'minAmount', 'minimumAmount', 'minInvoiceAmount', 'lowerLimit'),
      maxAmount: this.getNumericValue(limits, 'maxAmount', 'maximumAmount', 'maxInvoiceAmount', 'upperLimit'),
      suggestedAmount: this.getNumericValue(limits, 'invoiceAmount', 'suggestedAmount', 'totalPrice', 'maxAmount')
    };
  });
  protected readonly selectedOrderJson = computed(() =>
    this.selectedOrder() ? JSON.stringify(this.selectedOrder(), null, 2) : ''
  );
  protected readonly detailJson = computed(() =>
    this.orderDetail() ? JSON.stringify(this.orderDetail(), null, 2) : ''
  );
  protected readonly invoiceLimitsJson = computed(() =>
    this.invoiceLimits() ? JSON.stringify(this.invoiceLimits(), null, 2) : ''
  );
  protected readonly catalogResponseJson = computed(() =>
    this.catalogResponse() ? JSON.stringify(this.catalogResponse(), null, 2) : ''
  );
  protected readonly operationResponseJson = computed(() =>
    this.operationResponse() ? JSON.stringify(this.operationResponse(), null, 2) : ''
  );
  protected readonly managementLeafCategories = computed(() =>
    (this.managementOverview()?.categories ?? []).filter((item) => item.isActive && item.isLeaf)
  );
  protected readonly branchPosAttentionTasks = computed(() =>
    this.branchPosSyncTasks()
      .filter((item) => item.status !== 'Succeeded' && !!item.lastError)
  );
  protected readonly branchPosPendingTasks = computed(() =>
    this.branchPosSyncTasks()
      .filter((item) => item.status !== 'Succeeded' && !item.lastError)
  );

  protected readonly filterForm = new FormGroup({
    storeId: new FormControl<number | null>(null, Validators.required),
    startDate: new FormControl(this.getToday(), { nonNullable: true }),
    endDate: new FormControl(this.getToday(), { nonNullable: true }),
    status: new FormControl('', { nonNullable: true }),
    page: new FormControl(0, { nonNullable: true, validators: [Validators.min(0)] }),
    size: new FormControl(50, { nonNullable: true, validators: [Validators.min(1), Validators.max(200)] }),
    sortDirection: new FormControl<'ASC' | 'DESC'>('DESC', { nonNullable: true })
  });
  protected readonly priceStockForm = new FormGroup({
    view: new FormControl<'actionable' | 'issues' | 'all'>('actionable', { nonNullable: true }),
    dispatchMode: new FormControl<PriceStockDispatchMode>('selected', { nonNullable: true })
  });
  protected readonly directPriceStockForm = new FormGroup({
    targetScope: new FormControl<DirectTargetScope>('single', { nonNullable: true }),
    mode: new FormControl<'changed' | 'all'>('changed', { nonNullable: true }),
    sinceDate: new FormControl(this.getToday(), { nonNullable: true }),
    search: new FormControl('', { nonNullable: true }),
    autoCreateMissingCatalog: new FormControl<boolean>(true, { nonNullable: true }),
    syncWebProductStocks: new FormControl<boolean>(true, { nonNullable: true })
  });
  protected readonly catalogSyncForm = new FormGroup({
    view: new FormControl<'actionable' | 'issues' | 'all' | 'existing'>('actionable', { nonNullable: true }),
    search: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(100)]
    })
  });
  protected readonly detailForm = new FormGroup({
    orderNumber: new FormControl('', { nonNullable: true, validators: Validators.required })
  });
  protected readonly invoiceForm = new FormGroup({
    invoiceAmount: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
    bagCount: new FormControl(1, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(10)] }),
    receiptLink: new FormControl('', { nonNullable: true }),
    invoiceTaxAmount: new FormControl<number | null>(null, Validators.min(0))
  });
  protected readonly catalogForm = new FormGroup({
    resource: new FormControl<'products' | 'brands'>('products', { nonNullable: true }),
    storeId: new FormControl<number | null>(null),
    barcode: new FormControl('', { nonNullable: true }),
    stockCode: new FormControl('', { nonNullable: true }),
    brandName: new FormControl('', { nonNullable: true }),
    page: new FormControl(0, { nonNullable: true }),
    size: new FormControl(50, { nonNullable: true })
  });
  protected readonly productBatchForm = new FormGroup({
    action: new FormControl<ProductBatchAction>('price-and-inventory', { nonNullable: true }),
    body: new FormControl('{\n  "items": []\n}', { nonNullable: true }),
    batchRequestId: new FormControl('', { nonNullable: true })
  });
  protected readonly packageForm = new FormGroup({
    action: new FormControl<PackageAction>('read', { nonNullable: true }),
    packageIds: new FormControl('', { nonNullable: true }),
    body: new FormControl('{}', { nonNullable: true })
  });
  protected readonly claimForm = new FormGroup({
    action: new FormControl<ClaimAction>('read', { nonNullable: true }),
    claimId: new FormControl('', { nonNullable: true }),
    claimItemStatus: new FormControl('', { nonNullable: true }),
    body: new FormControl('{}', { nonNullable: true })
  });
  protected readonly managementSettingsForm = new FormGroup({
    priceListNo: new FormControl(3, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(1000)] }),
    paymentPlanNo: new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(100000)] }),
    stockReserveQuantity: new FormControl(2, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(100000)] }),
    branchPosPriceSyncEnabled: new FormControl(true, { nonNullable: true }),
    useStockSummaryTable: new FormControl(true, { nonNullable: true })
  });
  protected readonly managementStoreForm = new FormGroup({
    storeId: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
    warehouseNo: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
    storeName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(300)] }),
    stockReserveQuantity: new FormControl<number | null>(null, [Validators.min(0), Validators.max(100000)]),
    isActive: new FormControl(true, { nonNullable: true })
  });
  protected readonly managementCategorySearch = new FormControl('', { nonNullable: true, validators: [Validators.maxLength(100)] });
  protected readonly managementCategoryMappingForm = new FormGroup({
    id: new FormControl<string | null>(null),
    mikroCategoryCode: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    mikroMainGroupCode: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(100)] }),
    categoryId: new FormControl<number | null>(null, [Validators.required, Validators.min(1)])
  });
  protected readonly managementProductOverrideForm = new FormGroup({
    id: new FormControl<string | null>(null),
    stockCode: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    categoryId: new FormControl<number | null>(null, [Validators.required, Validators.min(1)])
  });
  protected readonly managementBrandMappingForm = new FormGroup({
    id: new FormControl<string | null>(null),
    mikroBrandCode: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    trendyolBrandId: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
    trendyolBrandName: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(300)] })
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.componentDestroyed = true;
      this.directDispatchAbortFlag = true;
      this.clearPriceStockPolling();
      if (this.workflowPollTimer !== undefined) {
        window.clearTimeout(this.workflowPollTimer);
      }
      if (this.catalogPreviewPollTimer !== undefined) {
        window.clearTimeout(this.catalogPreviewPollTimer);
      }
    });
    if (this.canList()) {
      this.loadConnectionStatus();
      this.loadStores();
      this.loadOrders(false);
    }
    if (this.canDetail()) {
      this.loadBatchWorkflows();
    }

    this.catalogForm.controls.storeId.setValue(this.filterForm.controls.storeId.value);
    this.filterForm.controls.storeId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((storeId: number | null) => {
        this.selectedStoreId.set(storeId);
        this.catalogForm.controls.storeId.setValue(storeId, { emitEvent: false });
        this.invalidatePriceStockPreview();
        this.invalidateCatalogSyncPreview();
        this.invalidateDirectPreview();
        this.storeProducts.set([]);
        this.storeProductsPage.set(0);
        this.storeProductsTotalPages.set(1);
        this.storeProductsTotalElements.set(0);
        this.selectedStoreProductBarcodes.set(new Set());
        this.productEditTarget.set(null);
        if (this.activeView() === 'store-products' && storeId) {
          this.loadStoreProducts(0);
        }
      });
    this.priceStockForm.controls.view.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.invalidatePriceStockPreview());
    this.catalogSyncForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.invalidateCatalogSyncPreview());
    this.directPriceStockForm.controls.targetScope.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((scope: DirectTargetScope) => {
        this.directTargetScope.set(scope);
        this.selectedDirectBarcodes.set(new Set());
        if (scope === 'multiple') {
          const currentPreviewStoreId = this.directPreview()?.storeId ?? null;
          if (currentPreviewStoreId !== null && !this.selectedDirectStoreIds().has(currentPreviewStoreId)) {
            this.invalidateDirectPreview();
          }
        }
      });
    this.directPriceStockForm.controls.syncWebProductStocks.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((enabled: boolean) => this.directSyncWebProductStocks.set(enabled));
    for (const control of [
      this.directPriceStockForm.controls.mode,
      this.directPriceStockForm.controls.sinceDate,
      this.directPriceStockForm.controls.search
    ]) {
      control.valueChanges
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.invalidateDirectPreview());
    }
  }

  protected loadConnectionStatus(): void {
    this.loadingStatus.set(true);
    this.service
      .getTrendyolGoStatus()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingStatus.set(false))
      )
      .subscribe({
        next: (status: TrendyolGoConnectionStatusDto) => this.connectionStatus.set(status),
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Baglanti durumu alinamadi.'))
      });
  }

  protected loadStores(): void {
    this.loadingStores.set(true);
    this.service
      .getTrendyolGoStores()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingStores.set(false))
      )
      .subscribe({
        next: (stores: TrendyolGoStoreMappingDto[]) => {
          const items = stores ?? [];
          this.stores.set(items);
          const validStoreIds = new Set(items.map((store) => store.storeId));
          this.selectedDirectStoreIds.update((current) =>
            new Set([...current].filter((storeId) => validStoreIds.has(storeId)))
          );
          const currentStoreId = this.filterForm.controls.storeId.value;

          if (!items.some((store: TrendyolGoStoreMappingDto) => store.storeId === currentStoreId)) {
            this.filterForm.controls.storeId.setValue(items[0]?.storeId ?? null);
          }
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Magaza eslemeleri alinamadi.'))
      });
  }

  protected openManagement(): void {
    this.activeView.set('management');
    if (!this.managementOverview()) {
      this.loadManagement();
    }
  }

  protected loadManagement(): void {
    if (!this.canDetail() || this.loadingManagement()) return;

    this.loadingManagement.set(true);
    this.service
      .getTrendyolGoManagement(this.managementCategorySearch.value)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingManagement.set(false))
      )
      .subscribe({
        next: (overview: ITrendyolGoAdministrationOverviewApiDto) => {
          this.managementOverview.set(overview);
          this.branchPosSyncTasks.set(overview.branchPosSyncTasks ?? []);
          this.managementSettingsForm.patchValue({
            priceListNo: overview.runtimeSettings.priceListNo,
            paymentPlanNo: overview.runtimeSettings.paymentPlanNo,
            stockReserveQuantity: overview.runtimeSettings.stockReserveQuantity,
            branchPosPriceSyncEnabled: overview.runtimeSettings.branchPosPriceSyncEnabled,
            useStockSummaryTable: overview.runtimeSettings.useStockSummaryTable ?? true
          }, { emitEvent: false });
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Trendyol Go yonetim bilgileri alinamadi.'))
      });
  }

  protected saveManagementSettings(): void {
    if (!this.canUpdate() || this.managementSettingsForm.invalid || this.busyAction()) {
      this.managementSettingsForm.markAllAsTouched();
      return;
    }

    this.busyAction.set('management-settings');
    this.service.updateTrendyolGoManagementSettings(this.managementSettingsForm.getRawValue())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyAction.set(null))
      )
      .subscribe({
        next: () => {
          this.setFeedback('success', 'Genel Trendyol Go gonderim ayarlari kaydedildi.');
          this.loadManagement();
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Genel ayarlar kaydedilemedi.'))
      });
  }

  protected editManagementStore(store: ITrendyolGoStoreSettingApiDto): void {
    this.managementStoreForm.reset({
      storeId: store.storeId,
      warehouseNo: store.warehouseNo,
      storeName: store.storeName,
      stockReserveQuantity: store.stockReserveQuantity ?? null,
      isActive: store.isActive
    });
  }

  protected resetManagementStoreForm(): void {
    this.managementStoreForm.reset({
      storeId: null,
      warehouseNo: null,
      storeName: '',
      stockReserveQuantity: null,
      isActive: true
    });
  }

  protected saveManagementStore(): void {
    if (!this.canUpdate() || this.managementStoreForm.invalid || this.busyAction()) {
      this.managementStoreForm.markAllAsTouched();
      return;
    }

    const value = this.managementStoreForm.getRawValue();
    if (!value.storeId || !value.warehouseNo) return;

    this.busyAction.set('management-store');
    this.service.upsertTrendyolGoManagementStore({
      storeId: value.storeId,
      warehouseNo: value.warehouseNo,
      storeName: value.storeName.trim(),
      stockReserveQuantity: value.stockReserveQuantity,
      isActive: value.isActive
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.busyAction.set(null))
    ).subscribe({
      next: () => {
        this.setFeedback('success', 'Magaza ve Mikro depo eslesmesi kaydedildi.');
        this.resetManagementStoreForm();
        this.loadManagement();
        this.loadStores();
      },
      error: (error: unknown) =>
        this.setFeedback('error', getErrorMessage(error, 'Magaza eslesmesi kaydedilemedi.'))
    });
  }

  protected async deactivateManagementStore(store: ITrendyolGoStoreSettingApiDto): Promise<void> {
    if (!this.canUpdate() || this.busyAction()) return;
    const confirmed = await this.confirmDialog.confirm({
      title: 'Magaza devre disi birakilsin mi?',
      message: `${store.storeName} / Depo ${store.warehouseNo} yeni Trendyol Go islemlerinde kullanilmayacak. Gecmis kuyruk kayitlari korunur.`,
      confirmText: 'Devre Disi Birak',
      tone: 'danger'
    });
    if (!confirmed) return;

    this.busyAction.set('management-store-delete');
    this.service.deleteTrendyolGoManagementStore(store.storeId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyAction.set(null))
      )
      .subscribe({
        next: () => {
          this.setFeedback('success', 'Magaza devre disi birakildi.');
          this.loadManagement();
          this.loadStores();
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Magaza devre disi birakilamadi.'))
      });
  }

  protected refreshManagementCategories(): void {
    if (!this.canUpdate() || this.busyAction()) return;
    this.busyAction.set('management-categories');
    this.service.refreshTrendyolGoManagementCategories()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyAction.set(null))
      )
      .subscribe({
        next: (result: ITrendyolGoCategorySyncResultApiDto) => {
          this.setFeedback('success', `${result.activeCount} aktif Trendyol Go kategorisi yenilendi.`);
          this.loadManagement();
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Kategori agaci yenilenemedi.'))
      });
  }

  protected editCategoryMapping(item: ITrendyolGoCategoryMappingApiDto): void {
    this.managementCategoryMappingForm.reset({
      id: item.id,
      mikroCategoryCode: item.mikroCategoryCode,
      mikroMainGroupCode: item.mikroMainGroupCode ?? '',
      categoryId: item.categoryId
    });
  }

  protected resetCategoryMappingForm(): void {
    this.managementCategoryMappingForm.reset({
      id: null,
      mikroCategoryCode: '',
      mikroMainGroupCode: '',
      categoryId: null
    });
  }

  protected saveCategoryMapping(): void {
    if (!this.canUpdate() || this.managementCategoryMappingForm.invalid || this.busyAction()) {
      this.managementCategoryMappingForm.markAllAsTouched();
      return;
    }
    const value = this.managementCategoryMappingForm.getRawValue();
    if (!value.categoryId) return;

    this.busyAction.set('management-category-mapping');
    this.service.upsertTrendyolGoCategoryMapping({
      id: value.id,
      mikroCategoryCode: value.mikroCategoryCode.trim(),
      mikroMainGroupCode: value.mikroMainGroupCode.trim() || null,
      categoryId: value.categoryId
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.busyAction.set(null))
    ).subscribe({
      next: () => {
        this.setFeedback('success', 'Mikro kategori eslemesi kaydedildi.');
        this.resetCategoryMappingForm();
        this.loadManagement();
      },
      error: (error: unknown) =>
        this.setFeedback('error', getErrorMessage(error, 'Kategori eslemesi kaydedilemedi.'))
    });
  }

  protected async deleteCategoryMapping(item: ITrendyolGoCategoryMappingApiDto): Promise<void> {
    if (!this.canUpdate() || this.busyAction()) return;
    if (!await this.confirmDialog.confirm({
      title: 'Kategori eslemesi kaldirilsin mi?',
      message: `${item.mikroCategoryCode} eslemesi kaldirilinca ilgili yeni urunler tekrar esleme bekler.`,
      confirmText: 'Kaldir',
      tone: 'danger'
    })) return;

    this.busyAction.set('management-category-delete');
    this.service.deleteTrendyolGoCategoryMapping(item.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busyAction.set(null)))
      .subscribe({
        next: () => {
          this.setFeedback('success', 'Kategori eslemesi kaldirildi.');
          this.loadManagement();
        },
        error: (error: unknown) => this.setFeedback('error', getErrorMessage(error, 'Esleme kaldirilamadi.'))
      });
  }

  protected editBrandMapping(item: ITrendyolGoBrandMappingApiDto): void {
    this.managementBrandMappingForm.reset({
      id: item.id,
      mikroBrandCode: item.mikroBrandCode,
      trendyolBrandId: item.trendyolBrandId,
      trendyolBrandName: item.trendyolBrandName ?? ''
    });
  }

  protected resetBrandMappingForm(): void {
    this.managementBrandMappingForm.reset({
      id: null,
      mikroBrandCode: '',
      trendyolBrandId: null,
      trendyolBrandName: ''
    });
  }

  protected saveBrandMapping(): void {
    if (!this.canUpdate() || this.managementBrandMappingForm.invalid || this.busyAction()) {
      this.managementBrandMappingForm.markAllAsTouched();
      return;
    }
    const value = this.managementBrandMappingForm.getRawValue();
    if (!value.trendyolBrandId) return;

    this.busyAction.set('management-brand-mapping');
    this.service.upsertTrendyolGoBrandMapping({
      id: value.id,
      mikroBrandCode: value.mikroBrandCode.trim(),
      trendyolBrandId: value.trendyolBrandId,
      trendyolBrandName: value.trendyolBrandName.trim() || null
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.busyAction.set(null))
    ).subscribe({
      next: () => {
        this.setFeedback('success', 'Mikro ve Trendyol marka eşlemesi kaydedildi. Sonraki katalog işlemleri bu eşlemeyi yerel veritabanından kullanacak.');
        this.resetBrandMappingForm();
        this.loadManagement();
      },
      error: (error: unknown) =>
        this.setFeedback('error', getErrorMessage(error, 'Marka eşlemesi kaydedilemedi.'))
    });
  }

  protected async deleteBrandMapping(item: ITrendyolGoBrandMappingApiDto): Promise<void> {
    if (!this.canUpdate() || this.busyAction()) return;
    if (!await this.confirmDialog.confirm({
      title: 'Marka eşlemesi kaldırılsın mı?',
      message: `${item.mikroBrandCode} markasındaki yeni ürünler tekrar marka eşlemesi bekleyebilir.`,
      confirmText: 'Kaldır',
      tone: 'danger'
    })) return;

    this.busyAction.set('management-brand-delete');
    this.service.deleteTrendyolGoBrandMapping(item.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busyAction.set(null)))
      .subscribe({
        next: () => {
          this.setFeedback('success', 'Marka eşlemesi kaldırıldı.');
          this.loadManagement();
        },
        error: (error: unknown) => this.setFeedback('error', getErrorMessage(error, 'Marka eşlemesi kaldırılamadı.'))
      });
  }

  protected editProductOverride(item: ITrendyolGoProductCategoryOverrideApiDto): void {
    this.managementProductOverrideForm.reset({
      id: item.id,
      stockCode: item.stockCode,
      categoryId: item.categoryId
    });
  }

  protected resetProductOverrideForm(): void {
    this.managementProductOverrideForm.reset({ id: null, stockCode: '', categoryId: null });
  }

  protected saveProductOverride(): void {
    if (!this.canUpdate() || this.managementProductOverrideForm.invalid || this.busyAction()) {
      this.managementProductOverrideForm.markAllAsTouched();
      return;
    }
    const value = this.managementProductOverrideForm.getRawValue();
    if (!value.categoryId) return;

    this.busyAction.set('management-product-override');
    this.service.upsertTrendyolGoProductCategoryOverride({
      id: value.id,
      stockCode: value.stockCode.trim(),
      categoryId: value.categoryId
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.busyAction.set(null))
    ).subscribe({
      next: () => {
        this.setFeedback('success', 'Urun kategori istisnasi kaydedildi.');
        this.resetProductOverrideForm();
        this.loadManagement();
      },
      error: (error: unknown) =>
        this.setFeedback('error', getErrorMessage(error, 'Urun istisnasi kaydedilemedi.'))
    });
  }

  protected async deleteProductOverride(item: ITrendyolGoProductCategoryOverrideApiDto): Promise<void> {
    if (!this.canUpdate() || this.busyAction()) return;
    if (!await this.confirmDialog.confirm({
      title: 'Urun istisnasi kaldirilsin mi?',
      message: `${item.stockCode} bundan sonra kategori kurallariyla degerlendirilecek.`,
      confirmText: 'Kaldir',
      tone: 'danger'
    })) return;

    this.busyAction.set('management-override-delete');
    this.service.deleteTrendyolGoProductCategoryOverride(item.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busyAction.set(null)))
      .subscribe({
        next: () => {
          this.setFeedback('success', 'Urun istisnasi kaldirildi.');
          this.loadManagement();
        },
        error: (error: unknown) => this.setFeedback('error', getErrorMessage(error, 'Urun istisnasi kaldirilamadi.'))
      });
  }

  protected testConnection(): void {
    const storeId = this.filterForm.controls.storeId.value;

    if (!storeId || !this.canDetail()) {
      return;
    }

    this.busyAction.set('connection');
    this.service
      .testTrendyolGoConnection(storeId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyAction.set(null))
      )
      .subscribe({
        next: (status: TrendyolGoConnectionStatusDto) => {
          this.connectionStatus.set(status);
          this.setFeedback(status.isConnected === false ? 'error' : 'success', status.message?.trim() || 'Baglanti testi tamamlandi.');
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Baglanti testi basarisiz.'))
      });
  }

  protected loadOrders(clearFeedback = true): void {
    if (!this.canList()) {
      return;
    }

    const isAllStores = this.ordersScope() === 'all';
    const value = this.filterForm.getRawValue();
    const storeId = isAllStores ? null : value.storeId;

    if (!isAllStores && !storeId) {
      this.filterForm.controls.storeId.markAsTouched();
      this.setFeedback('error', 'Seçili mağaza filtresi için bir mağaza seçin veya Tüm Şubeler moduna geçin.');
      return;
    }

    if (this.filterForm.controls.page.invalid || this.filterForm.controls.size.invalid) {
      this.filterForm.markAllAsTouched();
      this.setFeedback('error', 'Sayfalama bilgilerini kontrol edin.');
      return;
    }

    if (value.startDate && value.endDate && value.startDate > value.endDate) {
      this.setFeedback('error', 'Başlangıç tarihi bitiş tarihinden büyük olamaz.');
      return;
    }

    this.loadingOrders.set(true);
    if (clearFeedback) {
      this.feedback.set(null);
    }
    this.selectedOrder.set(null);
    this.orderDetail.set(null);
    this.invoiceLimits.set(null);

    this.service
      .getTrendyolGoOrders({
        storeId: storeId ?? undefined,
        startDate: this.toTimestamp(value.startDate, false),
        endDate: this.toTimestamp(value.endDate, true),
        page: value.page,
        size: value.size,
        status: value.status ? [value.status] : [],
        sortDirection: value.sortDirection
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingOrders.set(false))
      )
      .subscribe({
        next: (response: TrendyolGoJsonDto) => {
          this.orderResponse.set(response);
          const rows = this.extractRows(response);
          this.orders.set(rows);
          this.invoiceLimits.set(null);
          this.invoiceOpenOrderKey.set(null);

          const nextExpanded = new Set<string>();
          if (rows.length > 0 && rows.length <= 3) {
            rows.forEach((row, idx) => nextExpanded.add(buildTrendyolGoOrderCardView(row, idx).key));
          } else if (rows.length > 3) {
            nextExpanded.add(buildTrendyolGoOrderCardView(rows[0], 0).key);
          }
          this.expandedOrderKeys.set(nextExpanded);

          if (!rows.length) {
            this.setFeedback('info', 'Seçili filtrelerde sipariş bulunamadı.');
          }
        },
        error: (error: unknown) => {
          this.orders.set([]);
          this.orderResponse.set(null);
          this.setFeedback('error', getErrorMessage(error, 'Siparisler alinamadi.'));
        }
      });
  }

  protected setOrdersScope(scope: 'all' | 'selected'): void {
    if (this.ordersScope() === scope) return;
    this.ordersScope.set(scope);
    this.filterForm.controls.page.setValue(0);
    if (scope === 'all' || this.selectedStoreId()) {
      this.loadOrders();
    }
  }

  protected getOrderStoreMeta(storeId: number | null | undefined): TrendyolGoStoreMappingDto | null {
    if (!storeId) return null;
    return this.stores().find((s) => s.storeId === storeId) ?? null;
  }

  protected filterOrdersByStatus(status: string): void {
    this.filterForm.controls.status.setValue(status);
    this.filterForm.controls.page.setValue(0);
    if (this.ordersScope() === 'all' || this.selectedStoreId()) {
      this.loadOrders();
    }
  }

  protected setOrderDatePreset(preset: 'today' | 'yesterday' | 'last7days'): void {
    const today = new Date();
    const endStr = this.formatDateIso(today);
    this.activeOrderDatePreset.set(preset);
    if (preset === 'today') {
      this.filterForm.controls.startDate.setValue(endStr);
      this.filterForm.controls.endDate.setValue(endStr);
    } else if (preset === 'yesterday') {
      const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
      const yStr = this.formatDateIso(y);
      this.filterForm.controls.startDate.setValue(yStr);
      this.filterForm.controls.endDate.setValue(yStr);
    } else {
      const w = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
      this.filterForm.controls.startDate.setValue(this.formatDateIso(w));
      this.filterForm.controls.endDate.setValue(endStr);
    }
    this.filterForm.controls.page.setValue(0);
    if (this.ordersScope() === 'all' || this.selectedStoreId()) {
      this.loadOrders();
    }
  }

  protected onOrderManualDateChange(): void {
    this.activeOrderDatePreset.set(null);
  }

  protected onOrderNumberSearch(event: Event): void {
    this.orderNumberSearch.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  protected onOrderCustomerSearch(event: Event): void {
    this.orderCustomerSearch.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  protected toggleOrderOnlyAlternative(event: Event): void {
    this.orderOnlyAlternative.set(Boolean((event.target as HTMLInputElement | null)?.checked));
  }

  protected clearOrderFilters(): void {
    this.orderNumberSearch.set('');
    this.orderCustomerSearch.set('');
    this.orderOnlyAlternative.set(false);
    this.filterForm.controls.status.setValue('');
    this.filterForm.controls.page.setValue(0);
    this.setOrderDatePreset('today');
  }

  protected searchOrderByNumber(): void {
    const orderNumber = this.orderNumberSearch().trim();
    if (!orderNumber) {
      this.loadOrders();
      return;
    }
    if (!this.canDetail()) {
      return;
    }

    this.loadingDetail.set(true);
    this.service
      .getTrendyolGoOrderByNumber(orderNumber)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingDetail.set(false))
      )
      .subscribe({
        next: (detail: TrendyolGoJsonDto) => {
          this.orderDetail.set(detail);
          const rows = this.extractRows(detail);
          const resolved = rows.length
            ? rows
            : this.isRecord(detail)
              ? [unwrapTrendyolGoOrderRecord(detail)]
              : [];
          if (!resolved.length) {
            this.setFeedback('info', `${orderNumber} numaralı sipariş bulunamadı.`);
            return;
          }

          const current = this.orders();
          const merged = [...current];
          const nextExpanded = new Set(this.expandedOrderKeys());
          for (const rec of resolved) {
            const view = buildTrendyolGoOrderCardView(rec);
            nextExpanded.add(view.key);
            const idx = merged.findIndex(
              (item) =>
                (view.packageId && getTrendyolGoPackageId(item) === view.packageId) ||
                (view.orderNumber && getTrendyolGoOrderNumber(item) === view.orderNumber)
            );
            if (idx >= 0) {
              merged[idx] = rec;
            } else {
              merged.unshift(rec);
            }
          }
          this.orders.set(merged);
          this.expandedOrderKeys.set(nextExpanded);
          this.setFeedback('success', `${orderNumber} siparişi yüklendi.`);
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Sipariş detayı alınamadı.'))
      });
  }

  protected toggleOrderCard(key: string): void {
    this.expandedOrderKeys.update((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  protected isOrderCardExpanded(key: string): boolean {
    return this.expandedOrderKeys().has(key);
  }

  protected toggleAllOrderCards(): void {
    const visible = this.filteredOrderCardViews();
    if (!visible.length) return;
    if (this.allOrdersExpanded()) {
      this.expandedOrderKeys.set(new Set());
    } else {
      this.expandedOrderKeys.set(new Set(visible.map((c) => c.key)));
    }
  }

  protected refreshOrderCard(card: ITrendyolGoOrderCardView): void {
    const orderNumber = card.orderNumber?.trim();
    if (!orderNumber || orderNumber === '-' || !this.canDetail()) {
      return;
    }

    this.busyAction.set(`refresh:${card.key}`);
    this.service
      .getTrendyolGoOrderByNumber(orderNumber)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyAction.set(null))
      )
      .subscribe({
        next: (detail: TrendyolGoJsonDto) => {
          this.orderDetail.set(detail);
          const rows = this.extractRows(detail);
          const updated = rows.find(
            (r) =>
              (card.packageId && getTrendyolGoPackageId(r) === card.packageId) ||
              getTrendyolGoOrderNumber(r) === orderNumber
          ) ?? (this.isRecord(detail) ? unwrapTrendyolGoOrderRecord(detail) : null);

          if (updated) {
            this.orders.update((list) =>
              list.map((item) =>
                (card.packageId && getTrendyolGoPackageId(item) === card.packageId) ||
                getTrendyolGoOrderNumber(item) === orderNumber
                  ? updated
                  : item
              )
            );
            this.setFeedback('success', `#${orderNumber} siparişi güncellendi.`);
          }
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Sipariş detayı yenilenemedi.'))
      });
  }

  protected trackByOrderCard = (_index: number, card: ITrendyolGoOrderCardView): string => card.key;

  protected formatJsonRecord(record: JsonRecord): string {
    return JSON.stringify(record, null, 2);
  }

  protected async copyBarcode(barcode: string): Promise<void> {
    const clean = (barcode || '').trim();
    if (!clean || clean === '-') return;
    try {
      await navigator.clipboard.writeText(clean);
      this.setFeedback('info', `Barkod kopyalandı: ${clean}`);
    } catch {
      this.setFeedback('info', `Barkod: ${clean}`);
    }
  }

  protected async exportOrdersToExcel(): Promise<void> {
    const cards = this.filteredOrderCardViews();
    if (!cards.length || this.exportingOrdersExcel()) return;

    this.exportingOrdersExcel.set(true);
    try {
      const isAllScope = this.ordersScope() === 'all';
      const scopeLabel = isAllScope
        ? 'Tüm Şubeler'
        : (this.selectedStore()?.storeName || `Depo ${this.selectedStore()?.warehouseNo ?? ''}`.trim());
      const rows = cards.flatMap((card) => {
        const orderStore = this.getOrderStoreMeta(card.storeId) ?? (!isAllScope ? this.selectedStore() : null);
        const storeName = orderStore?.storeName || (card.storeId ? `Mağaza #${card.storeId}` : '-');
        const warehouseNo = orderStore?.warehouseNo ?? null;

        if (!card.lines.length) {
          return [{
            warehouseNo,
            storeName,
            orderNumber: card.orderNumber,
            packageId: card.packageId || '-',
            status: card.statusLabel,
            orderDate: card.orderDate,
            customerName: card.customerName,
            delivery: [card.deliveryModel, card.scheduleTypeLabel, card.eta].filter(Boolean).join(' · ') || '-',
            orderTotal: card.totalPriceNumber ?? 0,
            productName: '-',
            brandName: '-',
            barcode: '-',
            stockCode: '-',
            quantity: 0,
            unitPrice: 0,
            lineTotal: 0,
            lineStatus: '-'
          }];
        }
        return card.lines.map((line) => ({
          warehouseNo,
          storeName,
          orderNumber: card.orderNumber,
          packageId: card.packageId || '-',
          status: card.statusLabel,
          orderDate: card.orderDate,
          customerName: card.customerName,
          delivery: [card.deliveryModel, card.scheduleTypeLabel, card.eta].filter(Boolean).join(' · ') || '-',
          orderTotal: card.totalPriceNumber ?? 0,
          productName: line.name,
          brandName: line.brandName,
          barcode: line.barcode,
          stockCode: line.stockCode,
          quantity: line.quantityNumber,
          unitPrice: line.unitPriceNumber ?? 0,
          lineTotal: line.totalPriceNumber ?? 0,
          lineStatus: line.status
        }));
      });

      const stamp = this.formatDateIso(new Date());
      const storeSuffix = isAllScope
        ? '-tum-subeler'
        : this.selectedStore()?.warehouseNo
          ? `-depo-${this.selectedStore()!.warehouseNo}`
          : '';
      await exportRowsToExcel({
        fileName: `trendyol-go-siparisler${storeSuffix}-${stamp}`,
        sheetName: 'Siparis Kalemleri',
        rows,
        columns: [
          { label: 'Depo No', value: 'warehouseNo', type: 'number' },
          { label: 'Şube', value: 'storeName', type: 'text' },
          { label: 'Sipariş No', value: 'orderNumber', type: 'text' },
          { label: 'Paket No', value: 'packageId', type: 'text' },
          { label: 'Durum', value: 'status', type: 'text' },
          { label: 'Sipariş Tarihi', value: 'orderDate', type: 'text' },
          { label: 'Müşteri', value: 'customerName', type: 'text' },
          { label: 'Teslimat', value: 'delivery', type: 'text' },
          { label: 'Sipariş Tutarı (TL)', value: 'orderTotal', type: 'number', format: '#,##0.00' },
          { label: 'Ürün Adı', value: 'productName', type: 'text' },
          { label: 'Marka', value: 'brandName', type: 'text' },
          { label: 'Barkod', value: 'barcode', type: 'text' },
          { label: 'Stok Kodu', value: 'stockCode', type: 'text' },
          { label: 'Adet', value: 'quantity', type: 'number', format: '#,##0.###' },
          { label: 'Birim Fiyat (TL)', value: 'unitPrice', type: 'number', format: '#,##0.00' },
          { label: 'Satır Tutarı (TL)', value: 'lineTotal', type: 'number', format: '#,##0.00' },
          { label: 'Kalem Durumu', value: 'lineStatus', type: 'text' }
        ]
      });
      this.setFeedback('success', `${scopeLabel} — ${cards.length} sipariş (${rows.length} satır) Excel'e aktarıldı.`);
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'Siparişler Excel dosyasına aktarılamadı.'));
    } finally {
      this.exportingOrdersExcel.set(false);
    }
  }

  protected printOrderSlip(card: ITrendyolGoOrderCardView): void {
    const store = this.getOrderStoreMeta(card.storeId) ?? this.selectedStore();
    const esc = (v: string) =>
      v
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const lineRowsHtml = card.lines
      .map((line) => {
        const productTitle =
          line.barcode && line.barcode !== '-'
            ? `${line.name} - ${line.barcode}`
            : line.name;
        const priceDetail =
          line.quantityNumber > 1 && line.unitPrice !== '-'
            ? `<div class="unit-sub">${esc(line.quantity)} x ${esc(line.unitPrice)}</div>`
            : '';
        return `
        <tr>
          <td class="col-product">
            <div>${esc(productTitle)}</div>
            ${line.weightLabel ? `<div class="unit-sub">${esc(line.weightLabel)}</div>` : ''}
          </td>
          <td class="col-qty">${esc(line.quantity)}</td>
          <td class="col-amount">
            <div>${esc(line.totalPrice)}</div>
            ${priceDetail}
          </td>
        </tr>`;
      })
      .join('');

    const html = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <title>Trendyol Go Sipariş Fişi #${esc(card.orderNumber)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
      color: #111;
      background: #fff;
      margin: 24px auto;
      padding: 0 18px;
      max-width: 720px;
      font-size: 13px;
      line-height: 1.45;
    }
    .brand-header {
      text-align: center;
      margin-bottom: 22px;
    }
    .brand-top {
      font-size: 28px;
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1.05;
    }
    .brand-sub {
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.02em;
      margin-top: 2px;
    }
    .brand-store {
      font-size: 11px;
      color: #444;
      margin-top: 6px;
    }
    .order-info {
      margin-bottom: 12px;
      font-size: 13px;
    }
    .order-info div { margin: 2px 0; }
    .divider {
      border: 0;
      border-top: 1px dashed #666;
      margin: 12px 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th {
      text-align: left;
      font-size: 12px;
      font-weight: 700;
      padding: 4px 0 8px;
    }
    td {
      padding: 5px 0;
      vertical-align: top;
      font-size: 12.5px;
    }
    .col-product { padding-right: 12px; }
    .col-qty {
      width: 68px;
      text-align: right;
      padding-right: 16px;
      white-space: nowrap;
    }
    .col-amount {
      width: 115px;
      text-align: right;
      white-space: nowrap;
    }
    th.col-qty, th.col-amount { text-align: right; }
    .unit-sub {
      font-size: 10.5px;
      color: #555;
      margin-top: 1px;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      font-size: 13.5px;
      font-weight: 700;
      margin: 4px 0;
    }
    .total-row.is-sub {
      font-size: 12px;
      font-weight: 500;
      color: #333;
    }
    .note-box {
      margin-top: 14px;
      padding-top: 8px;
      border-top: 1px dashed #999;
      font-size: 11.5px;
      color: #222;
    }
    .note-box div { margin: 2px 0; }
    @media print {
      body { margin: 8mm auto; padding: 0 6mm; }
    }
  </style>
</head>
<body>
  <div class="brand-header">
    <div class="brand-top">trendyol go</div>
    <div class="brand-sub">FURPA</div>
    ${store ? `<div class="brand-store">${esc(store.storeName)} (Depo ${store.warehouseNo})</div>` : ''}
  </div>

  <div class="order-info">
    <div>Sipariş No: <strong>${esc(card.orderNumber)}</strong>${card.packageId ? ` &nbsp;|&nbsp; Paket No: ${esc(card.packageId)}` : ''}</div>
    <div>Alıcı Adı Soyadı: <strong>${esc(card.customerName)}</strong></div>
    <div>Tarih: ${esc(card.orderDate)}${card.eta ? ` &nbsp;|&nbsp; ETA: ${esc(card.eta)}` : ''}</div>
  </div>

  <hr class="divider" />

  <table>
    <thead>
      <tr>
        <th class="col-product">Ürün</th>
        <th class="col-qty">Adet</th>
        <th class="col-amount">Satış Tutarı</th>
      </tr>
    </thead>
    <tbody>${lineRowsHtml}</tbody>
  </table>

  <hr class="divider" />

  ${card.totalDiscount ? `<div class="total-row is-sub"><span>İndirim</span><span>-${esc(card.totalDiscount)}</span></div>` : ''}
  <div class="total-row">
    <span>Satış Tutarı</span>
    <span>${esc(card.totalPrice)}</span>
  </div>

  ${card.similarProductNote || card.customerNote ? `
  <div class="note-box">
    ${card.similarProductNote ? `<div><strong>Müşteri Talebi:</strong> ${esc(card.similarProductNote)}</div>` : ''}
    ${card.customerNote ? `<div><strong>Müşteri Notu:</strong> ${esc(card.customerNote)}</div>` : ''}
  </div>` : ''}

</body>
</html>`;

    const opened = this.documentPrintService.printHtml({
      markup: html,
      windowFeatures: 'width=760,height=780'
    });
    if (!opened) {
      this.setFeedback('error', 'Yazdırma penceresi tarayıcı tarafından engellendi.');
    }
  }

  protected changePage(offset: number): void {
    const nextPage = Math.max(0, this.filterForm.controls.page.value + offset);
    this.filterForm.controls.page.setValue(nextPage);
    this.loadOrders();
  }

  protected selectOrder(order: JsonRecord): void {
    this.selectedOrder.set(order);
    this.invoiceLimits.set(null);
    const orderNumber = this.getOrderNumber(order);
    this.detailForm.controls.orderNumber.setValue(orderNumber);
  }

  protected loadSelectedOrderDetail(order?: JsonRecord): void {
    if (order) {
      this.selectOrder(order);
    }

    const orderNumber = this.detailForm.controls.orderNumber.value.trim();

    if (!orderNumber || !this.canDetail()) {
      this.detailForm.markAllAsTouched();
      return;
    }

    this.loadingDetail.set(true);
    this.service
      .getTrendyolGoOrderByNumber(orderNumber)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingDetail.set(false))
      )
      .subscribe({
        next: (detail: TrendyolGoJsonDto) => this.orderDetail.set(detail),
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Siparis detayi alinamadi.'))
      });
  }

  protected async markPicked(order: JsonRecord): Promise<void> {
    const packageId = this.getPackageId(order);

    if (!packageId || !this.canUpdate()) {
      this.setFeedback('error', packageId ? 'Guncelleme yetkiniz yok.' : 'Paket kimligi bulunamadi.');
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Siparis kabul edilsin mi?',
      message: `${this.getOrderNumber(order) || packageId} siparisi hazirlama asamasina alinacak.`,
      confirmText: 'Kabul Et',
      tone: 'warning'
    });

    if (!confirmed) {
      return;
    }

    this.runUpdateAction(
      `picked:${packageId}`,
      this.service.markTrendyolGoPackagePicked(packageId),
      'Siparis kabul edildi.'
    );
  }

  protected prepareInvoice(order: JsonRecord): void {
    this.selectOrder(order);
    const cardKey = buildTrendyolGoOrderCardView(order).key;
    const orderId = this.getOrderId(order);

    if (!orderId || !this.canDetail()) {
      this.setFeedback('error', orderId ? 'Detay yetkiniz yok.' : 'Sipariş kimliği bulunamadı.');
      return;
    }

    this.expandedOrderKeys.update((current) => {
      const next = new Set(current);
      next.add(cardKey);
      return next;
    });
    this.invoiceOpenOrderKey.set(cardKey);
    this.invoiceForm.controls.invoiceAmount.setValue(null);
    this.busyAction.set(`limits:${orderId}`);
    this.service
      .getTrendyolGoInvoiceAmount(orderId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyAction.set(null))
      )
      .subscribe({
        next: (limits: TrendyolGoJsonDto) => {
          this.invoiceLimits.set(limits);
          const suggestedAmount = this.getNumericValue(limits, 'invoiceAmount', 'suggestedAmount', 'totalPrice', 'maxAmount', 'maximumAmount');
          if (suggestedAmount !== null) {
            this.invoiceForm.controls.invoiceAmount.setValue(suggestedAmount);
          }
        },
        error: (error: unknown) => {
          this.invoiceOpenOrderKey.set(null);
          this.setFeedback('error', getErrorMessage(error, 'Fatura tutar aralığı alınamadı.'));
        }
      });
  }

  protected closeInvoiceForm(): void {
    this.invoiceLimits.set(null);
    this.invoiceOpenOrderKey.set(null);
  }

  protected applyInvoiceLimitAmount(amount: number | null): void {
    if (amount !== null && Number.isFinite(amount) && amount > 0) {
      this.invoiceForm.controls.invoiceAmount.setValue(amount);
    }
  }

  protected async submitInvoice(): Promise<void> {
    const order = this.selectedOrder();
    const packageId = order ? this.getPackageId(order) : '';

    if (!order || !packageId || this.invoiceForm.invalid || !this.canUpdate()) {
      this.invoiceForm.markAllAsTouched();
      this.setFeedback('error', !packageId ? 'Paket kimligi bulunamadi.' : 'Fatura bilgilerini kontrol edin.');
      return;
    }

    const value = this.invoiceForm.getRawValue();
    const request: ITrendyolGoInvoiceRequestApiDto = {
      invoiceAmount: value.invoiceAmount as number,
      bagCount: value.bagCount,
      receiptLink: value.receiptLink.trim() || null,
      invoiceTaxAmount: value.invoiceTaxAmount
    };
    const confirmed = await this.confirmDialog.confirm({
      title: 'Fatura bildirilsin mi?',
      message: `${this.getOrderNumber(order) || packageId} siparisi ${request.invoiceAmount.toLocaleString('tr-TR')} TL ile faturalandi olarak bildirilecek.`,
      confirmText: 'Bildir',
      tone: 'warning'
    });

    if (!confirmed) {
      return;
    }

    this.runUpdateAction(
      `invoice:${packageId}`,
      this.service.markTrendyolGoPackageInvoiced(packageId, request),
      'Fatura bilgisi Trendyol Go sistemine bildirildi.'
    );
  }

  protected closeDetail(): void {
    this.selectedOrder.set(null);
    this.orderDetail.set(null);
    this.invoiceLimits.set(null);
    this.invoiceOpenOrderKey.set(null);
  }

  protected loadCatalog(): void {
    if (!this.canList()) {
      return;
    }

    const value = this.catalogForm.getRawValue();
    this.busyAction.set('catalog');
    const request$ = value.resource === 'brands'
      ? this.service.getTrendyolGoBrands({ page: value.page, size: value.size, name: value.brandName.trim() || null })
      : value.storeId
        ? this.service.getTrendyolGoProducts({
            storeId: value.storeId,
            barcode: value.barcode.trim() || null,
            stockCode: value.stockCode.trim() || null,
            page: value.page,
            size: Math.min(100, value.size)
          })
        : null;

    if (!request$) {
      this.busyAction.set(null);
      this.setFeedback('error', 'Urun katalogu icin magaza secin.');
      return;
    }

    request$
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busyAction.set(null)))
      .subscribe({
        next: (response: TrendyolGoJsonDto) => this.catalogResponse.set(response),
        error: (error: unknown) => this.setFeedback('error', getErrorMessage(error, 'Katalog sonucu alinamadi.'))
      });
  }

  protected submitProductBatch(): void {
    if (!this.canUpdate()) {
      return;
    }

    const value = this.productBatchForm.getRawValue();
    if (value.batchRequestId.trim()) {
      this.executeOperation(
        'batch-result',
        this.service.getTrendyolGoProductBatchRequest(value.batchRequestId.trim()),
        'İşlem sonucu alındı.'
      );
      return;
    }

    const request = this.parseBatchRequest(value.body);
    if (!request) {
      return;
    }

    const request$ = this.resolveProductBatchRequest(value.action, request);
    this.executeOperation('product-batch', request$, 'Toplu ürün isteği gönderildi. İşlem numarası ile sonucu takip edin.');
  }

  protected applyProductBatchTemplate(): void {
    const action = this.productBatchForm.controls.action.value;
    const storeId = this.selectedStoreId() ?? 402535;
    this.productBatchForm.controls.body.setValue(buildTrendyolGoProductBatchTemplate(action, storeId));
  }

  protected applyPackageTemplate(): void {
    const template = buildTrendyolGoPackageTemplate(this.packageForm.controls.action.value);
    if (template) {
      this.packageForm.controls.body.setValue(template);
    }
  }

  protected applyClaimTemplate(): void {
    const template = buildTrendyolGoClaimTemplate(this.claimForm.controls.action.value);
    if (template) {
      this.claimForm.controls.body.setValue(template);
    }
  }

  protected loadPriceStockPreview(silent = false): void {
    const storeId = this.selectedStoreId();
    if (!storeId || !this.canList()) {
      this.setFeedback('error', 'Fiyat/stok onizlemesi icin magaza secin.');
      return;
    }

    const view = this.priceStockForm.controls.view.value;
    const requestId = ++this.previewRequestId;
    this.loadingPriceStock.set(true);
    this.service.getTrendyolGoPriceStockPreview(
      storeId,
      view
    )
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => {
        if (requestId === this.previewRequestId) this.loadingPriceStock.set(false);
      }))
      .subscribe({
        next: (preview: TrendyolGoPriceStockPreviewDto) => {
          if (requestId !== this.previewRequestId || this.selectedStoreId() !== storeId) return;
          this.priceStockPreview.set(preview);
          this.keepSelectableBarcodes(preview);
          this.schedulePriceStockPolling(preview);
        },
        error: (error: unknown) => {
          if (!silent && requestId === this.previewRequestId) {
            this.setFeedback('error', getErrorMessage(error, 'Fiyat/stok onizlemesi alinamadi.'));
          }
        }
      });
  }

  protected refreshPriceStockPreview(): void {
    const storeId = this.selectedStoreId();
    if (!storeId || !this.canList() || this.busyAction()) return;

    this.clearPriceStockPolling();
    this.busyAction.set('price-stock-refresh');
    this.service.refreshTrendyolGoPriceStockPreview(storeId)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busyAction.set(null)))
      .subscribe({
        next: (result: TrendyolGoPriceStockRefreshStatusDto) => {
          this.setFeedback('info', result.message?.trim() || 'Onizleme yenilemesi arka planda hazirlaniyor.');
          this.loadPriceStockPreview(true);
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Fiyat/stok yenilemesi baslatilamadi.'))
      });
  }

  protected togglePriceStockItem(item: ITrendyolGoPriceStockPreviewItemApiDto): void {
    if (item.status !== 'Ready' || !item.barcode) return;
    const next = new Set(this.selectedBarcodes());
    if (next.has(item.barcode)) next.delete(item.barcode);
    else next.add(item.barcode);
    this.selectedBarcodes.set(next);
  }

  protected toggleAllReadyItems(): void {
    const ready = this.readyItems();
    const allSelected = ready.every((item) => this.selectedBarcodes().has(item.barcode));
    this.selectedBarcodes.set(allSelected ? new Set() : new Set(ready.map((item) => item.barcode)));
  }

  protected async dispatchPriceStock(): Promise<void> {
    const preview = this.priceStockPreview();
    const mode = this.priceStockForm.controls.dispatchMode.value;
    const barcodes = Array.from(new Set(this.readyItems()
      .filter((item) => this.selectedBarcodes().has(item.barcode))
      .map((item) => item.barcode)));
    if (!this.canUpdate() || !this.canSubmitPriceStock() || !preview || this.busyAction()) return;
    if (preview.storeId !== this.selectedStoreId() ||
      preview.view !== this.priceStockForm.controls.view.value) {
      this.invalidatePriceStockPreview();
      this.setFeedback('error', 'Magaza veya gorunum degisti. Onizlemeyi yenileyin.');
      return;
    }
    const dispatchCount = this.priceStockDispatchCount();
    const confirmed = await this.confirmDialog.confirm({
      title: 'Fiyat ve stok gonderilsin mi?',
      message: `${preview.storeName}: ${dispatchCount} urun "${this.getPriceStockDispatchModeLabel(mode)}" kapsaminda Trendyol Go'ya gonderilecek. Paketleme sistem tarafinda yapilacak.`,
      confirmText: 'Gonder',
      tone: 'warning'
    });
    if (!confirmed || this.priceStockPreview() !== preview) return;

    this.busyAction.set('price-stock-dispatch');
    this.service.dispatchTrendyolGoPriceStock({
      storeId: preview.storeId,
      previewHash: preview.previewHash,
      mode,
      sendAll: mode === 'changed',
      barcodes: mode === 'selected' ? barcodes : []
    })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busyAction.set(null)))
      .subscribe({
        next: (result: TrendyolGoPriceStockDispatchDto) => {
          const batchIds = this.extractBatchIds(result.upstreamResponses);
          this.priceStockBatchIds.set(batchIds);
          this.priceStockBatchResults.set({});
          this.invalidatePriceStockPreview();
          this.loadBatchWorkflows();
          this.setFeedback('info', batchIds.length
            ? `Gönderim kuyruğa alındı. ${batchIds.length} işlem sonucu arka planda otomatik izleniyor.`
            : 'Gönderim kuyruğa alındı. İşlem Takibi sekmesinden durumu kontrol edin.');
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 409) {
            this.invalidatePriceStockPreview();
            this.setFeedback('error', 'Veri degisti. Onizleme yenileniyor; secimi tekrar yapin.');
            this.loadPriceStockPreview();
            return;
          }
          this.setFeedback('error', getErrorMessage(error, 'Fiyat/stok gonderilemedi.'));
        }
      });
  }

  protected getPriceStockDispatchModeLabel(mode = this.priceStockForm.controls.dispatchMode.value): string {
    return ({
      selected: 'Seçili hazır ürünler',
      changed: 'Tüm fiyat/stok farkları',
      'all-existing': 'Trendyol\'daki tüm geçerli ürünler'
    } as const)[mode];
  }

  protected checkPriceStockBatch(batchId: string): void {
    if (!batchId || !this.canDetail()) return;
    this.busyAction.set(`batch-query-${batchId}`);
    this.service.getTrendyolGoProductBatchRequest(batchId)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busyAction.set(null)))
      .subscribe({
        next: (result: TrendyolGoJsonDto) => this.priceStockBatchResults.update((current) => ({
          ...current,
          [batchId]: result
        })),
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'İşlem sonucu alınamadı.'))
      });
  }

  protected getBatchFailedItems(batchResult: unknown): ITrendyolGoBatchFailedItemView[] {
    return parseTrendyolGoBatchFailedItems(batchResult);
  }

  protected getMissingCatalogInfo(batchResult: unknown): { storeId: number | null; barcodes: string[] } {
    return parseTrendyolGoMissingCatalogInfo(batchResult, this.selectedStoreId());
  }

  protected catalogRecoveryMessage(batchId: string): string {
    if (!this.directDispatchAutoCatalogEnabled()) {
      return '';
    }

    const workflow = this.batchWorkflows().find((item) => item.batchRequestId === batchId);
    if (!workflow || workflow.status === 'Pending' || workflow.status === 'Processing') {
      return 'Otomatik katalog kontrolü devam ediyor. Sonuç kesinleşene kadar yeniden göndermeyin.';
    }

    const details = `${workflow.resultSummary || ''} ${workflow.lastError || ''}`
      .toLocaleLowerCase('tr-TR');
    if (details.includes('farkli barkodla kayitli')) {
      return 'Farkli barkodla kayitli urunler Trendyol barkodu ile otomatik yeniden gonderildi.';
    }
    if (details.includes('otomatik katalog akisina alindi')) {
      return 'Eksik urunler otomatik katalog akisina alindi. Katalog onayindan sonra fiyat ve stok gonderimi kendiliginden devam edecek; yeniden gondermeyin.';
    }

    return 'Urunlerin stok kodlari Trendyol katalogunda farkli barkodlarla mevcut. Barkod eslestirmesi kontrol edilmeli.';
  }

  protected async autoCreateFromBatch(storeId: number | null, barcodes: string[]): Promise<void> {
    const targetStoreId = storeId || this.selectedStoreId();
    if (!targetStoreId || !barcodes.length || !this.canUpdate() || this.busyAction()) {
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Eksik Urunleri Kataloga Aktar',
      message: `Trendyol Go'da bulunamayan ${barcodes.length} adet urun, Mikro ERP'den okunup Trendyol Go kataloguna olusturulacak. Devam edilsin mi?`,
      confirmText: 'Kataloga Aktar',
      tone: 'warning'
    });

    if (!confirmed) {
      return;
    }

    this.busyAction.set('auto-create-catalog');
    this.service
      .autoCreateTrendyolGoCatalog({ storeId: targetStoreId, barcodes })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyAction.set(null))
      )
      .subscribe({
        next: (result: ITrendyolGoCatalogAutoCreateResultApiDto) => {
          if (result.errorMessage) {
            this.setFeedback('error', result.errorMessage);
            return;
          }
          const batchInfo = result.batchRequestIds?.length
            ? ` (İşlem No: ${result.batchRequestIds.join(', ')})`
            : '';
          this.setFeedback(
            'success',
            `${result.createdCount} eksik ürün Trendyol Go kataloğuna gönderildi.${batchInfo}`
          );
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Eksik urunler kataloga aktarilamadi.'))
      });
  }

  protected getBatchSummary(result: unknown): ITrendyolGoBatchSummary | null {
    return parseTrendyolGoBatchSummary(result);
  }

  protected loadDirectPreview(explicitStoreId?: number): void {
    const scope = this.directTargetScope();
    const storeId = explicitStoreId ?? resolveTrendyolGoDirectPreviewStoreId(
      scope,
      this.selectedStoreId(),
      this.selectedDirectStoreIds(),
      this.stores()
    );
    if (!storeId || !this.canList()) {
      if (scope === 'multiple' && this.selectedDirectStores().length === 0) {
        this.multiStorePickerOpen.set(true);
      }
      this.setFeedback(
        'error',
        scope === 'multiple'
          ? 'Örnek önizleme için hedef mağazalardan en az birini seçin.'
          : 'Mikro fiyat önizlemesi için mağaza seçin.'
      );
      return;
    }

    if (scope === 'multiple' && explicitStoreId === undefined) {
      this.multiStorePickerOpen.set(false);
    }

    if (scope === 'multiple' && this.selectedStoreId() !== storeId) {
      this.selectedStoreId.set(storeId);
      this.filterForm.controls.storeId.setValue(storeId, { emitEvent: false });
      this.catalogForm.controls.storeId.setValue(storeId, { emitEvent: false });
      this.invalidatePriceStockPreview();
      this.invalidateCatalogSyncPreview();
    }

    const { mode, sinceDate, search } = this.directPriceStockForm.getRawValue();
    const requestId = ++this.directPreviewRequestId;
    this.loadingDirectPreview.set(true);
    this.directDispatchResult.set(null);

    this.service
      .getTrendyolGoDirectPriceStockPreview({
        storeId,
        mode,
        sinceDate: mode === 'changed' ? sinceDate : null,
        search: search.trim() || null
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.directPreviewRequestId) this.loadingDirectPreview.set(false);
        })
      )
      .subscribe({
        next: (preview: ITrendyolGoDirectPriceStockPreviewApiDto) => {
          if (requestId !== this.directPreviewRequestId) return;
          this.directPreview.set(preview);
          this.directPreviewPage.set(0);
          this.selectedDirectBarcodes.set(new Set());
          if (!preview.items?.length) {
            this.setFeedback('info', 'Seçilen kriterlerde Mikro ürün kaydı bulunamadı.');
          }
        },
        error: (error: unknown) => {
          if (requestId === this.directPreviewRequestId) {
            this.setFeedback('error', getErrorMessage(error, 'Mikro fiyat önizlemesi alınamadı.'));
          }
        }
      });
  }

  protected toggleDirectItem(barcode: string): void {
    if (!barcode) return;
    const next = new Set(this.selectedDirectBarcodes());
    if (next.has(barcode)) {
      next.delete(barcode);
    } else {
      next.add(barcode);
    }
    this.selectedDirectBarcodes.set(next);
  }

  protected toggleAllDirectItems(): void {
    const items = this.directItems();
    const allSelected = items.length > 0 && items.every((item) => this.selectedDirectBarcodes().has(item.barcode));
    this.selectedDirectBarcodes.set(allSelected ? new Set() : new Set(items.map((i) => i.barcode)));
  }

  protected changeDirectPreviewPage(delta: number): void {
    this.directPreviewPage.update((page) =>
      Math.min(Math.max(page + delta, 0), this.directPreviewPageCount() - 1)
    );
  }

  protected changeCatalogPreviewPage(delta: number): void {
    this.catalogPreviewPage.update((page) =>
      Math.min(Math.max(page + delta, 0), this.catalogPreviewPageCount() - 1)
    );
  }

  protected toggleMultiStorePicker(): void {
    this.multiStorePickerOpen.update((open) => !open);
  }

  protected onMultiStoreSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.multiStoreSearch.set(target?.value ?? '');
  }

  protected toggleDirectStore(storeId: number): void {
    const next = new Set(this.selectedDirectStoreIds());
    if (next.has(storeId)) {
      next.delete(storeId);
    } else {
      next.add(storeId);
    }
    this.selectedDirectStoreIds.set(next);
    if (
      this.directTargetScope() === 'multiple' &&
      !next.has(storeId) &&
      this.directPreview()?.storeId === storeId
    ) {
      this.invalidateDirectPreview();
    }
  }

  protected selectAllDirectStores(): void {
    this.selectedDirectStoreIds.set(new Set(this.stores().map((store) => store.storeId)));
  }

  protected clearDirectStores(): void {
    this.selectedDirectStoreIds.set(new Set());
    if (this.directTargetScope() === 'multiple') {
      this.invalidateDirectPreview();
    }
  }

  protected previewDirectStore(storeId: number): void {
    if (this.loadingDirectPreview()) return;

    this.filterForm.controls.storeId.setValue(storeId);
    this.loadDirectPreview(storeId);
  }

  protected async dispatchDirectPriceStock(): Promise<void> {
    if (!this.canUpdate() || this.busyAction()) {
      return;
    }

    const { targetScope, mode, sinceDate, search, autoCreateMissingCatalog, syncWebProductStocks } = this.directPriceStockForm.getRawValue();
    const isAllStores = targetScope === 'all';
    const isMultipleStores = targetScope === 'multiple';
    const selectedSingleStore = this.selectedStore();
    const targetStores: TrendyolGoStoreMappingDto[] = isAllStores
      ? [...this.stores()]
      : isMultipleStores
        ? [...this.selectedDirectStores()]
        : selectedSingleStore ? [selectedSingleStore] : [];

    if (targetStores.length === 0) {
      this.setFeedback('error', isMultipleStores
        ? 'Toplu gonderim icin en az bir magaza secin.'
        : 'Gonderim icin magaza secin veya toplu gonderim kapsami belirleyin.');
      return;
    }

    const selectedBarcodes = Array.from(this.selectedDirectBarcodes());
    const preview = this.directPreview();
    const modeLabel = mode === 'changed' ? 'Değişen Fiyatlar ve Stoklar' : 'Tüm Aktif Fiyatlar ve Stoklar';
    const targetLabel = isAllStores
      ? `TÜM MAĞAZALAR (${targetStores.length} şube)`
      : isMultipleStores
        ? `${targetStores.length} SEÇİLİ MAĞAZA`
        : (selectedSingleStore?.storeName ?? `Mağaza #${targetStores[0].storeId}`);
    const scopeDetail = buildTrendyolGoDirectConfirmScopeDetail(
      targetScope,
      selectedBarcodes.length,
      preview ? preview.totalCount : null
    );

    const stockSyncSuffix = syncWebProductStocks
      ? ' Ayrıca seçili şubelerin webe açık tüm aktif ürünlerinin sadece stokları da Trendyol Go\'ya yazılacak (şube kasasına fiyat yazılmaz).'
      : '';
    const confirmed = await this.confirmDialog.confirm({
      title: 'Gönderim Onayı',
      message: `${targetLabel} için ${scopeDetail} (${modeLabel}) Trendyol Go'ya gönderilecek.${stockSyncSuffix} Devam edilsin mi?`,
      confirmText: 'Gönder',
      tone: 'warning'
    });

    if (!confirmed) {
      return;
    }

    const sessionId = ++this.directDispatchSessionSeq;
    this.directDispatchAbortFlag = false;
    this.workflowPollAttempt = 0;
    this.directDispatchCompletionNotified = false;
    this.directDispatchAutoCatalogEnabled.set(autoCreateMissingCatalog);
    this.directDispatchModalFilter.set('all');
    this.directDispatchModalSearch.set('');
    this.expandedModalStoreId.set(null);
    this.directDispatchModalOpen.set(true);
    this.busyAction.set('direct-price-stock-dispatch');

    const initialStores: ITrendyolGoDirectDispatchStoreProgress[] = targetStores.map((store) => ({
      storeId: store.storeId,
      warehouseNo: store.warehouseNo,
      storeName: store.storeName,
      stage: 'queued',
      result: null,
      clientError: null,
      startedAtMs: null,
      dispatchedAtMs: null
    }));

    this.directDispatchSession.set({
      id: sessionId,
      startedAtMs: Date.now(),
      modeLabel,
      scopeDetail,
      autoCreateMissingCatalog,
      isSending: true,
      cancelRequested: false,
      currentStoreIndex: 0,
      stores: initialStores
    });

    const resultByStoreId = new Map<number, ITrendyolGoDirectStoreDispatchResultApiDto>();
    const collectedBatchIds = new Set<string>();
    const normalizedSearch = search.trim() || null;
    const normalizedSinceDate = mode === 'changed' ? sinceDate : null;
    const normalizedBarcodes = selectedBarcodes.length > 0 ? selectedBarcodes : [];
    let nextStoreIndex = 0;

    const syncResults = (): void => {
      const orderedResults = targetStores
        .map((store) => resultByStoreId.get(store.storeId))
        .filter((item): item is ITrendyolGoDirectStoreDispatchResultApiDto => !!item);
      this.syncAggregatedDirectDispatchResult(orderedResults, collectedBatchIds);
    };

    const processNextStore = async (): Promise<void> => {
      while (true) {
        if (this.componentDestroyed || this.directDispatchAbortFlag || sessionId !== this.directDispatchSessionSeq) {
          return;
        }

        const index = nextStoreIndex++;
        if (index >= targetStores.length) {
          return;
        }

        const store = targetStores[index];
        this.updateSessionStore(sessionId, index, (current) => ({
          ...current,
          stage: 'sending',
          startedAtMs: Date.now(),
          clientError: null
        }), index);

        const request: ITrendyolGoDirectPriceStockDispatchHttpRequestApiDto = {
          allStores: false,
          storeIds: [store.storeId],
          mode,
          sinceDate: normalizedSinceDate,
          search: normalizedSearch,
          barcodes: normalizedBarcodes,
          autoCreateMissingCatalog,
          syncWebProductStocks
        };

        try {
          const response = await firstValueFrom(
            this.service.dispatchTrendyolGoDirectPriceStock(request)
          );
          if (this.componentDestroyed || sessionId !== this.directDispatchSessionSeq) {
            return;
          }

          const storeResult: ITrendyolGoDirectStoreDispatchResultApiDto =
            response.storeResults[0] ?? {
              storeId: store.storeId,
              warehouseNo: store.warehouseNo,
              storeName: store.storeName,
              itemCount: 0,
              batchCount: 0,
              success: true,
              batchRequestIds: [],
              catalogBatchRequestIds: [],
              workflowStatus: 'PriceStockQueued'
            };

          resultByStoreId.set(store.storeId, storeResult);
          for (const batchId of [
            ...(storeResult.batchRequestIds || []),
            ...(storeResult.catalogBatchRequestIds || [])
          ]) {
            if (batchId) {
              collectedBatchIds.add(batchId);
            }
          }

          this.updateSessionStore(sessionId, index, (current) => ({
            ...current,
            stage: 'dispatched',
            result: storeResult,
            dispatchedAtMs: Date.now()
          }), index);

          syncResults();

          if (resultByStoreId.size === 1 || resultByStoreId.size % 3 === 0 || resultByStoreId.size === targetStores.length) {
            this.loadBatchWorkflows();
          }
        } catch (error: unknown) {
          if (this.componentDestroyed || sessionId !== this.directDispatchSessionSeq) {
            return;
          }

          const errorMessage = getErrorMessage(error, 'Subeye gonderim sirasinda baglanti hatasi olustu.');
          const failedResult: ITrendyolGoDirectStoreDispatchResultApiDto = {
            storeId: store.storeId,
            warehouseNo: store.warehouseNo,
            storeName: store.storeName,
            itemCount: 0,
            batchCount: 0,
            success: false,
            errorMessage,
            batchRequestIds: [],
            catalogBatchRequestIds: [],
            workflowStatus: 'Failed'
          };
          resultByStoreId.set(store.storeId, failedResult);

          this.updateSessionStore(sessionId, index, (current) => ({
            ...current,
            stage: 'error',
            result: failedResult,
            clientError: errorMessage,
            dispatchedAtMs: Date.now()
          }), index);

          syncResults();
        }
      }
    };

    try {
      const workerCount = Math.min(DIRECT_STORE_DISPATCH_PARALLELISM, targetStores.length);
      await Promise.all(Array.from({ length: workerCount }, () => processNextStore()));
      if (this.directDispatchAbortFlag) {
        this.markRemainingSessionStoresCancelled(sessionId, 0);
      }
    } finally {
      if (!this.componentDestroyed && sessionId === this.directDispatchSessionSeq) {
        this.directDispatchSession.update((session) =>
          session && session.id === sessionId
            ? { ...session, isSending: false }
            : session
        );
        this.busyAction.set(null);
        this.loadBatchWorkflows();
        this.emitDirectDispatchCompletionFeedback();
      }
    }
  }

  protected openDirectDispatchModal(): void {
    if (this.directDispatchSession()) {
      this.directDispatchModalOpen.set(true);
      this.loadBatchWorkflows();
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscapeKey(): void {
    if (this.activeLightboxItem()) {
      this.closeImageLightbox();
      return;
    }
    if (this.productEditTarget()) {
      this.closeProductEditModal();
      return;
    }
    if (this.claimActionModalMode()) {
      this.closeClaimDecisionModal();
      return;
    }
    if (this.orderActionModalMode()) {
      this.closeOrderActionModal();
      return;
    }
    if (this.quickMappingModalOpen()) {
      this.closeQuickMappingModal();
      return;
    }
    if (this.batchDetailModalOpen()) {
      this.closeBatchDetailModal();
      return;
    }
    if (this.directDispatchModalOpen()) {
      this.closeDirectDispatchModal();
    }
  }

  @HostListener('document:keydown.arrowleft')
  protected onArrowLeftKey(): void {
    if (this.imageLightboxItems().length > 1) {
      this.stepImageLightbox(-1);
    }
  }

  @HostListener('document:keydown.arrowright')
  protected onArrowRightKey(): void {
    if (this.imageLightboxItems().length > 1) {
      this.stepImageLightbox(1);
    }
  }

  protected openOrderImageLightbox(
    card: ITrendyolGoOrderCardView,
    clickedLine: ITrendyolGoOrderLineView,
    event?: Event
  ): void {
    event?.stopPropagation();
    if (!clickedLine.imageUrl) return;

    const items: OrderImageLightboxItem[] = card.lines
      .filter((line): line is ITrendyolGoOrderLineView & { imageUrl: string } => !!line.imageUrl)
      .map((line) => ({
        imageUrl: line.imageUrl,
        name: line.name,
        barcode: line.barcode,
        brandName: line.brandName,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        totalPrice: line.totalPrice,
        orderNumber: card.orderNumber
      }));

    if (!items.length) return;

    const clickedIdx = items.findIndex(
      (item) => item.imageUrl === clickedLine.imageUrl && item.barcode === clickedLine.barcode
    );
    this.imageLightboxItems.set(items);
    this.imageLightboxIndex.set(clickedIdx >= 0 ? clickedIdx : 0);
  }

  protected openStoreProductImageLightbox(
    clickedProduct: ITrendyolGoStoreProductView,
    event?: Event
  ): void {
    event?.stopPropagation();
    if (!clickedProduct.imageUrl) return;

    const items: OrderImageLightboxItem[] = this.storeProducts()
      .filter((prod): prod is ITrendyolGoStoreProductView & { imageUrl: string } => !!prod.imageUrl)
      .map((prod) => ({
        imageUrl: prod.imageUrl,
        name: prod.title,
        barcode: prod.barcode,
        brandName: prod.brandName,
        quantity: prod.stock !== null ? String(prod.stock) : '-',
        unitPrice: prod.sellingPrice !== null ? `${prod.sellingPrice.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL` : '-',
        totalPrice: prod.originalPrice !== null ? `Liste ${prod.originalPrice.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL` : '-',
        orderNumber: ''
      }));

    if (!items.length) return;
    const clickedIdx = items.findIndex((item) => item.barcode === clickedProduct.barcode);
    this.imageLightboxItems.set(items);
    this.imageLightboxIndex.set(clickedIdx >= 0 ? clickedIdx : 0);
  }

  protected closeImageLightbox(): void {
    this.imageLightboxItems.set([]);
    this.imageLightboxIndex.set(0);
  }

  protected stepImageLightbox(delta: number): void {
    const total = this.imageLightboxItems().length;
    if (total <= 1) return;
    this.imageLightboxIndex.update((current) => (current + delta + total) % total);
  }

  protected formatMoneyTr(value: number | null | undefined): string {
    const safe = typeof value === 'number' && Number.isFinite(value) ? value : 0;
    return `${safe.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
  }

  protected closeDirectDispatchModal(): void {
    this.directDispatchModalOpen.set(false);
  }

  protected dismissDirectDispatchSession(): void {
    this.directDispatchModalOpen.set(false);
    this.directDispatchSession.set(null);
    this.directDispatchResult.set(null);
  }

  protected removeBatchTrackingCard(batchId: string): void {
    this.priceStockBatchIds.update((ids) => ids.filter((id) => id !== batchId));
  }

  protected openBatchDetailModal(
    batchId: string,
    workflow?: ITrendyolGoBatchWorkflowApiDto | null,
    forceRefresh = false
  ): void {
    if (!batchId || !this.canDetail()) return;

    const matchedWorkflow = workflow ?? this.workflowByBatchId().get(batchId) ?? null;
    this.batchDetailBatchId.set(batchId);
    this.batchDetailWorkflow.set(matchedWorkflow);
    this.batchDetailError.set('');
    this.batchDetailSearch.set('');
    this.batchDetailModalOpen.set(true);

    const cached = this.priceStockBatchResults()[batchId];
    if (cached && !forceRefresh) {
      const failedCount = parseTrendyolGoBatchItems(cached).filter((item) => item.isFailed).length;
      this.batchDetailFilter.set(failedCount > 0 ? 'failed' : 'all');
      this.batchDetailLoading.set(false);
      return;
    }

    this.batchDetailFilter.set('all');
    this.batchDetailLoading.set(true);
    this.service.getTrendyolGoProductBatchRequest(batchId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.batchDetailLoading.set(false))
      )
      .subscribe({
        next: (result: TrendyolGoJsonDto) => {
          this.priceStockBatchResults.update((current) => ({
            ...current,
            [batchId]: result
          }));
          const failedCount = parseTrendyolGoBatchItems(result).filter((item) => item.isFailed).length;
          this.batchDetailFilter.set(failedCount > 0 ? 'failed' : 'all');
        },
        error: (error: unknown) => {
          this.batchDetailError.set(getErrorMessage(error, 'Paket sonucu Trendyol Go üzerinden alınamadı.'));
        }
      });
  }

  protected closeBatchDetailModal(): void {
    this.batchDetailModalOpen.set(false);
  }

  protected onBatchDetailSearch(event: Event): void {
    this.batchDetailSearch.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  protected async exportBatchDetailFailedToExcel(): Promise<void> {
    if (this.exportingFailedExcel()) return;
    const failedItems = this.batchDetailAllItems().filter((item) => item.isFailed);
    if (!failedItems.length) {
      this.setFeedback('info', 'Bu pakette hatalı satır bulunmuyor.');
      return;
    }

    const wf = this.batchDetailWorkflow();
    const warehouseNo = wf?.warehouseNo ?? this.selectedStore()?.warehouseNo ?? 0;
    const storeName = wf
      ? this.getStoreLabelForWarehouse(wf.warehouseNo, wf.storeId)
      : (this.selectedStore()?.storeName ?? '-');
    const batchId = this.batchDetailBatchId();

    const productLookup = new Map<string, { stockCode: string; productName: string }>();
    for (const item of this.directPreview()?.items ?? []) {
      if (item.barcode) {
        productLookup.set(item.barcode, {
          stockCode: item.stockCode || '',
          productName: item.productName || ''
        });
      }
    }
    for (const item of this.priceStockPreview()?.items ?? []) {
      if (item.barcode && !productLookup.has(item.barcode)) {
        productLookup.set(item.barcode, {
          stockCode: item.stockCode || '',
          productName: item.productName || ''
        });
      }
    }

    const rows = failedItems.map((item) => {
      const lookup = productLookup.get(item.barcode);
      return {
        warehouseNo,
        storeName,
        source: 'Trendyol Go',
        barcode: item.barcode,
        stockCode: item.stockCode !== '-' ? item.stockCode : (lookup?.stockCode || ''),
        productName: item.productName || lookup?.productName || '',
        reason: item.reasons.join(' | ') || 'Bilinmeyen hata',
        batchRequestId: batchId
      };
    });

    this.exportingFailedExcel.set(true);
    try {
      const now = new Date();
      const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
      await exportRowsToExcel({
        fileName: `trendyol-go-paket-hatalari-${batchId.slice(0, 8)}-${stamp}`,
        sheetName: 'Hatali Satirlar',
        rows,
        columns: [
          { label: 'Depo No', value: 'warehouseNo', type: 'number' },
          { label: 'Şube', value: 'storeName', type: 'text' },
          { label: 'Hata Kaynağı', value: 'source', type: 'text' },
          { label: 'Barkod', value: 'barcode', type: 'text' },
          { label: 'Stok Kodu', value: 'stockCode', type: 'text' },
          { label: 'Ürün Adı', value: 'productName', type: 'text' },
          { label: 'Hata Nedeni', value: 'reason', type: 'text' },
          { label: 'Paket (Batch ID)', value: 'batchRequestId', type: 'text' }
        ]
      });
      this.setFeedback('success', `${rows.length} hatalı satır Excel'e aktarıldı.`);
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'Excel dosyası oluşturulamadı.'));
    } finally {
      this.exportingFailedExcel.set(false);
    }
  }

  protected isBatchInProgress(rawStatus: string | null | undefined): boolean {
    const normalized = (rawStatus || '').toUpperCase();
    return normalized !== 'COMPLETED' && normalized !== 'SUCCESS' && normalized !== 'FAILED';
  }

  protected cancelDirectDispatchSession(): void {
    const session = this.directDispatchSession();
    if (!session || !session.isSending) {
      return;
    }

    this.directDispatchAbortFlag = true;
    this.markRemainingSessionStoresCancelled(session.id, 0);
  }

  protected setDirectDispatchModalFilter(filter: DirectDispatchModalFilter): void {
    this.directDispatchModalFilter.set(filter);
  }

  protected onDirectDispatchModalSearch(event: Event): void {
    const value = (event.target as HTMLInputElement | null)?.value ?? '';
    this.directDispatchModalSearch.set(value);
  }

  protected trackModalStoreRow = (_index: number, row: ITrendyolGoModalStoreRowView): number => row.storeId;

  protected toggleModalStoreExpand(storeId: number): void {
    this.expandedModalStoreId.update((current) => (current === storeId ? null : storeId));
  }

  protected inspectBatchFromModal(batchId: string): void {
    this.openBatchDetailModal(batchId);
  }

  protected async exportModalFailedRowsToExcel(targetStoreId?: number): Promise<void> {
    if (this.exportingFailedExcel()) return;

    const allRows = this.directDispatchModalRows();
    const targetRows = targetStoreId !== undefined
      ? allRows.filter((row) => row.storeId === targetStoreId)
      : allRows;

    const failedBatchIds = Array.from(
      new Set(
        targetRows.flatMap((row) => {
          const flagged = row.metrics.batches
            .filter((b) => (b.failedCount ?? 0) > 0 || b.tone === 'danger' || b.tone === 'warning')
            .map((b) => b.batchRequestId);
          if (flagged.length > 0) return flagged;
          if (row.overallCategory === 'issues' || row.metrics.failedItemCount > 0) {
            return [...row.batchRequestIds, ...row.catalogBatchRequestIds];
          }
          return [];
        })
      )
    ).filter(Boolean);

    this.exportingFailedExcel.set(true);
    try {
      const batchResults: Record<string, TrendyolGoJsonDto> = {
        ...this.priceStockBatchResults()
      };

      const missingBatchIds = failedBatchIds.filter((id) => !batchResults[id]);
      if (this.canDetail() && missingBatchIds.length > 0) {
        const chunkSize = 4;
        for (let idx = 0; idx < missingBatchIds.length; idx += chunkSize) {
          const chunk = missingBatchIds.slice(idx, idx + chunkSize);
          const fetched = await Promise.all(
            chunk.map(async (batchId) => {
              try {
                const res = await firstValueFrom(this.service.getTrendyolGoProductBatchRequest(batchId));
                return { batchId, res };
              } catch {
                return null;
              }
            })
          );
          for (const item of fetched) {
            if (item?.res) {
              batchResults[item.batchId] = item.res;
            }
          }
        }
        this.priceStockBatchResults.set(batchResults);
      }

      const productLookup = new Map<string, { stockCode: string; productName: string }>();
      for (const item of this.directPreview()?.items ?? []) {
        if (item.barcode) {
          productLookup.set(item.barcode, {
            stockCode: item.stockCode || '',
            productName: item.productName || ''
          });
        }
      }
      for (const item of this.priceStockPreview()?.items ?? []) {
        if (item.barcode && !productLookup.has(item.barcode)) {
          productLookup.set(item.barcode, {
            stockCode: item.stockCode || '',
            productName: item.productName || ''
          });
        }
      }

      const excelRows = buildTrendyolGoFailedExcelRows(targetRows, batchResults, productLookup);
      if (excelRows.length === 0) {
        this.setFeedback('info', 'Excel aktarımı için hatalı satır bulunamadı.');
        return;
      }

      const now = new Date();
      const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
      const storeSuffix = targetRows.length === 1 ? `-depo-${targetRows[0].warehouseNo}` : '';

      await exportRowsToExcel({
        fileName: `trendyol-go-hatali-satirlar${storeSuffix}-${stamp}`,
        sheetName: 'Hatali Satirlar',
        rows: excelRows,
        columns: [
          { label: 'Depo No', value: 'warehouseNo', type: 'number' },
          { label: 'Şube', value: 'storeName', type: 'text' },
          { label: 'Hata Kaynağı', value: 'source', type: 'text' },
          { label: 'Barkod', value: 'barcode', type: 'text' },
          { label: 'Stok Kodu', value: 'stockCode', type: 'text' },
          { label: 'Ürün Adı', value: 'productName', type: 'text' },
          { label: 'Hata Nedeni', value: 'reason', type: 'text' },
          { label: 'Paket (Batch ID)', value: 'batchRequestId', type: 'text' }
        ]
      });

      this.setFeedback('success', `${excelRows.length} hatalı satır Excel'e aktarıldı.`);
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'Hatalı satırlar Excel dosyasına aktarılamadı.'));
    } finally {
      this.exportingFailedExcel.set(false);
    }
  }

  private updateSessionStore(
    sessionId: number,
    index: number,
    updater: (store: ITrendyolGoDirectDispatchStoreProgress) => ITrendyolGoDirectDispatchStoreProgress,
    currentStoreIndex: number
  ): void {
    this.directDispatchSession.update((session) => {
      if (!session || session.id !== sessionId) {
        return session;
      }
      const nextStores = session.stores.slice();
      nextStores[index] = updater(nextStores[index]);
      return {
        ...session,
        currentStoreIndex,
        stores: nextStores
      };
    });
  }

  private markRemainingSessionStoresCancelled(sessionId: number, startIndex: number): void {
    this.directDispatchSession.update((session) => {
      if (!session || session.id !== sessionId) {
        return session;
      }
      const nextStores = session.stores.map((store, idx) =>
        idx >= startIndex && store.stage === 'queued'
          ? { ...store, stage: 'cancelled' as const }
          : store
      );
      return {
        ...session,
        cancelRequested: true,
        stores: nextStores
      };
    });
  }

  private syncAggregatedDirectDispatchResult(
    storeResults: readonly ITrendyolGoDirectStoreDispatchResultApiDto[],
    batchIds: ReadonlySet<string>
  ): void {
    const totalItemsDispatched = storeResults.reduce((sum, item) => sum + (item.itemCount || 0), 0);
    const totalCatalogCreated = storeResults.reduce((sum, item) => sum + (item.catalogCreatedCount || 0), 0);
    const totalStockSyncItems = storeResults.reduce((sum, item) => sum + (item.stockSyncItemCount || 0), 0);
    this.directDispatchResult.set({
      targetStoresCount: storeResults.length,
      totalItemsDispatched,
      totalCatalogCreated,
      totalStockSyncItems,
      storeResults: [...storeResults]
    });
    if (batchIds.size > 0) {
      this.priceStockBatchIds.set(Array.from(batchIds));
    }
  }

  private emitDirectDispatchCompletionFeedback(): void {
    const summary = this.directDispatchModalSummary();
    if (!summary) {
      return;
    }

    if (summary.isActive) {
      this.setFeedback('info', `${summary.headline}: ${summary.subtitle}`);
      return;
    }

    this.directDispatchCompletionNotified = true;
    this.setFeedback(
      summary.tone === 'success' ? 'success' : 'error',
      `${summary.headline}: ${summary.subtitle}`
    );
  }

  private getManualBatchSummary(batchId: string): ITrendyolGoBatchSummary | null {
    const manual = this.priceStockBatchResults()[batchId];
    return manual ? this.getBatchSummary(manual) : null;
  }

  protected shortBatchId(batchId: string): string {
    return shortTrendyolGoBatchId(batchId);
  }

  protected getBatchChipTone(batchId: string): TrendyolGoLiveTone {
    return this.batchChipToneById().get(batchId) ?? 'info';
  }

  protected getDirectStoreLiveStatus(sr: ITrendyolGoDirectStoreDispatchResultApiDto): ITrendyolGoDirectStoreLiveStatus {
    return this.directStoreLiveStatusByStoreId().get(sr.storeId) ??
      resolveTrendyolGoDirectStoreLiveStatus(sr, this.workflowByBatchId(), (id) => this.getManualBatchSummary(id));
  }

  protected trackDirectStoreResult = (_index: number, result: ITrendyolGoDirectStoreDispatchResultApiDto): number =>
    result.storeId;

  protected trackBatchId = (_index: number, batchId: string): string => batchId;

  protected isCatalogPending(result: ITrendyolGoDirectStoreDispatchResultApiDto): boolean {
    return isTrendyolGoCatalogPending(result);
  }

  protected directStoreStatusLabel(result: ITrendyolGoDirectStoreDispatchResultApiDto): string {
    return formatTrendyolGoDirectStoreStatusLabel(result);
  }

  protected loadBatchWorkflows(): void {
    if (!this.canDetail() || this.loadingBatchWorkflows()) return;

    this.loadingBatchWorkflows.set(true);
    this.service.getTrendyolGoWorkflowStatus(250)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingBatchWorkflows.set(false))
      )
      .subscribe({
        next: (status: ITrendyolGoWorkflowStatusApiDto) => {
          this.batchWorkflows.set(status.batchWorkflows ?? []);
          this.branchPosSyncTasks.set(status.branchPosSyncTasks ?? []);
          if (typeof status.branchPosPriceSyncEnabled === 'boolean') {
            this.workflowBranchPosSyncEnabled.set(status.branchPosPriceSyncEnabled);
          }
          this.lastWorkflowRefreshAtMs.set(Date.now());
          const modalSummary = this.directDispatchModalSummary();
          const summary = this.directDispatchSummary();
          if (modalSummary && !modalSummary.isActive && !this.directDispatchCompletionNotified) {
            this.directDispatchCompletionNotified = true;
            if (this.activeView() !== 'price-stock') {
              this.setFeedback(
                modalSummary.tone === 'success' ? 'success' : modalSummary.tone === 'warning' ? 'info' : 'error',
                `${modalSummary.headline}: ${modalSummary.subtitle}`
              );
            }
          } else if (!modalSummary && summary && !summary.isPending && !this.directDispatchCompletionNotified) {
            this.directDispatchCompletionNotified = true;
            this.setFeedback(
              summary.tone === 'success' ? 'success' : 'error',
              `${summary.title}: ${summary.subtitle}`
            );
          }
          this.scheduleBatchWorkflowPolling();
        },
        error: () => this.scheduleBatchWorkflowPolling()
      });
  }

  protected batchWorkflowLabel(item: ITrendyolGoBatchWorkflowApiDto): string {
    return formatTrendyolGoBatchWorkflowLabel(item);
  }

  protected batchWorkflowKindLabel(item: ITrendyolGoBatchWorkflowApiDto): string {
    return formatTrendyolGoBatchWorkflowKindLabel(item);
  }

  protected openWorkflowsWithFilter(filter: TrendyolGoWorkflowFilter): void {
    this.workflowFilter.set(filter);
    this.activeView.set('workflows');
  }

  protected formatBranchPosErrorSummary(error: string | null | undefined): string {
    return formatTrendyolGoBranchErrorSummary(error);
  }

  protected onWorkflowSearch(event: Event): void {
    this.workflowSearch.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  protected getWorkflowRowKey(item: ITrendyolGoBatchWorkflowApiDto, index: number): string {
    return `${item.batchRequestId || item.id || index}-${item.warehouseNo}`;
  }

  protected toggleWorkflowExpand(key: string): void {
    this.expandedWorkflowKey.update((current) => (current === key ? null : key));
  }

  protected getWorkflowSummaryView(item: ITrendyolGoBatchWorkflowApiDto): ITrendyolGoWorkflowSummaryView {
    return parseTrendyolGoWorkflowSummary(item);
  }

  protected getStoreLabelForWarehouse(warehouseNo: number, storeId?: number): string {
    const matched = this.stores().find(
      (s) => (storeId && s.storeId === storeId) || s.warehouseNo === warehouseNo
    );
    return matched ? `${matched.storeName} (Depo ${warehouseNo})` : `Depo ${warehouseNo}`;
  }

  protected getPriceDelta(item: ITrendyolGoPriceStockPreviewItemApiDto): number | null {
    return calculateTrendyolGoPriceDelta(item);
  }

  protected getStockDelta(item: ITrendyolGoPriceStockPreviewItemApiDto): number | null {
    return calculateTrendyolGoStockDelta(item);
  }

  private scheduleBatchWorkflowPolling(): void {
    if (this.workflowPollTimer !== undefined) {
      window.clearTimeout(this.workflowPollTimer);
      this.workflowPollTimer = undefined;
    }

    const modalActive = this.directDispatchModalSummary()?.isActive ?? false;
    if (this.activeTrackingCount() === 0 && !modalActive) {
      this.workflowPollAttempt = 0;
      return;
    }

    const visibleDelay = this.directDispatchModalOpen() && modalActive
      ? Math.min(8_000, 4_000 + this.workflowPollAttempt * 1_000)
      : Math.min(15_000, 5_000 + this.workflowPollAttempt * 2_500);
    const delay = document.hidden ? 30_000 : visibleDelay;
    this.workflowPollAttempt++;
    this.workflowPollTimer = window.setTimeout(() => {
      this.workflowPollTimer = undefined;
      this.loadBatchWorkflows();
    }, delay);
  }

  protected trackBranchPosTask = (_index: number, task: ITrendyolGoBranchPosSyncTaskApiDto): string => task.id;

  private invalidateDirectPreview(): void {
    this.directPreviewRequestId++;
    this.loadingDirectPreview.set(false);
    this.directPreview.set(null);
    this.directPreviewPage.set(0);
    this.selectedDirectBarcodes.set(new Set());
    this.directDispatchResult.set(null);
    this.directDispatchAutoCatalogEnabled.set(false);
  }

  protected loadCatalogSyncPreview(): void {
    if (this.catalogPreviewPollTimer !== undefined) {
      window.clearTimeout(this.catalogPreviewPollTimer);
      this.catalogPreviewPollTimer = undefined;
    }
    const storeId = this.selectedStoreId();
    if (!storeId || !this.canList() || this.catalogSyncForm.invalid) {
      this.setFeedback('error', 'Katalog aktarim onizlemesi icin magaza secin.');
      return;
    }

    const { view, search } = this.catalogSyncForm.getRawValue();
    this.loadingCatalogSync.set(true);
    this.service.getTrendyolGoCatalogPreview(storeId, view, 0, search)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingCatalogSync.set(false))
      )
      .subscribe({
        next: (preview: TrendyolGoCatalogPreviewDto) => {
          if (this.selectedStoreId() !== storeId) return;
          this.catalogSyncPreview.set(preview);
          this.catalogPreviewPage.set(0);
          this.keepSelectableCatalogBarcodes(preview);
          if (preview.snapshotStatus === 'Preparing' && this.catalogPreviewPollAttempt < 20) {
            this.catalogPreviewPollAttempt++;
            this.setFeedback('info', 'Trendyol mağaza kataloğu hazırlanıyor. Ekran otomatik yenilenecek.');
            this.catalogPreviewPollTimer = window.setTimeout(() => {
              this.catalogPreviewPollTimer = undefined;
              this.loadCatalogSyncPreview();
            }, 2000);
          } else {
            this.catalogPreviewPollAttempt = 0;
            if (preview.snapshotStatus === 'Failed') {
              this.setFeedback('error', preview.refreshError || 'Trendyol mağaza kataloğu hazırlanamadı. Bağlantı kontrolünü çalıştırın.');
            }
          }
        },
        error: (error: unknown) => {
          this.catalogPreviewPollAttempt = 0;
          this.setFeedback('error', getErrorMessage(error, 'Katalog aktarim onizlemesi alinamadi.'));
        }
      });
  }

  protected toggleCatalogItem(item: ITrendyolGoCatalogPreviewItemApiDto): void {
    if (item.status === 'MappingRequired' && item.stockCode) {
      this.toggleCatalogMappingItem(item);
      return;
    }
    if (item.status !== 'Ready' || !item.barcode) return;
    const next = new Set(this.selectedCatalogBarcodes());
    if (next.has(item.barcode)) next.delete(item.barcode);
    else next.add(item.barcode);
    this.selectedCatalogBarcodes.set(next);
  }

  protected isCatalogItemSelected(item: ITrendyolGoCatalogPreviewItemApiDto): boolean {
    if (item.status === 'MappingRequired' && item.stockCode) {
      return this.selectedCatalogMappingStockCodes().has(item.stockCode);
    }
    return item.status === 'Ready' && !!item.barcode && this.selectedCatalogBarcodes().has(item.barcode);
  }

  protected toggleCatalogMappingItem(item: ITrendyolGoCatalogPreviewItemApiDto): void {
    const stockCode = item.stockCode?.trim();
    if (!stockCode) return;
    const next = new Set(this.selectedCatalogMappingStockCodes());
    if (next.has(stockCode)) next.delete(stockCode);
    else next.add(stockCode);
    this.selectedCatalogMappingStockCodes.set(next);
  }

  protected toggleAllCatalogMappingItems(): void {
    const items = this.catalogMappingRequiredItems();
    const allSelected = items.length > 0 && items.every(
      (item) => !!item.stockCode && this.selectedCatalogMappingStockCodes().has(item.stockCode)
    );
    this.selectedCatalogMappingStockCodes.set(
      allSelected
        ? new Set()
        : new Set(items.map((item) => item.stockCode!).filter(Boolean))
    );
  }

  protected openCatalogIssuesForStore(storeId?: number | null): void {
    this.closeDirectDispatchModal();
    if (storeId && this.selectedStoreId() !== storeId) {
      this.selectedStoreId.set(storeId);
      this.filterForm.controls.storeId.setValue(storeId, { emitEvent: false });
      this.invalidateCatalogSyncPreview();
    }
    this.activeView.set('catalog-sync');
    this.catalogSyncForm.patchValue({ view: 'issues' }, { emitEvent: false });
    this.loadCatalogSyncPreview();
  }

  protected openQuickMappingModal(items: readonly ITrendyolGoCatalogPreviewItemApiDto[]): void {
    const targets = items.filter((item) => !!item.stockCode);
    if (!targets.length) return;

    this.quickMappingTargets.set(targets);
    this.quickMappingSavedBrands.set({});
    this.quickMappingSavedCategories.set({});
    this.quickMappingDirty.set(false);
    this.quickMappingBrandResults.set([]);
    this.quickMappingSelectedBrand.set(null);
    this.quickMappingSelectedCategoryId.set(null);

    const brandGroups = this.quickMappingBrandGroups();
    const categoryGroups = this.quickMappingCategoryGroups();
    const firstBrand = brandGroups.find((group) => !group.alreadyMappedBrandId) ?? brandGroups[0] ?? null;
    const firstCategory = categoryGroups.find((group) => !group.alreadyMappedCategoryId) ?? categoryGroups[0] ?? null;

    this.quickMappingActiveBrandCode.set(firstBrand?.code ?? null);
    this.quickMappingActiveCategoryKey.set(firstCategory?.key ?? null);

    if (firstBrand) {
      this.quickMappingBrandSearch.set(firstBrand.name || firstBrand.code);
    } else {
      this.quickMappingBrandSearch.set('');
    }

    if (firstCategory) {
      this.quickMappingCategoryMode.set(firstCategory.mikroCategoryCode ? 'categoryRule' : 'productOverride');
      this.quickMappingCategorySearch.set('');
    } else {
      this.quickMappingCategoryMode.set('categoryRule');
      this.quickMappingCategorySearch.set('');
    }

    if (this.quickMappingPendingBrandCount() > 0) {
      this.quickMappingActiveTab.set('brands');
    } else if (this.quickMappingPendingCategoryCount() > 0) {
      this.quickMappingActiveTab.set('categories');
    } else if (brandGroups.length > 0) {
      this.quickMappingActiveTab.set('brands');
    } else if (categoryGroups.length > 0) {
      this.quickMappingActiveTab.set('categories');
    } else {
      this.quickMappingActiveTab.set('missing-mikro');
    }

    this.quickMappingModalOpen.set(true);

    if (!this.managementOverview()) {
      this.loadManagement();
    }

    if (this.quickMappingActiveTab() === 'brands' && firstBrand) {
      this.searchQuickMappingBrands();
    }
  }

  protected openSelectedQuickMappingModal(): void {
    const selected = this.catalogMappingRequiredItems().filter(
      (item) => !!item.stockCode && this.selectedCatalogMappingStockCodes().has(item.stockCode)
    );
    if (!selected.length) return;
    this.openQuickMappingModal(selected);
  }

  protected closeQuickMappingModal(): void {
    if (this.quickMappingSaving()) return;
    const hadChanges = this.quickMappingDirty();
    const savedCounts = this.quickMappingSavedCounts();

    this.quickMappingBrandSearchSeq++;
    this.quickMappingBrandSearching.set(false);

    this.quickMappingModalOpen.set(false);
    this.quickMappingTargets.set([]);
    this.quickMappingActiveBrandCode.set(null);
    this.quickMappingActiveCategoryKey.set(null);
    this.quickMappingSavedBrands.set({});
    this.quickMappingSavedCategories.set({});
    this.quickMappingDirty.set(false);
    this.quickMappingBrandResults.set([]);
    this.quickMappingSelectedBrand.set(null);
    this.quickMappingSelectedCategoryId.set(null);

    if (hadChanges) {
      const parts: string[] = [];
      if (savedCounts.brands > 0) parts.push(`${savedCounts.brands} marka eşlemesi`);
      if (savedCounts.categories > 0) parts.push(`${savedCounts.categories} kategori eşlemesi`);
      this.selectedCatalogMappingStockCodes.set(new Set());
      if (parts.length > 0) {
        this.setFeedback('success', `${parts.join(' ve ')} kaydedildi. Katalog önizlemesi yenileniyor.`);
      }
      this.loadManagement();
      this.loadCatalogSyncPreview();
    }
  }

  protected setQuickMappingTab(tab: 'brands' | 'categories' | 'missing-mikro'): void {
    this.quickMappingActiveTab.set(tab);
    if (tab === 'brands') {
      const active = this.quickMappingActiveBrandGroup();
      if (active && this.quickMappingBrandResults().length === 0 && !this.quickMappingBrandSearching()) {
        this.quickMappingBrandSearch.set(active.name || active.code);
        void this.searchQuickMappingBrands();
      }
    } else if (tab === 'categories') {
      this.quickMappingCategorySearch.set('');
    }
  }

  protected selectQuickMappingBrandGroup(code: string): void {
    const group = this.quickMappingBrandGroups().find((item) => item.code === code);
    if (!group) return;
    this.quickMappingActiveBrandCode.set(code);
    this.quickMappingSelectedBrand.set(group.saved);
    this.quickMappingBrandResults.set([]);
    this.quickMappingBrandSearch.set(group.name || group.code);
    void this.searchQuickMappingBrands();
  }

  protected selectQuickMappingCategoryGroup(key: string): void {
    const group = this.quickMappingCategoryGroups().find((item) => item.key === key);
    if (!group) return;
    this.quickMappingActiveCategoryKey.set(key);
    this.quickMappingSelectedCategoryId.set(group.saved?.categoryId ?? null);
    this.quickMappingCategoryMode.set(group.mikroCategoryCode ? 'categoryRule' : 'productOverride');
    this.quickMappingCategorySearch.set('');
  }

  protected quickSearchFallbackBrand(term: string): void {
    this.quickMappingBrandSearch.set(term);
    void this.searchQuickMappingBrands();
  }

  private quickMappingBrandSearchSeq = 0;

  protected async searchQuickMappingBrands(): Promise<void> {
    const term = this.quickMappingBrandSearch().trim();
    if (!term) return;

    const seq = ++this.quickMappingBrandSearchSeq;
    this.quickMappingBrandSearching.set(true);
    try {
      // Turkce/ASCII ve parcali marka yedekleri API'de tek merkezden uygulanir.
      const response = await firstValueFrom(
        this.service.getTrendyolGoBrands({ page: 0, size: 30, name: term })
      );
      const found = this.parseTrendyolBrandOptions(response);

      if (seq !== this.quickMappingBrandSearchSeq) return;
      this.quickMappingBrandResults.set(found);

      if (found.length > 0 && !this.quickMappingSelectedBrand()) {
        const active = this.quickMappingActiveBrandGroup();
        const ranked = rankTrendyolGoBrandMatches(active ? active.name || active.code : term, found);
        if (ranked.length === 1 || (ranked.length > 0 && ranked[0].score >= 95)) {
          this.quickMappingSelectedBrand.set({ id: ranked[0].id, name: ranked[0].name });
        }
      }
    } catch (error: unknown) {
      if (seq !== this.quickMappingBrandSearchSeq) return;
      this.quickMappingBrandResults.set([]);
      this.setFeedback('error', getErrorMessage(error, 'Trendyol markaları sorgulanamadı.'));
    } finally {
      if (seq === this.quickMappingBrandSearchSeq) {
        this.quickMappingBrandSearching.set(false);
      }
    }
  }

  protected selectQuickMappingBrand(brand: { id: number; name: string }): void {
    this.quickMappingSelectedBrand.set(brand);
  }

  protected clearQuickMappingBrand(): void {
    this.quickMappingSelectedBrand.set(null);
  }

  protected selectQuickMappingCategory(categoryId: number): void {
    this.quickMappingSelectedCategoryId.set(categoryId);
  }

  protected async searchManagementBrands(): Promise<void> {
    const term = this.managementBrandSearchQuery().trim();
    if (!term || this.managementBrandSearching()) return;

    this.managementBrandSearching.set(true);
    try {
      const response = await firstValueFrom(
        this.service.getTrendyolGoBrands({ page: 0, size: 30, name: term })
      );
      const found = this.parseTrendyolBrandOptions(response);
      this.managementBrandSearchResults.set(found);
    } catch (error: unknown) {
      this.managementBrandSearchResults.set([]);
      this.setFeedback('error', getErrorMessage(error, 'Trendyol markaları sorgulanamadı.'));
    } finally {
      this.managementBrandSearching.set(false);
    }
  }

  protected pickManagementBrand(brand: { id: number; name: string }): void {
    this.managementBrandMappingForm.patchValue({
      trendyolBrandId: brand.id,
      trendyolBrandName: brand.name
    });
  }

  protected async saveActiveQuickMappingBrand(): Promise<void> {
    if (!this.canUpdate() || this.quickMappingSaving()) return;
    const activeGroup = this.quickMappingActiveBrandGroup();
    const selectedBrand = this.quickMappingSelectedBrand();
    if (!activeGroup || !selectedBrand) return;

    this.quickMappingSaving.set(true);
    try {
      await firstValueFrom(this.service.upsertTrendyolGoBrandMapping({
        mikroBrandCode: activeGroup.code,
        trendyolBrandId: selectedBrand.id,
        trendyolBrandName: selectedBrand.name
      }));

      this.quickMappingSavedBrands.update((current) => ({
        ...current,
        [activeGroup.code]: selectedBrand
      }));
      this.quickMappingDirty.set(true);

      const nextPending = this.quickMappingBrandGroups().find(
        (group) => group.code !== activeGroup.code && !group.saved && !group.alreadyMappedBrandId
      );
      if (nextPending) {
        this.selectQuickMappingBrandGroup(nextPending.code);
      } else if (this.quickMappingPendingCategoryCount() > 0) {
        const nextCat = this.quickMappingCategoryGroups().find(
          (group) => !group.saved && !group.alreadyMappedCategoryId
        );
        this.quickMappingActiveTab.set('categories');
        if (nextCat) {
          this.selectQuickMappingCategoryGroup(nextCat.key);
        }
      }
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'Marka eşlemesi kaydedilemedi.'));
    } finally {
      this.quickMappingSaving.set(false);
    }
  }

  protected async saveActiveQuickMappingCategory(): Promise<void> {
    if (!this.canUpdate() || this.quickMappingSaving()) return;
    const activeGroup = this.quickMappingActiveCategoryGroup();
    const selectedCategory = this.quickMappingSelectedCategory();
    const mode = this.quickMappingCategoryMode();
    if (!activeGroup || !selectedCategory) return;

    this.quickMappingSaving.set(true);
    try {
      let scopeLabel = 'Kategori Kuralı';
      if (mode === 'categoryRule' && activeGroup.mikroCategoryCode) {
        await firstValueFrom(this.service.upsertTrendyolGoCategoryMapping({
          mikroCategoryCode: activeGroup.mikroCategoryCode,
          mikroMainGroupCode: activeGroup.mikroMainGroupCode,
          categoryId: selectedCategory.categoryId
        }));
      } else {
        await firstValueFrom(this.service.upsertTrendyolGoProductCategoryOverrides({
          stockCodes: activeGroup.stockCodes,
          categoryId: selectedCategory.categoryId
        }));
        scopeLabel = `${activeGroup.stockCodes.length} Ürün İstisnası`;
      }

      this.quickMappingSavedCategories.update((current) => ({
        ...current,
        [activeGroup.key]: {
          categoryId: selectedCategory.categoryId,
          path: selectedCategory.path,
          scopeLabel
        }
      }));
      this.quickMappingDirty.set(true);

      const nextPending = this.quickMappingCategoryGroups().find(
        (group) => group.key !== activeGroup.key && !group.saved && !group.alreadyMappedCategoryId
      );
      if (nextPending) {
        this.selectQuickMappingCategoryGroup(nextPending.key);
      }
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'Kategori eşlemesi kaydedilemedi.'));
    } finally {
      this.quickMappingSaving.set(false);
    }
  }

  private parseTrendyolBrandOptions(response: TrendyolGoJsonDto): { id: number; name: string }[] {
    const rawList: unknown[] = Array.isArray(response)
      ? response
      : this.isRecord(response)
        ? (Array.isArray(response['brands'])
            ? response['brands']
            : Array.isArray(response['content'])
              ? response['content']
              : Array.isArray(response['items'])
                ? response['items']
                : [])
        : [];
    const seen = new Set<number>();
    const results: { id: number; name: string }[] = [];
    for (const entry of rawList) {
      if (!this.isRecord(entry)) continue;
      const id = Number(entry['id'] ?? entry['brandId']);
      const name = String(entry['name'] ?? entry['brandName'] ?? '').trim();
      if (!Number.isFinite(id) || id <= 0 || !name || seen.has(id)) continue;
      seen.add(id);
      results.push({ id, name });
    }
    return results;
  }

  protected toggleAllCatalogReadyItems(): void {
    const ready = this.catalogReadyItems();
    const allSelected = ready.length > 0 && ready.every((item) =>
      this.selectedCatalogBarcodes().has(item.barcode)
    );
    this.selectedCatalogBarcodes.set(
      allSelected ? new Set() : new Set(ready.map((item) => item.barcode))
    );
  }

  protected async dispatchCatalog(sendAll: boolean): Promise<void> {
    const preview = this.catalogSyncPreview();
    const barcodes = Array.from(new Set(this.catalogReadyItems()
      .filter((item) => this.selectedCatalogBarcodes().has(item.barcode))
      .map((item) => item.barcode)));

    if (!this.canUpdate() || !this.canDispatchCatalog() || !preview ||
      (!sendAll && !barcodes.length) || this.busyAction()) {
      return;
    }

    if (preview.storeId !== this.selectedStoreId()) {
      this.invalidateCatalogSyncPreview();
      this.setFeedback('error', 'Magaza degisti. Katalog onizlemesini yeniden alin.');
      return;
    }

    const previewHash = preview.previewHash?.trim();
    if (!previewHash) {
      this.invalidateCatalogSyncPreview();
      this.setFeedback('error', 'Katalog onizlemesi gecersiz. Onizlemeyi yeniden alin.');
      return;
    }

    const dispatchCount = sendAll ? preview.readyCount : barcodes.length;
    const confirmed = await this.confirmDialog.confirm({
      title: 'Yeni ürünler Trendyol Go kataloğuna gönderilsin mi?',
      message: `${preview.storeName || this.selectedStore()?.storeName || 'Seçili mağaza'}: ${dispatchCount} yeni ürün kataloğa gönderilecek.`,
      confirmText: 'Gönder',
      tone: 'warning'
    });
    if (!confirmed || this.catalogSyncPreview() !== preview) return;

    this.busyAction.set('catalog-sync-dispatch');
    this.service.dispatchTrendyolGoCatalog({
      storeId: preview.storeId,
      previewHash,
      sendAll,
      barcodes: sendAll ? [] : barcodes
    })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busyAction.set(null)))
      .subscribe({
        next: (result: TrendyolGoCatalogDispatchDto) => {
          const batchIds = this.extractBatchIds(result.upstreamResponses);
          this.catalogBatchIds.set(batchIds);
          this.catalogBatchResults.set({});
          this.invalidateCatalogSyncPreview();
          const sentCount = result.sentCount ?? dispatchCount;
          const nextStep = result.nextStep?.trim();
          this.setFeedback('success', batchIds.length
            ? `${sentCount} ürün katalog aktarımına alındı. ${batchIds.length} işlem sonucunu kontrol edin.${nextStep ? ` ${nextStep}` : ''}`
            : `${sentCount} ürün katalog aktarımına alındı.${nextStep ? ` ${nextStep}` : ''}`);
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 409) {
            this.invalidateCatalogSyncPreview();
            this.setFeedback('error', 'Katalog verisi değişti. Yeni önizleme alıp seçimi tekrarlayın.');
            return;
          }
          this.setFeedback('error', getErrorMessage(error, 'Katalog ürünleri gönderilemedi.'));
        }
      });
  }

  protected checkCatalogBatch(batchId: string): void {
    if (!batchId || !this.canDetail() || this.busyAction()) return;
    this.busyAction.set(`batch-query-${batchId}`);
    this.service.getTrendyolGoProductBatchRequest(batchId)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busyAction.set(null)))
      .subscribe({
        next: (result: TrendyolGoJsonDto) => this.catalogBatchResults.update((current) => ({
          ...current,
          [batchId]: result
        })),
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Katalog işlem sonucu alınamadı.'))
      });
  }

  private invalidatePriceStockPreview(): void {
    this.previewRequestId++;
    this.clearPriceStockPolling();
    this.priceStockPreview.set(null);
    this.selectedBarcodes.set(new Set());
    this.loadingPriceStock.set(false);
  }

  private invalidateCatalogSyncPreview(): void {
    if (this.catalogPreviewPollTimer !== undefined) {
      window.clearTimeout(this.catalogPreviewPollTimer);
      this.catalogPreviewPollTimer = undefined;
    }
    this.catalogPreviewPollAttempt = 0;
    this.catalogSyncPreview.set(null);
    this.catalogPreviewPage.set(0);
    this.selectedCatalogBarcodes.set(new Set());
    this.loadingCatalogSync.set(false);
  }

  private keepSelectableBarcodes(preview: TrendyolGoPriceStockPreviewDto): void {
    const selectable = new Set(preview.items
      .filter((item) => item.status === 'Ready' && !!item.barcode)
      .map((item) => item.barcode));
    this.selectedBarcodes.update((current) => new Set([...current].filter((barcode) => selectable.has(barcode))));
  }

  private keepSelectableCatalogBarcodes(preview: TrendyolGoCatalogPreviewDto): void {
    const selectable = new Set((preview.items ?? [])
      .filter((item) => item.status === 'Ready' && !!item.barcode)
      .map((item) => item.barcode as string));
    this.selectedCatalogBarcodes.update((current) =>
      new Set([...current].filter((barcode) => selectable.has(barcode)))
    );
    const mappable = new Set((preview.items ?? [])
      .filter((item) => item.status === 'MappingRequired' && !!item.stockCode)
      .map((item) => item.stockCode as string));
    this.selectedCatalogMappingStockCodes.update((current) =>
      new Set([...current].filter((stockCode) => mappable.has(stockCode)))
    );
  }

  private schedulePriceStockPolling(preview: TrendyolGoPriceStockPreviewDto): void {
    this.clearPriceStockPolling();
    if (preview.snapshotStatus !== 'Preparing' && preview.snapshotStatus !== 'Refreshing') return;

    const requestId = this.previewRequestId;
    this.priceStockPollTimer = window.setTimeout(() => {
      if (requestId === this.previewRequestId) this.loadPriceStockPreview(true);
    }, 3_000);
  }

  private clearPriceStockPolling(): void {
    if (this.priceStockPollTimer !== undefined) {
      window.clearTimeout(this.priceStockPollTimer);
      this.priceStockPollTimer = undefined;
    }
  }

  private extractBatchIds(responses: readonly JsonRecord[] | null | undefined): string[] {
    return extractTrendyolGoBatchIds(responses);
  }

  protected async submitPackageAction(): Promise<void> {
    const value = this.packageForm.getRawValue();
    const packageIds = splitTrendyolGoIdentifiers(value.packageIds);
    if (!packageIds.length) {
      this.setFeedback('error', 'En az bir paket kimligi girin.');
      return;
    }

    if (value.action === 'read') {
      this.executeOperation('package-read', this.service.getTrendyolGoPackagesByIds(packageIds), 'Paketler yeniden okundu.');
      return;
    }

    if (!this.canUpdate()) {
      return;
    }

    if (packageIds.length !== 1) {
      this.setFeedback('error', 'Durum degistiren paket islemleri tek paketle yapilir.');
      return;
    }

    const packageId = packageIds[0];
    const confirmed = await this.confirmDialog.confirm({
      title: 'Dis sistem islemi onayi',
      message: `${packageId} paketi icin ${this.getPackageActionLabel(value.action)} islemi uygulanacak.`,
      confirmText: 'Devam Et',
      tone: 'warning'
    });
    if (!confirmed) {
      return;
    }

    const request$ = this.resolvePackageRequest(value.action, packageId, value.body);
    if (!request$) {
      return;
    }
    this.executeOperation(`package:${packageId}`, request$, 'Paket islemi tamamlandi. Yeni paket kimligi olusmus olabilecegi icin paketi yeniden okuyun.');
  }

  protected async submitClaimAction(): Promise<void> {
    const value = this.claimForm.getRawValue();
    if (value.action === 'read') {
      this.executeOperation(
        'claims-read',
        this.service.getTrendyolGoClaims({ claimItemStatus: value.claimItemStatus.trim() || null, page: 0, size: 50 }),
        'Iade kayitlari alindi.'
      );
      return;
    }

    const claimId = value.claimId.trim();
    if (!claimId) {
      this.setFeedback('error', 'İade numarası gerekli.');
      return;
    }

    if (value.action === 'objectionable') {
      this.executeOperation('claim-items', this.service.getTrendyolGoObjectionableClaimItems(claimId), 'Itiraz edilebilir kalemler alindi.');
      return;
    }

    if (!this.canUpdate()) {
      return;
    }
    const body = this.parseJsonBody(value.body);
    if (!body) {
      return;
    }
    const confirmed = await this.confirmDialog.confirm({
      title: 'Iade islemi onayi',
      message: `${claimId} iade kaydi icin ${this.getClaimActionLabel(value.action)} islemi uygulanacak.`,
      confirmText: 'Devam Et',
      tone: 'warning'
    });
    if (!confirmed) {
      return;
    }
    const request$ = value.action === 'objections'
      ? this.service.createTrendyolGoClaimObjections(claimId, body)
      : this.service.updateTrendyolGoClaim(claimId, value.action, body);
    this.executeOperation(`claim:${claimId}`, request$, 'Iade islemi tamamlandi.');
  }

  protected getOrderNumber(order: JsonRecord): string {
    return getTrendyolGoOrderNumber(order);
  }

  protected getPackageId(order: JsonRecord): string {
    return getTrendyolGoPackageId(order);
  }

  protected getOrderId(order: JsonRecord): string {
    return getTrendyolGoOrderId(order);
  }

  protected getOrderStatus(order: JsonRecord): string {
    return getTrendyolGoOrderStatus(order);
  }

  protected getOrderStatusLabel(rawStatus: string): string {
    return getTrendyolGoOrderStatusLabel(rawStatus);
  }

  protected getEnvironmentLabel(env: string | null | undefined): string {
    return formatTrendyolGoEnvironmentLabel(env);
  }

  protected getPreviewItemStatusLabel(status: string | null | undefined): string {
    return formatTrendyolGoPreviewItemStatusLabel(status);
  }

  protected getSnapshotStatusLabel(status: string | null | undefined): string {
    return formatTrendyolGoSnapshotStatusLabel(status);
  }

  protected getSettingSourceLabel(source: string | null | undefined): string {
    return formatTrendyolGoSettingSourceLabel(source);
  }

  protected getBatchRequestTypeLabel(type: string | null | undefined): string {
    return formatTrendyolGoBatchRequestTypeLabel(type);
  }

  protected getOrderStatusTone(rawStatus: string): 'info' | 'warning' | 'success' | 'danger' | 'neutral' {
    return getTrendyolGoOrderStatusTone(rawStatus);
  }

  protected getCustomerName(order: JsonRecord): string {
    return getTrendyolGoCustomerName(order);
  }

  protected getOrderItemCount(order: JsonRecord): number {
    return extractTrendyolGoOrderLines(order).length;
  }

  protected getOrderDate(order: JsonRecord): string {
    return getTrendyolGoOrderDate(order);
  }

  protected getOrderAmount(order: JsonRecord): string {
    return getTrendyolGoOrderAmount(order);
  }

  protected isBusy(prefix: string, order: JsonRecord): boolean {
    const packageId = this.getPackageId(order);
    const orderId = this.getOrderId(order);
    return this.busyAction() === `${prefix}:${prefix === 'limits' ? orderId : packageId}`;
  }

  protected trackByStore = (_index: number, store: TrendyolGoStoreMappingDto): number => store.storeId;
  protected trackByOrder = (index: number, order: JsonRecord): string =>
    this.getPackageId(order) || this.getOrderId(order) || this.getOrderNumber(order) || `${index}`;

  private extractOrderLinesFromRecord(record: JsonRecord): ITrendyolGoOrderLineView[] {
    return extractTrendyolGoOrderLines(record);
  }

  private runUpdateAction(
    actionKey: string,
    request$: Observable<TrendyolGoJsonDto | null>,
    successMessage: string
  ): void {
    this.busyAction.set(actionKey);
    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyAction.set(null))
      )
      .subscribe({
        next: () => {
          this.setFeedback('success', successMessage);
          this.loadOrders(false);
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Trendyol Go islemi tamamlanamadi.'))
      });
  }

  private executeOperation(
    actionKey: string,
    request$: Observable<TrendyolGoJsonDto | null>,
    successMessage: string
  ): void {
    this.busyAction.set(actionKey);
    request$
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busyAction.set(null)))
      .subscribe({
        next: (response: TrendyolGoJsonDto | null) => {
          this.operationResponse.set(response);
          this.setFeedback('success', successMessage);
        },
        error: (error: unknown) => this.setFeedback('error', getErrorMessage(error, 'Trendyol Go islemi tamamlanamadi.'))
      });
  }

  private resolveProductBatchRequest(
    action: ProductBatchAction,
    request: ITrendyolGoBatchItemsRequestApiDto
  ): Observable<TrendyolGoJsonDto | null> {
    switch (action) {
      case 'create': return this.service.createTrendyolGoProducts(request);
      case 'update': return this.service.updateTrendyolGoProducts(request);
      case 'price-and-inventory': return this.service.updateTrendyolGoProductPriceAndInventory(request);
      case 'sale-on': return this.service.setTrendyolGoProductsSaleState('on', request);
      case 'sale-off': return this.service.setTrendyolGoProductsSaleState('off', request);
      case 'seller-attributes': return this.service.updateTrendyolGoProductSellerAttributes(request);
    }
  }

  private resolvePackageRequest(
    action: Exclude<PackageAction, 'read'>,
    packageId: string,
    rawBody: string
  ): Observable<TrendyolGoJsonDto | null> | null {
    if (action === 'manual-shipped' || action === 'manual-delivered') {
      return this.service.markTrendyolGoPackageManualState(packageId, action === 'manual-shipped' ? 'shipped' : 'delivered');
    }
    const body = this.parseJsonBody(rawBody);
    if (!body) {
      return null;
    }
    if (action === 'unsupplied') return this.service.markTrendyolGoPackageUnsupplied(packageId, body);
    if (action === 'alternative') return this.service.markTrendyolGoPackageAlternative(packageId, body);
    const invoiceLink = String(body['invoiceLink'] ?? '').trim();
    const shipmentPackageId = Number(body['shipmentPackageId'] ?? packageId);
    if (!invoiceLink || !Number.isSafeInteger(shipmentPackageId) || shipmentPackageId <= 0) {
      this.setFeedback('error', 'Fatura bağlantısı ve geçerli paket numarası gerekli.');
      return null;
    }
    return this.service.createTrendyolGoInvoiceLink({ invoiceLink, shipmentPackageId });
  }

  private parseBatchRequest(rawValue: string): ITrendyolGoBatchItemsRequestApiDto | null {
    const body = this.parseJsonBody(rawValue);
    const items = body?.['items'];
    if (!Array.isArray(items) || items.length < 1 || items.length > 1000 || !items.every((item) => this.isRecord(item))) {
      this.setFeedback('error', 'İstek içeriği 1 ile 1000 arasında ürün kaydı içermelidir.');
      return null;
    }
    return { items };
  }

  private parseJsonBody(rawValue: string): JsonRecord | null {
    try {
      const body: unknown = JSON.parse(rawValue);
      if (!this.isRecord(body)) throw new Error('Geçersiz biçim');
      return body;
    } catch {
      this.setFeedback('error', 'Geçerli bir istek içeriği girin.');
      return null;
    }
  }

  private getPackageActionLabel(action: Exclude<PackageAction, 'read'>): string {
    return ({ unsupplied: 'tedarik edememe', alternative: 'alternatif urun', 'manual-shipped': 'manuel sevk', 'manual-delivered': 'manuel teslimat', 'invoice-link': 'fatura linki' } as const)[action];
  }

  private getClaimActionLabel(action: Exclude<ClaimAction, 'read' | 'objectionable'>): string {
    return ({ accept: 'kabul', reject: 'red', objections: 'itiraz' } as const)[action];
  }

  private extractRows(response: TrendyolGoJsonDto | null): JsonRecord[] {
    return extractTrendyolGoRows(response);
  }

  private getNumericValue(record: JsonRecord | TrendyolGoJsonDto, ...paths: string[]): number | null {
    return getTrendyolGoNumericValue(record, ...paths);
  }

  private isRecord(value: unknown): value is JsonRecord {
    return isTrendyolGoRecord(value);
  }

  private toTimestamp(value: string, endOfDay: boolean): number | null {
    return toTrendyolGoTimestamp(value, endOfDay);
  }

  private hasPermission(action: 'list' | 'detail' | 'update'): boolean {
    const user = this.authService.currentUser();
    const permissionCode = `${PERMISSION_PREFIX}.${action}`;
    const permissionKeys = [
      ...this.authService.getTaskPermissionCodes(TASK_ID),
      ...this.authService.getTaskPermissionKeys(TASK_ID)
    ].map((permission) => normalizePermissionCode(permission));

    return (
      currentUserHasPermission(user, permissionCode) ||
      permissionKeys.includes(normalizePermissionCode(permissionCode)) ||
      permissionKeys.includes(normalizePermissionCode(action))
    );
  }

  private setFeedback(tone: FeedbackTone, message: string): void {
    this.feedback.set({ tone, message });
  }

  private formatDateIso(date: Date): string {
    return formatTrendyolGoDateIso(date);
  }

  private getToday(): string {
    return this.formatDateIso(new Date());
  }

  private getDaysAgoIso(days: number): string {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return this.formatDateIso(d);
  }

  // =========================================================================
  // ORDER CARD INLINE PACKAGE ACTIONS (Unsupplied, Alternative, Manual, Link)
  // =========================================================================

  protected openOrderLineActionModal(
    mode: 'unsupplied' | 'alternative',
    card: ITrendyolGoOrderCardView,
    line: ITrendyolGoOrderLineView
  ): void {
    if (!card.packageId) {
      this.setFeedback('error', 'Bu sipariş için paket numarası bulunamadı.');
      return;
    }
    this.orderActionModalMode.set(mode);
    this.orderActionCard.set(card);
    this.orderActionLine.set(line);
    this.orderActionQuantity.set(Math.max(1, Math.round(line.activeItemCount || line.quantityNumber || 1)));
    this.orderActionReasonId.set(500);
    this.orderActionAlternativeBarcode.set('');
  }

  protected openOrderInvoiceLinkModal(card: ITrendyolGoOrderCardView): void {
    if (!card.packageId) {
      this.setFeedback('error', 'Bu sipariş için paket numarası bulunamadı.');
      return;
    }
    this.orderActionModalMode.set('invoice-link');
    this.orderActionCard.set(card);
    this.orderActionLine.set(null);
    this.orderActionInvoiceLink.set(card.receiptLink || '');
  }

  protected closeOrderActionModal(): void {
    if (this.orderActionSubmitting()) return;
    this.orderActionModalMode.set(null);
    this.orderActionCard.set(null);
    this.orderActionLine.set(null);
  }

  protected async submitOrderActionModal(): Promise<void> {
    if (!this.canUpdate() || this.orderActionSubmitting()) return;
    const mode = this.orderActionModalMode();
    const card = this.orderActionCard();
    const line = this.orderActionLine();
    if (!mode || !card?.packageId) return;

    this.orderActionSubmitting.set(true);
    try {
      if (mode === 'unsupplied') {
        if (!line) return;
        const parsedLineId = line.lineId && /^\d+$/.test(line.lineId) ? Number(line.lineId) : line.lineId;
        const payload: Record<string, unknown> = {
          lines: [{ lineId: parsedLineId ?? line.barcode, quantity: Math.max(1, this.orderActionQuantity()) }],
          reasonId: this.orderActionReasonId()
        };
        if (line.activeItemIds.length > 0) {
          payload['itemIds'] = line.activeItemIds.slice(0, Math.max(1, this.orderActionQuantity()));
        }
        await firstValueFrom(this.service.markTrendyolGoPackageUnsupplied(card.packageId, payload));
        this.setFeedback('success', `Sipariş #${card.orderNumber} için tedarik edilemedi bildirimi gönderildi.`);
      } else if (mode === 'alternative') {
        if (!line) return;
        const altBarcode = this.orderActionAlternativeBarcode().trim();
        if (!altBarcode) {
          this.setFeedback('error', 'Alternatif ürün barkodunu girin.');
          return;
        }
        const parsedLineId = line.lineId && /^\d+$/.test(line.lineId) ? Number(line.lineId) : line.lineId;
        await firstValueFrom(this.service.markTrendyolGoPackageAlternative(card.packageId, {
          lines: [{
            lineId: parsedLineId ?? line.barcode,
            alternativeBarcode: altBarcode,
            quantity: Math.max(1, this.orderActionQuantity())
          }]
        }));
        this.setFeedback('success', `Sipariş #${card.orderNumber} için alternatif ürün (${altBarcode}) bildirildi.`);
      } else if (mode === 'invoice-link') {
        const link = this.orderActionInvoiceLink().trim();
        const pkgNumeric = Number(card.packageId);
        if (!link || !Number.isFinite(pkgNumeric) || pkgNumeric <= 0) {
          this.setFeedback('error', 'Geçerli bir e-Fatura bağlantısı ve sayısal paket numarası gerekli.');
          return;
        }
        await firstValueFrom(this.service.createTrendyolGoInvoiceLink({
          invoiceLink: link,
          shipmentPackageId: pkgNumeric
        }));
        this.setFeedback('success', `Sipariş #${card.orderNumber} için e-Fatura bağlantısı Trendyol'a iletildi.`);
      }

      this.orderActionModalMode.set(null);
      this.orderActionCard.set(null);
      this.orderActionLine.set(null);
      this.refreshOrderCard(card);
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'Sipariş paket işlemi tamamlanamadı.'));
    } finally {
      this.orderActionSubmitting.set(false);
    }
  }

  protected async markOrderManualState(card: ITrendyolGoOrderCardView, state: 'shipped' | 'delivered'): Promise<void> {
    if (!this.canUpdate() || !card.packageId || this.busyAction()) return;
    const label = state === 'shipped' ? 'Manuel Sevk Edildi' : 'Manuel Teslim Edildi';
    const confirmed = await this.confirmDialog.confirm({
      title: `${label} bildirilsin mi?`,
      message: `Sipariş #${card.orderNumber} (Paket #${card.packageId}) Trendyol Go'da "${label}" olarak işaretlenecek.`,
      confirmText: 'Bildir',
      tone: 'warning'
    });
    if (!confirmed) return;

    this.busyAction.set(`manual-${state}:${card.key}`);
    this.service.markTrendyolGoPackageManualState(card.packageId, state)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyAction.set(null))
      )
      .subscribe({
        next: () => {
          this.setFeedback('success', `Sipariş #${card.orderNumber} için "${label}" bildirildi.`);
          this.refreshOrderCard(card);
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, `${label} bildirilemedi.`))
      });
  }

  // =========================================================================
  // DEDICATED VISUAL CLAIMS (İADELER) TAB
  // =========================================================================

  protected openClaimsTab(): void {
    this.activeView.set('claims');
    if (this.claimsList().length === 0 && !this.claimsLoading()) {
      this.loadClaims(0);
    }
  }

  protected loadClaims(page = 0): void {
    if (!this.canList() || this.claimsLoading()) return;
    const targetPage = Math.max(0, page);
    this.claimsLoading.set(true);
    this.service.getTrendyolGoClaims({
      claimItemStatus: this.claimsStatusFilter().trim() || null,
      startDate: this.toTimestamp(this.claimsStartDate(), false),
      endDate: this.toTimestamp(this.claimsEndDate(), true),
      page: targetPage,
      size: 50
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.claimsLoading.set(false))
      )
      .subscribe({
        next: (response: TrendyolGoJsonDto) => {
          const parsed = parseTrendyolGoClaimsResponse(response);
          this.claimsList.set(parsed.items);
          this.claimsPage.set(targetPage);
          this.claimsTotalPages.set(parsed.totalPages);
          this.claimsTotalElements.set(parsed.totalElements);
        },
        error: (error: unknown) => {
          this.setFeedback('error', getErrorMessage(error, 'İade listesi alınamadı.'));
        }
      });
  }

  protected async acceptClaim(card: ITrendyolGoClaimCardView, singleItemId?: string): Promise<void> {
    if (!this.canUpdate() || this.busyAction()) return;
    const itemIds = singleItemId
      ? [singleItemId]
      : card.items.map((item) => item.claimLineItemId).filter(Boolean);
    if (!itemIds.length) {
      this.setFeedback('error', 'Kabul edilecek iade kalem numarası bulunamadı.');
      return;
    }
    const confirmed = await this.confirmDialog.confirm({
      title: 'İade kabul edilsin mi?',
      message: `Sipariş #${card.orderNumber} için ${itemIds.length} iade kalemi Trendyol Go'da kabul edilecek.`,
      confirmText: 'Kabul Et',
      tone: 'warning'
    });
    if (!confirmed) return;

    this.busyAction.set(`claim-accept:${card.claimId}`);
    this.service.updateTrendyolGoClaim(card.claimId, 'accept', { claimLineItemIdList: itemIds })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyAction.set(null))
      )
      .subscribe({
        next: () => {
          this.setFeedback('success', `İade #${card.claimId} kabul edildi.`);
          this.loadClaims(this.claimsPage());
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'İade kabul edilemedi.'))
      });
  }

  protected openClaimDecisionModal(
    mode: 'reject' | 'objections',
    card: ITrendyolGoClaimCardView,
    singleItemId?: string
  ): void {
    const itemIds = singleItemId
      ? [singleItemId]
      : card.items.map((item) => item.claimLineItemId).filter(Boolean);
    this.claimActionModalMode.set(mode);
    this.claimActionCard.set(card);
    this.claimActionItemIds.set(itemIds);
    this.claimActionReasonId.set(1);
    this.claimActionDescription.set('');
  }

  protected async openClaimObjectionModal(card: ITrendyolGoClaimCardView): Promise<void> {
    if (!this.canDetail() || this.busyAction()) return;
    this.busyAction.set(`claim-obj:${card.claimId}`);
    try {
      const response = await firstValueFrom(this.service.getTrendyolGoObjectionableClaimItems(card.claimId));
      const rawItems = Array.isArray(response)
        ? response
        : this.isRecord(response) && Array.isArray(response['items'])
          ? response['items']
          : this.isRecord(response) && Array.isArray(response['claimItems'])
            ? response['claimItems']
            : [];
      const ids = rawItems
        .map((entry) => (this.isRecord(entry) ? String(entry['id'] ?? entry['claimItemId'] ?? entry['claimLineItemId'] ?? '').trim() : String(entry ?? '').trim()))
        .filter(Boolean);
      this.openClaimDecisionModal('objections', card, undefined);
      if (ids.length > 0) {
        this.claimActionItemIds.set(ids);
      }
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'İtiraz edilebilir kalemler okunamadı.'));
    } finally {
      this.busyAction.set(null);
    }
  }

  protected closeClaimDecisionModal(): void {
    if (this.claimActionSubmitting()) return;
    this.claimActionModalMode.set(null);
    this.claimActionCard.set(null);
  }

  protected async submitClaimDecision(): Promise<void> {
    if (!this.canUpdate() || this.claimActionSubmitting()) return;
    const mode = this.claimActionModalMode();
    const card = this.claimActionCard();
    const itemIds = this.claimActionItemIds();
    const description = this.claimActionDescription().trim();
    if (!mode || !card || !itemIds.length || !description) {
      this.setFeedback('error', 'Kalem ve açıklama bilgisi zorunludur.');
      return;
    }

    this.claimActionSubmitting.set(true);
    try {
      const payload = {
        claimIssueReasonId: this.claimActionReasonId(),
        claimItemIdList: itemIds,
        description
      };
      if (mode === 'reject') {
        await firstValueFrom(this.service.updateTrendyolGoClaim(card.claimId, 'reject', payload));
        this.setFeedback('success', `İade #${card.claimId} reddedildi.`);
      } else {
        await firstValueFrom(this.service.createTrendyolGoClaimObjections(card.claimId, payload));
        this.setFeedback('success', `İade #${card.claimId} için itiraz gönderildi.`);
      }
      this.claimActionModalMode.set(null);
      this.claimActionCard.set(null);
      this.loadClaims(this.claimsPage());
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'İade işlemi tamamlanamadı.'));
    } finally {
      this.claimActionSubmitting.set(false);
    }
  }

  // =========================================================================
  // DEDICATED VISUAL STORE PRODUCTS (MAĞAZA ÜRÜNLERİ) TAB
  // =========================================================================

  protected openStoreProductsTab(): void {
    this.activeView.set('store-products');
    if (this.storeProducts().length === 0 && !this.storeProductsLoading() && this.selectedStoreId()) {
      this.loadStoreProducts(0);
    }
  }

  protected setStoreProductsListType(
    listType: 'ALL_PRODUCT' | 'ON_SALE' | 'OUT_OF_STOCK' | 'NOT_ON_SALE' | 'REJECTED' | 'LOCKED'
  ): void {
    this.storeProductsListType.set(listType);
    this.loadStoreProducts(0);
  }

  protected loadStoreProducts(page = 0): void {
    const storeId = this.selectedStoreId();
    if (!storeId || !this.canList() || this.storeProductsLoading()) {
      if (!storeId) this.setFeedback('error', 'Mağaza ürünlerini görmek için üstten bir mağaza seçin.');
      return;
    }
    const targetPage = Math.max(0, page);
    this.storeProductsLoading.set(true);
    this.service.getTrendyolGoProducts({
      storeId,
      listType: this.storeProductsListType(),
      barcode: this.storeProductsBarcode().trim() || null,
      stockCode: this.storeProductsStockCode().trim() || null,
      page: targetPage,
      size: 50
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.storeProductsLoading.set(false))
      )
      .subscribe({
        next: (response: TrendyolGoJsonDto) => {
          const parsed = parseTrendyolGoStoreProductsResponse(response);
          this.storeProducts.set(parsed.items);
          this.storeProductsPage.set(targetPage);
          this.storeProductsTotalPages.set(parsed.totalPages);
          this.storeProductsTotalElements.set(parsed.totalElements);
          this.selectedStoreProductBarcodes.set(new Set());
        },
        error: (error: unknown) => {
          this.setFeedback('error', getErrorMessage(error, 'Mağaza ürünleri alınamadı.'));
        }
      });
  }

  protected toggleStoreProductBarcode(barcode: string): void {
    const next = new Set(this.selectedStoreProductBarcodes());
    if (next.has(barcode)) next.delete(barcode);
    else next.add(barcode);
    this.selectedStoreProductBarcodes.set(next);
  }

  protected toggleAllStoreProducts(): void {
    const all = this.storeProducts();
    const allSelected = all.length > 0 && all.every((item) => this.selectedStoreProductBarcodes().has(item.barcode));
    this.selectedStoreProductBarcodes.set(allSelected ? new Set() : new Set(all.map((item) => item.barcode)));
  }

  protected async toggleStoreProductsSaleState(barcodes: readonly string[], enabled: boolean): Promise<void> {
    const storeId = this.selectedStoreId();
    if (!storeId || !this.canUpdate() || !barcodes.length || this.busyAction()) return;
    const actionLabel = enabled ? 'Satışa Aç' : 'Satışı Kapat';
    const confirmed = await this.confirmDialog.confirm({
      title: `${barcodes.length} ürün için "${actionLabel}" uygulansın mı?`,
      message: `${this.selectedStore()?.storeName || `Mağaza #${storeId}`} mağazasında seçili ${barcodes.length} ürün ${enabled ? 'satışa açılacak' : 'satışa kapatılacak'}.`,
      confirmText: actionLabel,
      tone: enabled ? 'warning' : 'danger'
    });
    if (!confirmed) return;

    this.busyAction.set(`store-products-sale-${enabled ? 'on' : 'off'}`);
    this.service.setTrendyolGoProductsSaleState(enabled ? 'on' : 'off', {
      items: barcodes.map((barcode) => ({ barcode, storeId }))
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyAction.set(null))
      )
      .subscribe({
        next: () => {
          this.setFeedback('success', `${barcodes.length} ürün için "${actionLabel}" isteği Trendyol'a iletildi.`);
          this.selectedStoreProductBarcodes.set(new Set());
          this.loadStoreProducts(this.storeProductsPage());
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, `${actionLabel} işlemi tamamlanamadı.`))
      });
  }

  protected openProductEditModal(product: ITrendyolGoStoreProductView): void {
    this.productEditTarget.set(product);
    this.productEditTab.set('price-stock');
    this.productEditSellingPrice.set(product.sellingPrice);
    this.productEditOriginalPrice.set(product.originalPrice ?? product.sellingPrice);
    this.productEditStock.set(product.stock ?? 0);
    this.productEditTitle.set(product.title);
    this.productEditStockCode.set(product.stockCode === '-' ? '' : product.stockCode);
    this.productEditVatRate.set(product.vatRate ?? 10);
    this.productEditBrandId.set(product.brandId);
    this.productEditCategoryId.set(product.categoryId);
    this.productEditAttributeId.set(null);
    this.productEditAttributeValue.set('');
  }

  protected closeProductEditModal(): void {
    if (this.productEditSaving()) return;
    this.productEditTarget.set(null);
  }

  protected async saveProductEdit(): Promise<void> {
    const storeId = this.selectedStoreId();
    const target = this.productEditTarget();
    if (!storeId || !target || !this.canUpdate() || this.productEditSaving()) return;

    this.productEditSaving.set(true);
    try {
      const tab = this.productEditTab();
      if (tab === 'price-stock') {
        const sellingPrice = this.productEditSellingPrice();
        const rawOriginalPrice = this.productEditOriginalPrice();
        const originalPrice = rawOriginalPrice !== null && sellingPrice !== null && rawOriginalPrice >= sellingPrice
          ? rawOriginalPrice
          : sellingPrice;
        const quantity = this.productEditStock();
        if (sellingPrice === null || sellingPrice <= 0 || quantity === null || quantity < 0) {
          this.setFeedback('error', 'Geçerli fiyat (> 0) ve stok (>= 0) girin.');
          return;
        }
        await firstValueFrom(this.service.updateTrendyolGoProductPriceAndInventory({
          items: [{ barcode: target.barcode, storeId, sellingPrice, originalPrice: originalPrice ?? sellingPrice, quantity }]
        }));
        this.setFeedback('success', `${target.barcode} için fiyat & stok güncellemesi Trendyol'a iletildi.`);
      } else if (tab === 'info') {
        const title = this.productEditTitle().trim();
        const brandId = this.productEditBrandId();
        const categoryId = this.productEditCategoryId();
        if (!title || !brandId || !categoryId) {
          this.setFeedback('error', 'Ürün adı, Trendyol Marka No ve Kategori No zorunludur.');
          return;
        }
        await firstValueFrom(this.service.updateTrendyolGoProducts({
          items: [{
            barcode: target.barcode,
            title,
            stockCode: this.productEditStockCode().trim() || target.barcode,
            vatRate: this.productEditVatRate(),
            brandId,
            categoryId
          }]
        }));
        this.setFeedback('success', `${target.barcode} ürün bilgileri Trendyol'a iletildi.`);
      } else {
        const attributeId = this.productEditAttributeId();
        const customAttributeValue = this.productEditAttributeValue().trim();
        if (!attributeId || !customAttributeValue) {
          this.setFeedback('error', 'Özellik ID ve değerini girin.');
          return;
        }
        await firstValueFrom(this.service.updateTrendyolGoProductSellerAttributes({
          items: [{
            barcode: target.barcode,
            attributes: [{ attributeId, customAttributeValue }]
          }]
        }));
        this.setFeedback('success', `${target.barcode} satıcı özelliği Trendyol'a iletildi.`);
      }

      this.productEditTarget.set(null);
      this.loadStoreProducts(this.storeProductsPage());
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'Ürün güncellemesi gönderilemedi.'));
    } finally {
      this.productEditSaving.set(false);
    }
  }
}
