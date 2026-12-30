import { CommonModule } from '@angular/common';
import { TrendyolGoBranchConnectionsComponent } from './trendyol-go-branch-connections.component';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, Signal, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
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
  ITrendyolGoProductCategoryOverrideApiDto,
  ITrendyolGoProductBrandOverrideApiDto,
  ITrendyolGoMikroCatalogLookupsApiDto,
  ITrendyolGoMikroLookupItemApiDto,
  ITrendyolGoMikroProductInfoApiDto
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
import { TrendyolGoReadRequest } from './trendyol-go-read-request';
import { TrendyolGoQueueControls } from './trendyol-go-queue-controls';
import { TrendyolGoReportProducts, exportTrendyolGoFailures, fetchTrendyolGoReportBatches } from './trendyol-go-report-data';
import { countLiveIssues, countTrackingStatuses, filterLiveStores, filterPosTasks } from './trendyol-go-tracking';
import { classifyTrendyolGoError, issueSourceLabels, errorSourceText, type IssueSource, isTrendyolGoTerminalStatus, trendyolGoReportingGroups, type TrendyolGoErrorCategory } from './trendyol-go-reporting';
import { indexStores, trendGoTrackBy } from './trendyol-go-list-identity';
import { buildTrendyolGoOrderExport } from './trendyol-go-order-export';
import { TrendyolGoNavigationComponent } from './trendyol-go-navigation.component';
import { TRENDYOL_GO_TABS, VIEW_PERMISSION_ACTIONS, type TrendyolGoView } from './trendyol-go-navigation.config';
import { getErrorMessage } from '../../../settings/settings-task.helpers';
import {
  buildTrendyolGoClaimTemplate,
  buildTrendyolGoDirectConfirmScopeDetail,
  buildTrendyolGoDirectDispatchButtonLabel,
  buildTrendyolGoDirectDispatchSummary,
  buildTrendyolGoFailedExcelRows,
  buildTrendyolGoRecoveryLookup,
  trendyolGoRecoveryBatchIds,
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
  extractTrendyolGoProductBrandPrefix,
  extractTrendyolGoRows,
  filterTrendyolGoWorkflows,
  foldTurkishToAscii,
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
  formatTrendyolGoBranchPosStatus,
  resolveTrendyolGoConnectionLabel,
  resolveTrendyolGoDirectPreviewStoreId,
  isWorkflowIssue,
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

import { categoryGroups, scanBrands } from './trendyol-mapping-groups';
import { TrendyolPosTotalsComponent } from './trendyol-pos-totals.component';
import { TrendyolIssuesComponent } from './trendyol-issues.component';

const TASK_ID = 'trendyol-go';
const PERMISSION_PREFIX = 'entegrasyon-islemleri.trendyol-go';
const PREVIEW_PAGE_SIZE = 100;
const DIRECT_STORE_DISPATCH_PARALLELISM = 3;
const EMPTY_STRING_ARRAY: readonly string[] = [];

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
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, TrendyolGoNavigationComponent, TrendyolGoBranchConnectionsComponent, TrendyolIssuesComponent, TrendyolPosTotalsComponent],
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
  private managementMutationSeq = 0;
  private managementReloadQueued = false;
  private readonly ordersRead = new TrendyolGoReadRequest();
  private readonly storesRead = new TrendyolGoReadRequest();
  private readonly productsRead = new TrendyolGoReadRequest();
  private readonly claimsRead = new TrendyolGoReadRequest();
  private readonly orderNumberRead = new TrendyolGoReadRequest();
  protected readonly lastOrdersLoad = signal<{
    startDate: string; endDate: string; scope: string; loadedAt: string;
    store: TrendyolGoStoreMappingDto | null; allStores: boolean;
  } | null>(null);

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
  protected readonly pageSizes = [25, 50, 100, 200] as const;

  protected readonly connectionStatus = signal<TrendyolGoConnectionStatusDto | null>(null);
  protected readonly stores = signal<TrendyolGoStoreMappingDto[]>([]);
  private readonly storeIndexes = computed(() => indexStores(this.stores()));
  private readonly storesById = computed(() => this.storeIndexes().byId);
  private readonly storesByWarehouseNo = computed(() => this.storeIndexes().byWarehouseNo);
  private readonly workflowSummaryCache = new WeakMap<
    ITrendyolGoBatchWorkflowApiDto,
    ITrendyolGoWorkflowSummaryView
  >();
  protected readonly selectedStoreId = signal<number | null>(null);
  protected readonly directTargetScope = signal<DirectTargetScope>('single');
  protected readonly directSyncWebProductStocks = signal<boolean>(true);
  protected readonly selectedDirectStoreIds = signal<ReadonlySet<number>>(new Set());
  private readonly queueControls = new TrendyolGoQueueControls(
    this.service, () => this.stores(), () => this.canUpdate() && this.canAccessAllStores(),
    error => this.setFeedback('error', getErrorMessage(error, 'Online satışa açık şubeler alınamadı.'))
  );
  protected readonly bulkDispatchStores = this.queueControls.bulkStores;
  protected readonly workflowHistoryPage = this.queueControls.historyPage;
  protected readonly loadedWorkflowPage = signal<number | null>(null);
  protected readonly workflowLoadError = signal(false);
  protected readonly workflowHistoryPageSize = this.queueControls.historyPageSize;
  protected readonly multiStorePickerOpen = signal(false);
  protected readonly multiStoreSearch = signal('');
  protected readonly activeView = signal<TrendyolGoView>('orders');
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
  protected readonly sourceLabels = issueSourceLabels;
  protected readonly classifyError = classifyTrendyolGoError;
  protected readonly liveSource = signal<IssueSource | 'all'>('all');
  protected readonly workflowSource = signal<IssueSource | 'all'>('all');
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
  protected readonly batchDetailFilter = signal<'all' | 'failed' | 'succeeded' | 'pending'>('all');
  protected readonly batchDetailErrorCategory = signal<TrendyolGoErrorCategory | 'all'>('all');
  protected readonly batchDetailPage = signal(0);
  protected readonly batchDetailPageSize = 50;
  protected readonly reportProducts = new TrendyolGoReportProducts(this.service);
  protected readonly batchDetailSearch = signal('');
  protected readonly lastWorkflowRefreshAtMs = signal(0);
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
  protected readonly quickMappingLoadingTargets = signal(false);
  protected readonly quickMappingTargets = signal<readonly ITrendyolGoCatalogPreviewItemApiDto[]>([]);
  protected readonly quickMappingActiveTab = signal<'brands' | 'categories' | 'done'>('brands');
  protected readonly quickMappingActiveBrandKey = signal<string | null>(null);
  protected readonly quickMappingActiveCategoryKey = signal<string | null>(null);
  protected readonly quickMappingSavedBrands = signal<Readonly<Record<string, { id: number; name: string }>>>({});
  protected readonly quickMappingSavedCategories = signal<
    Readonly<Record<string, { categoryId: number; path: string; scopeLabel: string }>>
  >({});
  protected readonly quickMappingDirty = signal(false);
  protected readonly quickMappingAutoScanning = signal(false);
  protected readonly quickMappingAutoBrandMatches = signal<
    readonly { groupKey: string; groupName: string; productCount: number; brand: { id: number; name: string } }[]
  >([]);
  protected readonly quickMappingUnbrandedOption = signal<{ id: number; name: string } | null>(null);
  protected readonly quickMappingShowAdvancedCategoryMode = signal(false);
  protected readonly quickMappingDispatchingReady = signal(false);
  protected readonly quickMappingError = signal<string | null>(null);
  protected readonly quickMappingSidebarFilter = signal<'all' | 'pending'>('all');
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
  protected readonly mikroCatalogLookups = signal<ITrendyolGoMikroCatalogLookupsApiDto | null>(null);
  protected readonly loadingMikroCatalogLookups = signal(false);
  protected readonly managementMikroBrandSearch = signal('');
  protected readonly managementMikroCategorySearch = signal('');
  protected readonly managementTrendyolCategorySearch = signal('');
  protected readonly managementProductTrendyolCategorySearch = signal('');
  protected readonly selectedManagementMikroBrand = signal<ITrendyolGoMikroLookupItemApiDto | null>(null);
  protected readonly selectedManagementMikroCategory = signal<ITrendyolGoMikroLookupItemApiDto | null>(null);
  protected readonly managementCategoryFormSelectedId = signal<number | null>(null);
  protected readonly managementProductOverrideSelectedId = signal<number | null>(null);
  protected readonly activeManagementTab = signal<'stores' | 'brands' | 'categories' | 'overrides' | 'brand-catalog' | 'tree' | 'pos-queue'>('stores');
  protected readonly managementStoreFormOpen = signal(false);
  protected readonly managementStoreSearch = signal('');
  protected readonly managementStoreStatusFilter = signal<'all' | 'active' | 'inactive'>('all');
  protected readonly managementSavedBrandSearch = signal('');
  protected readonly managementSavedCategorySearch = signal('');
  protected readonly managementSavedOverrideSearch = signal('');
  protected readonly managementPosQueueFilter = signal<'all' | 'issues' | 'succeeded'>('all');
  protected readonly managementMikroBrandFilter = signal<'all' | 'unmapped' | 'mapped'>('all');
  protected readonly managementMikroCategoryFilter = signal<'all' | 'unmapped' | 'mapped'>('all');
  protected readonly brandCatalogItems = signal<readonly { id: number; name: string }[]>([]);
  protected readonly brandCatalogPage = signal(0);
  protected readonly brandCatalogSearch = signal('');
  protected readonly brandCatalogLoading = signal(false);
  protected readonly brandCatalogHasMore = signal(true);
  protected readonly brandCatalogLoadedOnce = signal(false);
  protected readonly overrideProductsByCode = signal<Readonly<Record<string, ITrendyolGoMikroProductInfoApiDto>>>({});
  protected readonly loadingOverrideProducts = signal(false);
  protected readonly managementCatOverrideProductSearch = signal('');
  protected readonly managementCatOverrideProductResults = signal<readonly ITrendyolGoMikroProductInfoApiDto[]>([]);
  protected readonly managementCatOverrideProductSearching = signal(false);
  protected readonly managementBrandOverrideProductSearch = signal('');
  protected readonly managementBrandOverrideProductResults = signal<readonly ITrendyolGoMikroProductInfoApiDto[]>([]);
  protected readonly managementBrandOverrideProductSearching = signal(false);
  protected readonly managementBrandOverrideStockCodes = signal<readonly string[]>([]);
  protected readonly managementBrandOverrideBulkLabel = signal<string | null>(null);
  protected readonly managementBrandOverrideTrendyolSearch = signal('');
  protected readonly managementBrandOverrideTrendyolResults = signal<readonly { id: number; name: string }[]>([]);
  protected readonly managementBrandOverrideTrendyolSearching = signal(false);
  protected readonly managementBrandOverridePickedBrand = signal<{ id: number; name: string } | null>(null);
  protected readonly deletingManagementIds = signal<ReadonlySet<string>>(new Set());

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
  protected readonly orderFiltersExpanded = signal(false);
  protected readonly orderOnlyAlternative = signal(false);
  protected readonly ordersScope = signal<'all' | 'selected'>('selected');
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
  protected readonly refreshing = computed(() => this.loadingStatus() || this.loadingStores() ||
    this.loadingOrders() || this.claimsLoading() || this.storeProductsLoading() ||
    this.loadingBatchWorkflows() || this.loadingManagement() || this.loadingDirectPreview() ||
    this.loadingPriceStock() || this.loadingCatalogSync());
  protected readonly busyAction = signal<string | null>(null);

  protected readonly directMode = computed(() => this.connectionStatus()?.executionMode === 'Direct');
  protected readonly storageEnabled = computed(() => this.connectionStatus()?.managementStorageEnabled !== false && this.managementOverview()?.managementStorageEnabled !== false);
  protected readonly canViewOrders = computed(() => this.hasPermission('orders-view'));
  protected readonly canViewClaims = computed(() => this.hasPermission('claims-view'));
  protected readonly canViewPriceStock = computed(() => this.hasPermission('price-stock-view'));
  protected readonly canViewStoreProducts = computed(() => this.hasPermission('store-products-view'));
  protected readonly canViewCatalog = computed(() => this.hasPermission('catalog-view'));
  protected readonly canCreateCatalog = computed(() => this.hasPermission('catalog-manage') && this.canAccessAllStores());
  protected readonly canViewWorkflows = computed(() => this.hasPermission('workflows-view') && this.canAccessAllStores());
  protected readonly canReviewIssues = computed(() => this.canViewWorkflows() && this.canViewCatalog() && this.canViewPriceStock() && !this.directMode());
  protected readonly canRetryPrices = computed(() => this.canReviewIssues() && this.hasPermission('price-stock-manage'));

  protected reviewIssues(panel: TrendyolIssuesComponent, live = false): void {
    const session = live ? this.directDispatchSession() : null;
    const ids = live ? [...new Set(this.directDispatchModalRows().flatMap(row => [
      ...row.batchRequestIds, ...row.catalogBatchRequestIds, ...row.metrics.batches.map(b => b.batchRequestId)
    ]).filter(Boolean))] : undefined;
    if (!this.canReviewIssues() || (live && !ids?.length)) return;
    const instant = session?.startedAtMs ?? Date.now();
    panel.open(new Date(instant + 3 * 3600000).toISOString().slice(0,10), ids);
  }

  protected readonly canRetryPos = computed(() => this.hasPermission('workflows-manage') && this.canAccessAllStores());
  protected readonly canResolveMapping = computed(() => this.canViewCatalog() && this.canViewManagement()
    && this.canAccessAllStores() && this.hasPermission('management-manage') && this.hasPermission('catalog-manage') && this.storageEnabled());
  protected readonly canViewManagement = computed(() => this.hasPermission('management-view'));
  protected readonly branchConnectionsOpen = signal(false);
  protected readonly canViewAdvanced = computed(() => this.hasPermission('advanced-view'));
  protected readonly canAccessAllStores = computed(() => this.hasPermission('all-warehouses'));
  protected readonly availableViews = computed(() => TRENDYOL_GO_TABS.filter(tab => this.canView(tab.view)).map(tab => tab.view));
  protected readonly canList = computed(() => this.canView(this.activeView()));
  protected readonly canDetail = computed(() => this.canList());
  protected readonly canUpdate = computed(() =>
    this.hasPermission(VIEW_PERMISSION_ACTIONS[this.activeView()].manage) && (this.activeView() !== 'management' || this.storageEnabled() || this.activeManagementTab() === 'pos-queue')
  );
  protected readonly connectionLabel = computed(() =>
    resolveTrendyolGoConnectionLabel(this.connectionStatus())
  );
  protected readonly selectedStore = computed(() => {
    const storeId = this.selectedStoreId();
    return storeId === null ? null : this.storesById().get(storeId) ?? null;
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
    this.batchWorkflows().filter(isWorkflowIssue).length
  );
  protected readonly branchPosIssueCount = computed(() =>
    this.branchPosRetryTasks().length + this.branchPosFailedTasks().length
  );
  protected readonly issueWorkflowCount = computed(() =>
    this.batchIssueWorkflowCount() + this.branchPosIssueCount()
  );
  private readonly workflowBatchesInScope = computed(() => {
    const source = this.workflowSource();
    return filterTrendyolGoWorkflows(this.batchWorkflows(), 'all', this.workflowSearch(),
      (warehouseNo, storeId) => this.getStoreLabelForWarehouse(warehouseNo, storeId))
      .filter(item => source === 'all' || this.getWorkflowSummaryView(item).sources.includes(source));
  });
  private readonly workflowPosInScope = computed(() =>
    filterPosTasks(this.branchPosSyncTasks(), this.workflowSource(), this.workflowSearch()));
  protected readonly workflowCounts = computed(() =>
    countTrackingStatuses([...this.workflowBatchesInScope(), ...this.workflowPosInScope()]));
  protected readonly visibleWorkflowPosTasks = computed(() => {
    const filter = this.workflowFilter();
    return this.workflowPosInScope().filter(item => filter === 'all' || (filter === 'issues' ? isWorkflowIssue(item)
      : filter === 'active' ? item.status === 'Pending' || item.status === 'Processing' : item.status === 'Succeeded'));
  });
  protected readonly hasOnlyRetryingWorkflowPosTasks = computed(() =>
    this.visibleWorkflowPosTasks().every(item => item.status === 'Pending' && !!item.lastError));
  protected readonly filteredBatchWorkflows = computed(() =>
    filterTrendyolGoWorkflows(this.workflowBatchesInScope(), this.workflowFilter(), '', () => ''));
  protected readonly workflowByBatchId = computed(() => {
    const map = new Map<string, ITrendyolGoBatchWorkflowApiDto>();
    for (const item of this.queueControls.trackedWorkflows(this.batchWorkflows())) {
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
      this.queueControls.trackedWorkflows(this.batchWorkflows()),
      this.queueControls.trackedPosTasks(this.branchPosSyncTasks()),
      this.workflowBranchPosSyncEnabled() ??
        this.managementOverview()?.runtimeSettings?.branchPosPriceSyncEnabled ??
        null,
      this.lastWorkflowRefreshAtMs() || Date.now()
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
  protected readonly batchDetailSummaryOnly = computed(() => {
    const result = this.batchDetailResult();
    return this.isRecord(result) && result['detailAvailable'] === false;
  });
  protected readonly batchDetailSummary = computed(() => {
    const res = this.batchDetailResult();
    return res ? this.getBatchSummary(res) : null;
  });
  protected readonly batchDetailAllItems = computed<ITrendyolGoBatchItemRowView[]>(() =>
    parseTrendyolGoBatchItems(this.batchDetailResult()).map(item => {
      const found = this.reportProducts.values().get(item.barcode);
      return { ...item, productName: item.productName || found?.productName || '',
        stockCode: item.stockCode !== '-' ? item.stockCode : found?.stockCode || '-' };
    })
  );
  protected readonly batchDetailShowsPrice = computed(() => !/StockOnly/i.test(this.batchDetailWorkflow()?.kind || ''));
  protected readonly batchDetailGroups = computed(() => trendyolGoReportingGroups(this.batchDetailResult()));
  protected readonly batchDetailFailedCount = computed(() =>
    this.batchDetailAllItems().filter((item) => item.isFailed).length
  );
  protected readonly batchDetailSucceededCount = computed(() =>
    this.batchDetailAllItems().filter((item) => item.isSucceeded).length
  );
  protected readonly filteredBatchDetailItems = computed<ITrendyolGoBatchItemRowView[]>(() => {
    const items = this.batchDetailAllItems();
    const filter = this.batchDetailFilter();
    const search = this.batchDetailSearch().trim().toLocaleLowerCase('tr-TR');

    return items.filter((item) => {
      if (filter === 'failed' && !item.isFailed) return false;
      if (filter === 'succeeded' && !item.isSucceeded) return false;
      if (filter === 'pending' && !item.isPending) return false;
      if (this.batchDetailErrorCategory() !== 'all' && !item.errors.some(error => error.category === this.batchDetailErrorCategory())) return false;
      if (!search) return true;
      const haystack = `${item.barcode} ${item.stockCode} ${item.productName} ${item.statusLabel} ${item.reasons.join(' ')} ${item.errors.map(error => `${error.title} ${error.action}`).join(' ')}`
        .toLocaleLowerCase('tr-TR');
      return haystack.includes(search);
    });
  });
  protected readonly batchDetailPageCount = computed(() => Math.max(1, Math.ceil(this.filteredBatchDetailItems().length / this.batchDetailPageSize)));
  protected readonly batchDetailCurrentPage = computed(() => Math.min(this.batchDetailPage(), this.batchDetailPageCount() - 1));
  protected readonly pagedBatchDetailItems = computed(() => this.filteredBatchDetailItems().slice(this.batchDetailCurrentPage() * this.batchDetailPageSize, (this.batchDetailCurrentPage() + 1) * this.batchDetailPageSize));
  protected readonly liveSourceCounts = computed(() => countLiveIssues(this.directDispatchModalRows(), this.liveSource()));
  protected readonly filteredDirectDispatchModalRows = computed(() => filterLiveStores(
    this.directDispatchModalRows(), this.directDispatchModalFilter(), this.liveSource(), this.directDispatchModalSearch()));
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
    for (const store of result.storeResults) {
      for (const item of store.directOutcome?.packages ?? []) {
        tones.set(item.batchRequestId, item.unconfirmedCount || item.rejectedCount ? 'warning' : 'success');
      }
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
    this.directTargetScope() === 'all' && this.bulkDispatchStores().length === 0 ? null : resolveTrendyolGoDirectPreviewStoreId(
      this.directTargetScope(),
      this.selectedStoreId(),
      this.selectedDirectStoreIds(),
      this.directTargetScope() === 'all' ? this.bulkDispatchStores() : this.stores()
    )
  );
  protected readonly isSampleDirectPreview = computed(
    () => this.directTargetScope() !== 'single'
  );
  protected readonly directDispatchButtonLabel = computed(() =>
    buildTrendyolGoDirectDispatchButtonLabel({
      scope: this.directTargetScope(),
      totalStoreCount: this.directTargetScope() === 'all' ? this.bulkDispatchStores().length : this.stores().length,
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
      totalStoreCount: this.directTargetScope() === 'all' ? this.bulkDispatchStores().length : this.stores().length,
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
        key: string;
        kind: 'mikroBrandCode' | 'productBrandOverride';
        code: string;
        name: string;
        productCount: number;
        stockCodes: string[];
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
    const existingProductBrandNames = new Map<string, string>();
    for (const ov of this.managementOverview()?.productBrandOverrides ?? []) {
      if (ov.stockCode && ov.trendyolBrandName) {
        existingProductBrandNames.set(ov.stockCode.trim().toLocaleUpperCase('tr-TR'), ov.trendyolBrandName);
      }
    }

    for (const item of targets) {
      if (!isSingle && item.trendyolBrandId) continue;
      const stockCode = item.stockCode?.trim() || '';
      if (!stockCode) continue;
      const code = item.mikroBrandCode?.trim() || '';
      const isOverride = !code;
      const prefix = isOverride ? extractTrendyolGoProductBrandPrefix(item.productName || stockCode) : '';
      const key = isOverride ? `empty:${prefix}` : `mikro:${code}`;

      const existing = groups.get(key);
      if (existing) {
        existing.productCount++;
        if (!existing.stockCodes.includes(stockCode)) {
          existing.stockCodes.push(stockCode);
        }
        if (existing.sampleProducts.length < 3 && item.productName) {
          existing.sampleProducts.push(item.productName);
        }
      } else {
        groups.set(key, {
          key,
          kind: isOverride ? 'productBrandOverride' : 'mikroBrandCode',
          code,
          name: isOverride ? prefix : item.mikroBrandName?.trim() || code,
          productCount: 1,
          stockCodes: [stockCode],
          sampleProducts: item.productName ? [item.productName] : [],
          alreadyMappedBrandId: item.trendyolBrandId ?? null,
          alreadyMappedBrandName: isOverride
            ? existingProductBrandNames.get(stockCode.toLocaleUpperCase('tr-TR')) ?? null
            : existingBrandNames.get(code.toLocaleUpperCase('tr-TR')) ?? null
        });
      }
    }

    return Array.from(groups.values())
      .map((group) => ({
        ...group,
        saved: savedMap[group.key] ?? null
      }))
      .sort((a, b) => b.productCount - a.productCount || (a.name || a.code).localeCompare(b.name || b.code, 'tr-TR'));
  });

  protected readonly quickMappingCategoryGroups = computed(() =>
    categoryGroups(this.quickMappingTargets(), this.quickMappingSavedCategories()));

  protected readonly quickMappingPendingBrandCount = computed(
    () => this.quickMappingBrandGroups().filter((group) => !group.saved && !group.alreadyMappedBrandId).length
  );
  protected readonly quickMappingPendingCategoryCount = computed(
    () => this.quickMappingCategoryGroups().filter((group) => !group.saved && !group.alreadyMappedCategoryId).length
  );
  protected readonly quickMappingAllDone = computed(
    () => this.quickMappingPendingBrandCount() === 0 && this.quickMappingPendingCategoryCount() === 0
  );
  protected readonly quickMappingTotalGroupsCount = computed(
    () => this.quickMappingBrandGroups().length + this.quickMappingCategoryGroups().length
  );
  protected readonly quickMappingCompletedGroupsCount = computed(() =>
    Math.max(
      0,
      this.quickMappingTotalGroupsCount()
        - this.quickMappingPendingBrandCount()
        - this.quickMappingPendingCategoryCount()
    )
  );
  protected readonly quickMappingProgressPercent = computed(() => {
    const total = this.quickMappingTotalGroupsCount();
    if (!total) return 100;
    return Math.round((this.quickMappingCompletedGroupsCount() / total) * 100);
  });
  protected readonly quickMappingVisibleBrandGroups = computed(() => {
    const groups = this.quickMappingBrandGroups();
    if (this.quickMappingSidebarFilter() !== 'pending') return groups;
    const activeKey = this.quickMappingActiveBrandKey();
    const pending = groups.filter(
      (group) => (!group.saved && !group.alreadyMappedBrandId) || group.key === activeKey
    );
    return pending.length ? pending : groups;
  });
  protected readonly quickMappingVisibleCategoryGroups = computed(() => {
    const groups = this.quickMappingCategoryGroups();
    if (this.quickMappingSidebarFilter() !== 'pending') return groups;
    const activeKey = this.quickMappingActiveCategoryKey();
    const pending = groups.filter(
      (group) => (!group.saved && !group.alreadyMappedCategoryId) || group.key === activeKey
    );
    return pending.length ? pending : groups;
  });
  protected readonly quickMappingPendingAutoBrandMatches = computed(() => {
    const saved = this.quickMappingSavedBrands();
    return this.quickMappingAutoBrandMatches().filter((match) => !saved[match.groupKey]);
  });
  protected readonly quickMappingActiveBrandGroup = computed(() => {
    const groups = this.quickMappingBrandGroups();
    if (!groups.length) return null;
    const activeKey = this.quickMappingActiveBrandKey();
    return groups.find((group) => group.key === activeKey)
      ?? groups.find((group) => !group.saved && !group.alreadyMappedBrandId)
      ?? groups[0];
  });
  protected readonly quickMappingActiveCategoryGroup = computed(() => {
    const groups = this.quickMappingCategoryGroups();
    if (!groups.length) return null;
    const activeKey = this.quickMappingActiveCategoryKey();
    return groups.find((group) => group.key === activeKey)
      ?? groups.find((group) => !group.saved && !group.alreadyMappedCategoryId)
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
  protected readonly mappedMikroBrandCodes = computed(() => {
    const set = new Set<string>();
    for (const item of this.managementOverview()?.brandMappings ?? []) {
      if (item.mikroBrandCode) {
        set.add(item.mikroBrandCode.trim().toLocaleUpperCase('tr-TR'));
      }
    }
    return set;
  });
  protected readonly mappedMikroCategoryCodes = computed(() => {
    const set = new Set<string>();
    for (const item of this.managementOverview()?.categoryMappings ?? []) {
      if (item.mikroCategoryCode) {
        set.add(item.mikroCategoryCode.trim().toLocaleUpperCase('tr-TR'));
      }
    }
    return set;
  });
  protected readonly mikroBrandNameByCode = computed(() => {
    const map = new Map<string, string>();
    for (const item of this.mikroCatalogLookups()?.brands ?? []) {
      map.set(item.code.trim().toLocaleUpperCase('tr-TR'), item.name);
    }
    return map;
  });
  protected readonly mikroCategoryNameByCode = computed(() => {
    const map = new Map<string, string>();
    for (const item of this.mikroCatalogLookups()?.categories ?? []) {
      map.set(item.code.trim().toLocaleUpperCase('tr-TR'), item.name);
    }
    return map;
  });
  protected readonly managementActiveStoresCount = computed(
    () => (this.managementOverview()?.stores ?? []).filter((store) => store.isActive).length
  );
  protected readonly managementTotalOverridesCount = computed(() => {
    const mgmt = this.managementOverview();
    if (!mgmt) return 0;
    return mgmt.productOverrides.length + (mgmt.productBrandOverrides?.length ?? 0);
  });
  protected readonly filteredManagementStores = computed(() => {
    const stores = this.managementOverview()?.stores ?? [];
    const status = this.managementStoreStatusFilter();
    const query = foldTurkishToAscii(this.managementStoreSearch().trim()).toLowerCase();
    return stores.filter((store) => {
      if (status === 'active' && !store.isActive) return false;
      if (status === 'inactive' && store.isActive) return false;
      if (!query) return true;
      const hay = foldTurkishToAscii(`${store.storeName} ${store.storeId} ${store.warehouseNo} ${store.source}`).toLowerCase();
      return hay.includes(query);
    });
  });
  protected readonly filteredManagementBrandMappings = computed(() => {
    const items = this.managementOverview()?.brandMappings ?? [];
    const query = foldTurkishToAscii(this.managementSavedBrandSearch().trim()).toLowerCase();
    if (!query) return items;
    const names = this.mikroBrandNameByCode();
    return items.filter((item) => {
      const mikroName = names.get(item.mikroBrandCode.trim().toLocaleUpperCase('tr-TR')) ?? '';
      const hay = foldTurkishToAscii(`${item.mikroBrandCode} ${mikroName} ${item.trendyolBrandId} ${item.trendyolBrandName}`).toLowerCase();
      return hay.includes(query);
    });
  });
  protected readonly filteredManagementCategoryMappings = computed(() => {
    const items = this.managementOverview()?.categoryMappings ?? [];
    const query = foldTurkishToAscii(this.managementSavedCategorySearch().trim()).toLowerCase();
    if (!query) return items;
    const names = this.mikroCategoryNameByCode();
    return items.filter((item) => {
      const mikroName = names.get(item.mikroCategoryCode.trim().toLocaleUpperCase('tr-TR')) ?? '';
      const hay = foldTurkishToAscii(
        `${item.mikroCategoryCode} ${mikroName} ${item.mikroMainGroupCode ?? ''} ${item.categoryId} ${item.categoryPath ?? ''} ${item.categoryName ?? ''}`
      ).toLowerCase();
      return hay.includes(query);
    });
  });
  protected readonly filteredManagementProductOverrides = computed(() => {
    const items = this.managementOverview()?.productOverrides ?? [];
    const query = foldTurkishToAscii(this.managementSavedOverrideSearch().trim()).toLowerCase();
    if (!query) return items;
    const products = this.overrideProductsByCode();
    return items.filter((item) => {
      const info = products[item.stockCode.trim().toLocaleUpperCase('tr-TR')];
      const hay = foldTurkishToAscii(
        `${item.stockCode} ${info?.productName ?? ''} ${info?.barcode ?? ''} ${info?.mikroCategoryName ?? ''} ${item.categoryId} ${item.categoryPath ?? ''} ${item.categoryName ?? ''}`
      ).toLowerCase();
      return hay.includes(query);
    });
  });
  protected readonly filteredManagementProductBrandOverrides = computed(() => {
    const items = this.managementOverview()?.productBrandOverrides ?? [];
    const query = foldTurkishToAscii(this.managementSavedOverrideSearch().trim()).toLowerCase();
    if (!query) return items;
    const products = this.overrideProductsByCode();
    return items.filter((item) => {
      const info = products[item.stockCode.trim().toLocaleUpperCase('tr-TR')];
      const hay = foldTurkishToAscii(
        `${item.stockCode} ${info?.productName ?? ''} ${info?.barcode ?? ''} ${info?.mikroCategoryName ?? ''} ${item.trendyolBrandId} ${item.trendyolBrandName ?? ''}`
      ).toLowerCase();
      return hay.includes(query);
    });
  });
  protected readonly productBrandOverrideGroups = computed(() => {
    const groups = new Map<number, { brandId: number; brandName: string; stockCodes: string[] }>();
    for (const item of this.managementOverview()?.productBrandOverrides ?? []) {
      const existing = groups.get(item.trendyolBrandId);
      if (existing) {
        existing.stockCodes.push(item.stockCode);
      } else {
        groups.set(item.trendyolBrandId, {
          brandId: item.trendyolBrandId,
          brandName: item.trendyolBrandName || `Marka #${item.trendyolBrandId}`,
          stockCodes: [item.stockCode]
        });
      }
    }
    return Array.from(groups.values())
      .filter((group) => group.stockCodes.length >= 2)
      .sort((a, b) => (a.brandId === 7542 ? -1 : b.brandId === 7542 ? 1 : b.stockCodes.length - a.stockCodes.length));
  });
  protected readonly brandCatalogMikroUsageMap = computed(() => {
    const map = new Map<number, string[]>();
    const names = this.mikroBrandNameByCode();
    for (const item of this.managementOverview()?.brandMappings ?? []) {
      const label = names.get(item.mikroBrandCode.trim().toLocaleUpperCase('tr-TR'))
        ? `${item.mikroBrandCode} (${names.get(item.mikroBrandCode.trim().toLocaleUpperCase('tr-TR'))})`
        : item.mikroBrandCode;
      const list = map.get(item.trendyolBrandId) ?? [];
      list.push(label);
      map.set(item.trendyolBrandId, list);
    }
    return map;
  });
  protected readonly brandCatalogMappedCount = computed(() => {
    const usage = this.brandCatalogMikroUsageMap();
    return this.brandCatalogItems().filter((brand) => (usage.get(brand.id)?.length ?? 0) > 0).length;
  });
  protected readonly selectedExistingBrandOverrides = computed(() => {
    const selected = new Set(
      this.managementBrandOverrideStockCodes().map((code) => code.trim().toLocaleUpperCase('tr-TR'))
    );
    if (!selected.size) return [];
    return (this.managementOverview()?.productBrandOverrides ?? []).filter((item) =>
      selected.has(item.stockCode.trim().toLocaleUpperCase('tr-TR'))
    );
  });
  protected readonly mikroBrandProductCountByCode = computed(() => {
    const map = new Map<string, number>();
    for (const item of this.mikroCatalogLookups()?.brands ?? []) {
      map.set(item.code.trim().toLocaleUpperCase('tr-TR'), item.productCount);
    }
    return map;
  });
  protected readonly mikroCategoryProductCountByCode = computed(() => {
    const map = new Map<string, number>();
    for (const item of this.mikroCatalogLookups()?.categories ?? []) {
      map.set(item.code.trim().toLocaleUpperCase('tr-TR'), item.productCount);
    }
    return map;
  });
  protected readonly filteredManagementPosTasks = computed(() => {
    const tasks = this.branchPosSyncTasks();
    const filter = this.managementPosQueueFilter();
    if (filter === 'issues') {
      return tasks.filter(task => task.status === 'Failed' || task.status === 'Processing' || task.status === 'Pending');
    }
    if (filter === 'succeeded') {
      return tasks.filter((task) => task.status === 'Succeeded');
    }
    return tasks;
  });
  protected readonly managementMikroMainGroups = computed<readonly ITrendyolGoMikroLookupItemApiDto[]>(() =>
    this.mikroCatalogLookups()?.mainGroups ?? []
  );
  protected readonly filteredManagementMikroBrands = computed<readonly ITrendyolGoMikroLookupItemApiDto[]>(() => {
    const items = this.mikroCatalogLookups()?.brands ?? [];
    const filter = this.managementMikroBrandFilter();
    const mapped = this.mappedMikroBrandCodes();
    const query = foldTurkishToAscii(this.managementMikroBrandSearch().trim()).toLowerCase();
    const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
    const filtered = items.filter((item) => {
      const isMapped = mapped.has(item.code.trim().toLocaleUpperCase('tr-TR'));
      if (filter === 'unmapped' && isMapped) return false;
      if (filter === 'mapped' && !isMapped) return false;
      if (!tokens.length) return true;
      const hay = foldTurkishToAscii(`${item.code} ${item.name}`).toLowerCase();
      return tokens.every((token) => hay.includes(token));
    });
    return filtered.slice(0, query ? 50 : 25);
  });
  protected readonly filteredManagementMikroCategories = computed<readonly ITrendyolGoMikroLookupItemApiDto[]>(() => {
    const items = this.mikroCatalogLookups()?.categories ?? [];
    const filter = this.managementMikroCategoryFilter();
    const mapped = this.mappedMikroCategoryCodes();
    const query = foldTurkishToAscii(this.managementMikroCategorySearch().trim()).toLowerCase();
    const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
    const filtered = items.filter((item) => {
      const isMapped = mapped.has(item.code.trim().toLocaleUpperCase('tr-TR'));
      if (filter === 'unmapped' && isMapped) return false;
      if (filter === 'mapped' && !isMapped) return false;
      if (!tokens.length) return true;
      const hay = foldTurkishToAscii(`${item.code} ${item.name}`).toLowerCase();
      return tokens.every((token) => hay.includes(token));
    });
    return filtered.slice(0, query ? 50 : 25);
  });
  protected readonly managementSuggestedTrendyolCategories = computed<readonly ITrendyolGoRankedCategorySuggestion[]>(() => {
    const selectedMikroCat = this.selectedManagementMikroCategory();
    if (!selectedMikroCat) return [];
    return rankTrendyolGoCategorySuggestions(
      selectedMikroCat.name || selectedMikroCat.code,
      [],
      this.managementLeafCategories(),
      5
    );
  });
  protected readonly filteredManagementTrendyolCategories = computed(() => {
    const leafCategories = this.managementLeafCategories();
    const query = foldTurkishToAscii(this.managementTrendyolCategorySearch().trim()).toLowerCase();
    if (!query) {
      return leafCategories.slice(0, 40);
    }
    const tokens = query.split(/\s+/).filter(Boolean);
    return leafCategories
      .filter((category) => {
        const hay = foldTurkishToAscii(`${category.categoryId} ${category.name} ${category.path}`).toLowerCase();
        return tokens.every((token) => hay.includes(token));
      })
      .slice(0, 50);
  });
  protected readonly filteredManagementProductTrendyolCategories = computed(() => {
    const leafCategories = this.managementLeafCategories();
    const query = foldTurkishToAscii(this.managementProductTrendyolCategorySearch().trim()).toLowerCase();
    if (!query) {
      return leafCategories.slice(0, 30);
    }
    const tokens = query.split(/\s+/).filter(Boolean);
    return leafCategories
      .filter((category) => {
        const hay = foldTurkishToAscii(`${category.categoryId} ${category.name} ${category.path}`).toLowerCase();
        return tokens.every((token) => hay.includes(token));
      })
      .slice(0, 50);
  });
  protected readonly selectedManagementTrendyolCategory = computed(() => {
    const id = this.managementCategoryFormSelectedId();
    if (!id) return null;
    return this.managementLeafCategories().find((item) => item.categoryId === id) ?? null;
  });
  protected readonly selectedManagementProductTrendyolCategory = computed(() => {
    const id = this.managementProductOverrideSelectedId();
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
      .filter(isWorkflowIssue)
  );
  protected readonly branchPosPendingTasks = computed(() =>
    this.branchPosSyncTasks()
      .filter(item => (item.status === 'Pending' || item.status === 'Processing') && !item.lastError)
  );

  protected readonly filterForm = new FormGroup({
    storeId: new FormControl<number | null>(null, Validators.required),
    startDate: new FormControl(this.getToday(), { nonNullable: true }),
    endDate: new FormControl(this.getToday(), { nonNullable: true }),
    status: new FormControl('', { nonNullable: true }),
    page: new FormControl(0, { nonNullable: true, validators: [Validators.min(0)] }),
    size: new FormControl(25, { nonNullable: true, validators: [Validators.min(1), Validators.max(200)] }),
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
    syncWebProductStocks: new FormControl<boolean>(true, { nonNullable: true }),
    syncWebProductPrices: new FormControl<boolean>(false, { nonNullable: true })
  });
  protected readonly directScopeFilters: Signal<Partial<{ mode: 'changed' | 'all'; search: string; syncWebProductStocks: boolean; syncWebProductPrices: boolean }>> = toSignal(this.directPriceStockForm.valueChanges, { initialValue: this.directPriceStockForm.getRawValue() });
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
      this.ordersRead.cancel();
      this.storesRead.cancel();
      this.productsRead.cancel();
      this.claimsRead.cancel();
      this.orderNumberRead.cancel();
      this.directDispatchAbortFlag = true;
      this.clearPriceStockPolling();
      if (this.workflowPollTimer !== undefined) {
        window.clearTimeout(this.workflowPollTimer);
      }
      if (this.catalogPreviewPollTimer !== undefined) {
        window.clearTimeout(this.catalogPreviewPollTimer);
      }
    });
    const firstVisibleView = (Object.keys(VIEW_PERMISSION_ACTIONS) as TrendyolGoView[])
      .find((view) => this.canView(view));
    if (firstVisibleView) {
      this.activeView.set(firstVisibleView);
    }
    if (!this.canAccessAllStores()) {
      this.ordersScope.set('selected');
    }

    this.catalogForm.controls.storeId.setValue(this.filterForm.controls.storeId.value);
    this.filterForm.controls.storeId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((storeId: number | null) => {
        this.ordersRead.cancel();
        this.productsRead.cancel();
        this.orderNumberRead.cancel();
        this.selectedStoreId.set(storeId);
        this.orders.set([]);
        this.orderResponse.set(null);
        this.lastOrdersLoad.set(null);
        this.selectedOrder.set(null);
        this.orderDetail.set(null);
        this.closeInvoiceForm();
        this.filterForm.controls.page.setValue(0, { emitEvent: false });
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
        } else if (this.activeView() === 'orders' && (storeId || this.ordersScope() === 'all')) {
          this.loadOrders(false);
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
        if (scope === 'all') void this.queueControls.loadBulkStores();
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
      .subscribe((enabled: boolean) => {
        this.directSyncWebProductStocks.set(enabled);
        if (!enabled && this.directPriceStockForm.controls.syncWebProductPrices.value) {
          this.directPriceStockForm.controls.syncWebProductPrices.setValue(false);
        }
      });
    this.directPriceStockForm.controls.syncWebProductPrices.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((enabled: boolean) => {
        if (enabled && !this.directPriceStockForm.controls.syncWebProductStocks.value) {
          this.directPriceStockForm.controls.syncWebProductStocks.setValue(true);
        }
        const selected = this.selectedDirectBarcodes();
        this.invalidateDirectPreview();
        // A wider price filter must never turn an explicit barcode selection into a full dispatch.
        if (enabled && selected.size) this.selectedDirectBarcodes.set(selected);
      });
    for (const control of [
      this.directPriceStockForm.controls.mode,
      this.directPriceStockForm.controls.sinceDate,
      this.directPriceStockForm.controls.search
    ]) {
      control.valueChanges
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.invalidateDirectPreview());
    }
    if (firstVisibleView) {
      this.loadConnectionStatus();
      this.loadStores();
      if (firstVisibleView === 'claims') this.loadClaims(0);
    }
    if (this.canViewWorkflows()) this.loadBatchWorkflows();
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

  protected refreshPage(): void {
    this.loadConnectionStatus();
    if (!this.stores().length && ['orders', 'store-products', 'price-stock', 'catalog-sync', 'advanced'].includes(this.activeView())) { this.loadStores(); return; }
    switch (this.activeView()) {
      case 'orders': this.loadOrders(false); break;
      case 'claims': this.loadClaims(this.claimsPage()); break;
      case 'store-products': this.loadStoreProducts(this.storeProductsPage()); break;
      case 'workflows': this.loadBatchWorkflows(); break;
      case 'management': this.loadManagement(true); break;
      case 'catalog-sync': this.loadCatalogSyncPreview(); break;
      case 'price-stock':
        if (this.priceStockSubView() === 'direct') this.loadDirectPreview();
        else this.loadPriceStockPreview();
        break;
    }
  }

  protected openView(view: TrendyolGoView): void {
    if (!this.canView(view)) return;
    if (view === 'claims') this.openClaimsTab();
    else if (view === 'store-products') this.openStoreProductsTab();
    else if (view === 'management') this.openManagement();
    else {
      this.activeView.set(view);
      if (view === 'orders' && !this.orders().length && this.selectedStoreId()) this.loadOrders(false);
    }
  }

  protected loadStores(): void {
    this.storesRead.run(this.service.getTrendyolGoBulkDispatchStores(), this.loadingStores, {
      next: (stores: TrendyolGoStoreMappingDto[]) => {
        const items = stores ?? [];
        this.stores.set(items);
        this.bulkDispatchStores.set(items);
        const validStoreIds = new Set(items.map((store) => store.storeId));
        this.selectedDirectStoreIds.update((current) =>
          new Set([...current].filter((storeId) => validStoreIds.has(storeId)))
        );
        const currentStoreId = this.filterForm.controls.storeId.value;
        if (currentStoreId === null || !validStoreIds.has(currentStoreId)) {
          this.filterForm.controls.storeId.setValue(items[0]?.storeId ?? null);
        }
      },
      error: (error: unknown) => {
        this.stores.set([]);
        this.bulkDispatchStores.set([]);
        this.selectedDirectStoreIds.set(new Set());
        this.filterForm.controls.storeId.setValue(null);
        this.setFeedback('error', getErrorMessage(error, 'Online satışa açık depolar alınamadı.'));
      }
    });
  }

  protected openManagement(tab?: 'stores' | 'brands' | 'categories' | 'overrides' | 'brand-catalog' | 'tree' | 'pos-queue'): void {
    this.activeView.set('management');
    if (tab) {
      this.activeManagementTab.set(tab);
    }
    if (!this.managementOverview()) {
      this.loadManagement();
    }
    if (!this.mikroCatalogLookups()) {
      this.loadMikroCatalogLookups();
    }
    if (tab === 'brand-catalog' && !this.brandCatalogLoadedOnce()) {
      void this.loadBrandCatalog(0);
    }
  }

  protected setManagementTab(tab: 'stores' | 'brands' | 'categories' | 'overrides' | 'brand-catalog' | 'tree' | 'pos-queue'): void {
    this.activeManagementTab.set(tab);
    if ((tab === 'brands' || tab === 'categories' || tab === 'overrides' || tab === 'brand-catalog') && !this.mikroCatalogLookups()) {
      this.loadMikroCatalogLookups();
    }
    if (tab === 'brand-catalog' && !this.brandCatalogLoadedOnce()) {
      void this.loadBrandCatalog(0);
    }
  }

  protected loadMikroCatalogLookups(force = false): void {
    if (!this.canDetail() || this.loadingMikroCatalogLookups()) return;
    if (!force && this.mikroCatalogLookups()) return;

    this.loadingMikroCatalogLookups.set(true);
    this.service
      .getTrendyolGoMikroCatalogLookups()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingMikroCatalogLookups.set(false))
      )
      .subscribe({
        next: (lookups: ITrendyolGoMikroCatalogLookupsApiDto) => this.mikroCatalogLookups.set(lookups),
        error: () => undefined
      });
  }

  protected isDeletingManagementItem(id: string | null | undefined): boolean {
    if (!id) return false;
    return this.deletingManagementIds().has(id);
  }

  private setManagementDeleting(id: string, deleting: boolean): void {
    this.deletingManagementIds.update((current) => {
      const next = new Set(current);
      if (deleting) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  protected loadManagement(force = false): void {
    if (!this.canDetail()) return;
    if (this.loadingManagement()) {
      if (force) {
        this.managementReloadQueued = true;
      }
      return;
    }
    if (!this.mikroCatalogLookups()) {
      this.loadMikroCatalogLookups();
    }

    const requestSeq = this.managementMutationSeq;
    this.managementReloadQueued = false;
    this.loadingManagement.set(true);
    this.service
      .getTrendyolGoManagement(this.managementCategorySearch.value)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loadingManagement.set(false);
          if (this.managementReloadQueued && !this.componentDestroyed) {
            this.managementReloadQueued = false;
            this.loadManagement();
          }
        })
      )
      .subscribe({
        next: (overview: ITrendyolGoAdministrationOverviewApiDto) => {
          if (requestSeq !== this.managementMutationSeq) {
            this.managementReloadQueued = true;
            return;
          }
          const normalizedOverview: ITrendyolGoAdministrationOverviewApiDto = {
            ...overview,
            brandMappings: (overview.brandMappings ?? []).filter((item) => item.isActive !== false),
            categoryMappings: (overview.categoryMappings ?? []).filter((item) => item.isActive !== false),
            productOverrides: (overview.productOverrides ?? []).filter((item) => item.isActive !== false),
            productBrandOverrides: (overview.productBrandOverrides ?? []).filter((item) => item.isActive !== false)
          };
          this.managementOverview.set(normalizedOverview);
          this.branchPosSyncTasks.set(normalizedOverview.branchPosSyncTasks ?? []);
          this.managementSettingsForm.patchValue({
            priceListNo: normalizedOverview.runtimeSettings.priceListNo,
            paymentPlanNo: normalizedOverview.runtimeSettings.paymentPlanNo,
            stockReserveQuantity: normalizedOverview.runtimeSettings.stockReserveQuantity,
            branchPosPriceSyncEnabled: normalizedOverview.runtimeSettings.branchPosPriceSyncEnabled,
            useStockSummaryTable: normalizedOverview.runtimeSettings.useStockSummaryTable ?? true
          }, { emitEvent: false });
          void this.loadOverrideProductsMetadata(normalizedOverview);
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Trendyol Go yonetim bilgileri alinamadi.'))
      });
  }

  private async loadOverrideProductsMetadata(overview: ITrendyolGoAdministrationOverviewApiDto): Promise<void> {
    const codes = Array.from(new Set([
      ...(overview.productOverrides ?? []).map((item) => item.stockCode?.trim() || ''),
      ...(overview.productBrandOverrides ?? []).map((item) => item.stockCode?.trim() || '')
    ].filter(Boolean)));
    if (!codes.length) return;

    this.loadingOverrideProducts.set(true);
    try {
      const products = await firstValueFrom(this.service.lookupTrendyolGoProductsByStockCodes(codes));
      const map: Record<string, ITrendyolGoMikroProductInfoApiDto> = { ...this.overrideProductsByCode() };
      for (const product of products ?? []) {
        if (product.stockCode) {
          map[product.stockCode.trim().toLocaleUpperCase('tr-TR')] = product;
        }
      }
      this.overrideProductsByCode.set(map);
    } catch {
      // ignore metadata enrichment failure
    } finally {
      this.loadingOverrideProducts.set(false);
    }
  }

  protected getOverrideProductInfo(stockCode: string): ITrendyolGoMikroProductInfoApiDto | null {
    return this.overrideProductsByCode()[stockCode.trim().toLocaleUpperCase('tr-TR')] ?? null;
  }

  protected getMikroBrandProductCount(code: string): number {
    return this.mikroBrandProductCountByCode().get(code.trim().toLocaleUpperCase('tr-TR')) ?? 0;
  }

  protected getMikroCategoryProductCount(code: string): number {
    return this.mikroCategoryProductCountByCode().get(code.trim().toLocaleUpperCase('tr-TR')) ?? 0;
  }

  protected getBrandCatalogMikroUsage(trendyolBrandId: number): readonly string[] {
    return this.brandCatalogMikroUsageMap().get(trendyolBrandId) ?? EMPTY_STRING_ARRAY;
  }

  protected isPotentiallyInactiveBrand(brandId?: number | null): boolean {
    return brandId === 7542;
  }

  protected async loadBrandCatalog(page = 0): Promise<void> {
    if (!this.canList() || this.brandCatalogLoading()) return;
    const safePage = Math.max(0, page);
    const search = this.brandCatalogSearch().trim();

    this.brandCatalogLoading.set(true);
    this.brandCatalogPage.set(safePage);
    try {
      const response = await firstValueFrom(
        this.service.getTrendyolGoBrands({
          page: search ? 0 : safePage,
          size: 100,
          name: search || undefined
        })
      );
      const found = this.parseTrendyolBrandOptions(response);
      this.brandCatalogItems.set(found);
      this.brandCatalogHasMore.set(!search && found.length >= 100);
      this.brandCatalogLoadedOnce.set(true);
    } catch (error: unknown) {
      this.brandCatalogItems.set([]);
      this.setFeedback('error', getErrorMessage(error, 'Trendyol marka listesi alınamadı.'));
    } finally {
      this.brandCatalogLoading.set(false);
    }
  }

  protected searchBrandCatalog(): void {
    void this.loadBrandCatalog(0);
  }

  protected clearBrandCatalogSearch(): void {
    this.brandCatalogSearch.set('');
    void this.loadBrandCatalog(0);
  }

  protected useBrandFromCatalog(brand: { id: number; name: string }): void {
    this.pickManagementBrand(brand);
    this.setManagementTab('brands');
    this.setFeedback('info', `#${brand.id} ${brand.name} seçildi. Şimdi sol taraftan eşlenecek Mikro markasını seçip kaydedin.`);
  }

  protected async searchManagementCatOverrideProducts(): Promise<void> {
    const term = this.managementCatOverrideProductSearch().trim();
    if (!term || this.managementCatOverrideProductSearching()) return;
    this.managementCatOverrideProductSearching.set(true);
    try {
      const found = await firstValueFrom(this.service.searchTrendyolGoMikroProducts(term, 25));
      this.managementCatOverrideProductResults.set(found ?? []);
    } catch {
      this.managementCatOverrideProductResults.set([]);
    } finally {
      this.managementCatOverrideProductSearching.set(false);
    }
  }

  protected pickManagementCatOverrideProduct(product: ITrendyolGoMikroProductInfoApiDto): void {
    this.managementProductOverrideForm.patchValue({ stockCode: product.stockCode });
    this.overrideProductsByCode.update((current) => ({
      ...current,
      [product.stockCode.trim().toLocaleUpperCase('tr-TR')]: product
    }));
    this.managementCatOverrideProductResults.set([]);
    this.managementCatOverrideProductSearch.set(`${product.stockCode} — ${product.productName}`);
  }

  protected async searchManagementBrandOverrideProducts(): Promise<void> {
    const term = this.managementBrandOverrideProductSearch().trim();
    if (!term || this.managementBrandOverrideProductSearching()) return;
    this.managementBrandOverrideProductSearching.set(true);
    try {
      const found = await firstValueFrom(this.service.searchTrendyolGoMikroProducts(term, 25));
      this.managementBrandOverrideProductResults.set(found ?? []);
    } catch {
      this.managementBrandOverrideProductResults.set([]);
    } finally {
      this.managementBrandOverrideProductSearching.set(false);
    }
  }

  protected pickManagementBrandOverrideProduct(product: ITrendyolGoMikroProductInfoApiDto): void {
    this.managementBrandOverrideStockCodes.set([product.stockCode]);
    this.managementBrandOverrideBulkLabel.set(`${product.stockCode} — ${product.productName}`);
    this.overrideProductsByCode.update((current) => ({
      ...current,
      [product.stockCode.trim().toLocaleUpperCase('tr-TR')]: product
    }));
    this.managementBrandOverrideProductResults.set([]);
    this.managementBrandOverrideProductSearch.set('');
    const prefix = extractTrendyolGoProductBrandPrefix(product.productName);
    if (prefix && !this.managementBrandOverrideTrendyolSearch().trim()) {
      this.managementBrandOverrideTrendyolSearch.set(prefix);
      void this.searchManagementBrandOverrideTrendyolBrands();
    }
  }

  protected editProductBrandOverride(item: ITrendyolGoProductBrandOverrideApiDto): void {
    const info = this.getOverrideProductInfo(item.stockCode);
    this.managementBrandOverrideStockCodes.set([item.stockCode]);
    this.managementBrandOverrideBulkLabel.set(
      info ? `${item.stockCode} — ${info.productName}` : item.stockCode
    );
    this.managementBrandOverridePickedBrand.set({
      id: item.trendyolBrandId,
      name: item.trendyolBrandName || `Marka #${item.trendyolBrandId}`
    });
    const hint = info ? extractTrendyolGoProductBrandPrefix(info.productName) : (item.trendyolBrandName || '');
    if (hint) {
      this.managementBrandOverrideTrendyolSearch.set(hint);
      void this.searchManagementBrandOverrideTrendyolBrands();
    }
  }

  protected startBulkReplaceProductBrandOverrides(group: { brandId: number; brandName: string; stockCodes: string[] }): void {
    this.managementBrandOverrideStockCodes.set([...group.stockCodes]);
    this.managementBrandOverrideBulkLabel.set(
      `Toplu Değişim: #${group.brandId} ${group.brandName} (${group.stockCodes.length} ürün)`
    );
    this.managementBrandOverridePickedBrand.set(null);
    this.managementBrandOverrideTrendyolSearch.set('');
    this.managementBrandOverrideTrendyolResults.set([]);
  }

  protected resetManagementProductBrandOverrideForm(): void {
    this.managementBrandOverrideStockCodes.set([]);
    this.managementBrandOverrideBulkLabel.set(null);
    this.managementBrandOverridePickedBrand.set(null);
    this.managementBrandOverrideProductSearch.set('');
    this.managementBrandOverrideProductResults.set([]);
    this.managementBrandOverrideTrendyolSearch.set('');
    this.managementBrandOverrideTrendyolResults.set([]);
  }

  protected async searchManagementBrandOverrideTrendyolBrands(): Promise<void> {
    const term = this.managementBrandOverrideTrendyolSearch().trim();
    if (!term || this.managementBrandOverrideTrendyolSearching()) return;
    this.managementBrandOverrideTrendyolSearching.set(true);
    try {
      const response = await firstValueFrom(
        this.service.getTrendyolGoBrands({ page: 0, size: 30, name: term })
      );
      this.managementBrandOverrideTrendyolResults.set(this.parseTrendyolBrandOptions(response));
    } catch {
      this.managementBrandOverrideTrendyolResults.set([]);
    } finally {
      this.managementBrandOverrideTrendyolSearching.set(false);
    }
  }

  protected async saveManagementProductBrandOverride(): Promise<void> {
    const codes = this.managementBrandOverrideStockCodes();
    const brand = this.managementBrandOverridePickedBrand();
    if (!this.canUpdate() || !codes.length || !brand || this.busyAction()) return;

    this.busyAction.set('management-brand-override-save');
    try {
      const saved = await firstValueFrom(this.service.upsertTrendyolGoProductBrandOverrides({
        stockCodes: [...codes],
        trendyolBrandId: brand.id,
        trendyolBrandName: brand.name
      }));
      this.managementMutationSeq++;
      const savedList: readonly ITrendyolGoProductBrandOverrideApiDto[] = saved ?? [];
      if (savedList.length) {
        const byCode = new Map<string, ITrendyolGoProductBrandOverrideApiDto>(
          savedList.map((row) => [row.stockCode.trim().toLocaleUpperCase('tr-TR'), row])
        );
        this.managementOverview.update((current) => {
          if (!current) return current;
          const remaining = (current.productBrandOverrides ?? []).filter(
            (row) => !byCode.has(row.stockCode.trim().toLocaleUpperCase('tr-TR'))
          );
          return {
            ...current,
            productBrandOverrides: [...savedList, ...remaining]
          };
        });
      }
      this.setFeedback('success', `${codes.length} ürün için marka istisnası (#${brand.id} ${brand.name}) kaydedildi.`);
      this.resetManagementProductBrandOverrideForm();
      this.loadManagement(true);
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'Ürün marka istisnası kaydedilemedi.'));
    } finally {
      this.busyAction.set(null);
    }
  }

  protected async deleteSelectedProductBrandOverrides(): Promise<void> {
    const targets = this.selectedExistingBrandOverrides();
    if (!this.canUpdate() || !targets.length || this.busyAction()) return;

    const confirmed = await this.confirmDialog.confirm({
      title: `${targets.length} ürün marka istisnası kaldırılsın mı?`,
      message: `Seçili ${targets.length} ürünün özel marka istisnası silinecek ve bu ürünler genel marka kurallarıyla değerlendirilecek.`,
      confirmText: `${targets.length} İstisnayı Kaldır`,
      tone: 'danger'
    });
    if (!confirmed) return;

    this.busyAction.set('management-brand-override-bulk-delete');
    for (const item of targets) {
      this.setManagementDeleting(item.id, true);
    }

    const removedIds = new Set<string>();
    const removedCodes = new Set<string>();
    let firstError: unknown = null;

    try {
      for (const item of targets) {
        try {
          await firstValueFrom(this.service.deleteTrendyolGoProductBrandOverride(item.id));
          removedIds.add(item.id);
          removedCodes.add(item.stockCode.trim().toLocaleUpperCase('tr-TR'));
        } catch (error: unknown) {
          if (!firstError) firstError = error;
        } finally {
          this.setManagementDeleting(item.id, false);
        }
      }

      if (removedIds.size > 0) {
        this.managementMutationSeq++;
        this.managementOverview.update((current) => {
          if (!current) return current;
          return {
            ...current,
            productBrandOverrides: (current.productBrandOverrides ?? []).filter(
              (row) =>
                !removedIds.has(row.id) &&
                !removedCodes.has(row.stockCode.trim().toLocaleUpperCase('tr-TR'))
            )
          };
        });
        const remainingCodes = this.managementBrandOverrideStockCodes().filter(
          (code) => !removedCodes.has(code.trim().toLocaleUpperCase('tr-TR'))
        );
        if (!remainingCodes.length) {
          this.resetManagementProductBrandOverrideForm();
        } else {
          this.managementBrandOverrideStockCodes.set(remainingCodes);
        }
        this.loadManagement(true);
      }

      if (firstError) {
        const prefix = removedIds.size > 0 ? `${removedIds.size} istisna kaldırıldı; kalanlarda hata: ` : '';
        this.setFeedback('error', `${prefix}${getErrorMessage(firstError, 'Bazı ürün marka istisnaları kaldırılamadı.')}`);
      } else {
        this.setFeedback('success', `${removedIds.size} ürün marka istisnası kaldırıldı.`);
      }
    } finally {
      this.busyAction.set(null);
    }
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
    this.managementStoreFormOpen.set(true);
  }

  protected openNewManagementStoreForm(): void {
    this.resetManagementStoreForm();
    this.managementStoreFormOpen.set(true);
  }

  protected closeManagementStoreForm(): void {
    this.resetManagementStoreForm();
    this.managementStoreFormOpen.set(false);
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
        this.closeManagementStoreForm();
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

  protected getMikroBrandDisplayName(code: string): string {
    return this.mikroBrandNameByCode().get(code.trim().toLocaleUpperCase('tr-TR')) ?? '';
  }

  protected getMikroCategoryDisplayName(code: string): string {
    return this.mikroCategoryNameByCode().get(code.trim().toLocaleUpperCase('tr-TR')) ?? '';
  }

  protected isMikroBrandMapped(code: string): boolean {
    return this.mappedMikroBrandCodes().has(code.trim().toLocaleUpperCase('tr-TR'));
  }

  protected isMikroCategoryMapped(code: string): boolean {
    return this.mappedMikroCategoryCodes().has(code.trim().toLocaleUpperCase('tr-TR'));
  }

  protected pickManagementMikroBrand(item: ITrendyolGoMikroLookupItemApiDto): void {
    this.selectedManagementMikroBrand.set(item);
    this.managementBrandMappingForm.patchValue({ mikroBrandCode: item.code });
    this.managementBrandSearchQuery.set(item.name || item.code);
    void this.searchManagementBrands();
  }

  protected async pickManagementBrandAsUnbranded(): Promise<void> {
    const unbranded = await this.ensureUnbrandedOptionLoaded();
    if (unbranded) {
      this.pickManagementBrand(unbranded);
    } else {
      this.managementBrandSearchQuery.set('Markasiz');
      void this.searchManagementBrands();
    }
  }

  protected pickManagementMikroCategory(item: ITrendyolGoMikroLookupItemApiDto): void {
    this.selectedManagementMikroCategory.set(item);
    this.managementCategoryMappingForm.patchValue({ mikroCategoryCode: item.code });
    this.managementTrendyolCategorySearch.set('');
  }

  protected pickManagementTrendyolCategory(categoryId: number): void {
    this.managementCategoryMappingForm.patchValue({ categoryId });
    this.managementCategoryFormSelectedId.set(categoryId);
  }

  protected pickManagementProductTrendyolCategory(categoryId: number): void {
    this.managementProductOverrideForm.patchValue({ categoryId });
    this.managementProductOverrideSelectedId.set(categoryId);
  }

  protected editCategoryMapping(item: ITrendyolGoCategoryMappingApiDto): void {
    this.managementCategoryMappingForm.reset({
      id: item.id,
      mikroCategoryCode: item.mikroCategoryCode,
      mikroMainGroupCode: item.mikroMainGroupCode ?? '',
      categoryId: item.categoryId
    });
    this.managementCategoryFormSelectedId.set(item.categoryId);
    const lookup = this.mikroCatalogLookups()?.categories.find(
      (cat) => cat.code.trim().toLocaleUpperCase('tr-TR') === item.mikroCategoryCode.trim().toLocaleUpperCase('tr-TR')
    ) ?? null;
    this.selectedManagementMikroCategory.set(lookup);
  }

  protected resetCategoryMappingForm(): void {
    this.managementCategoryMappingForm.reset({
      id: null,
      mikroCategoryCode: '',
      mikroMainGroupCode: '',
      categoryId: null
    });
    this.managementCategoryFormSelectedId.set(null);
    this.selectedManagementMikroCategory.set(null);
    this.managementMikroCategorySearch.set('');
    this.managementTrendyolCategorySearch.set('');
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
      next: (saved: ITrendyolGoCategoryMappingApiDto) => {
        this.managementMutationSeq++;
        if (saved) {
          this.managementOverview.update((current) => {
            if (!current) return current;
            const remaining = current.categoryMappings.filter(
              (row) => row.id !== saved.id && row.id !== value.id
            );
            return { ...current, categoryMappings: [saved, ...remaining] };
          });
        }
        this.setFeedback('success', 'Mikro kategori eşlemesi kaydedildi.');
        this.resetCategoryMappingForm();
        this.loadManagement(true);
      },
      error: (error: unknown) =>
        this.setFeedback('error', getErrorMessage(error, 'Kategori eşlemesi kaydedilemedi.'))
    });
  }

  protected async deleteCategoryMapping(item: ITrendyolGoCategoryMappingApiDto): Promise<void> {
    if (!this.canUpdate() || this.isDeletingManagementItem(item.id)) return;
    if (!await this.confirmDialog.confirm({
      title: 'Kategori eşlemesi kaldırılsın mı?',
      message: `${item.mikroCategoryCode} eşlemesi kaldırılınca ilgili yeni ürünler tekrar eşleme bekler.`,
      confirmText: 'Kaldır',
      tone: 'danger'
    })) return;

    this.setManagementDeleting(item.id, true);
    try {
      await firstValueFrom(this.service.deleteTrendyolGoCategoryMapping(item.id));
      this.managementMutationSeq++;
      this.managementOverview.update((current) => {
        if (!current) return current;
        return {
          ...current,
          categoryMappings: current.categoryMappings.filter((row) => row.id !== item.id)
        };
      });
      if (this.managementCategoryMappingForm.controls.id.value === item.id) {
        this.resetCategoryMappingForm();
      }
      this.setFeedback('success', 'Kategori eşlemesi kaldırıldı.');
      this.loadManagement(true);
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'Kategori eşlemesi kaldırılamadı.'));
    } finally {
      this.setManagementDeleting(item.id, false);
    }
  }

  protected editBrandMapping(item: ITrendyolGoBrandMappingApiDto): void {
    this.managementBrandMappingForm.reset({
      id: item.id,
      mikroBrandCode: item.mikroBrandCode,
      trendyolBrandId: item.trendyolBrandId,
      trendyolBrandName: item.trendyolBrandName ?? ''
    });
    const lookup = this.mikroCatalogLookups()?.brands.find(
      (brand) => brand.code.trim().toLocaleUpperCase('tr-TR') === item.mikroBrandCode.trim().toLocaleUpperCase('tr-TR')
    ) ?? null;
    this.selectedManagementMikroBrand.set(lookup);
  }

  protected resetBrandMappingForm(): void {
    this.managementBrandMappingForm.reset({
      id: null,
      mikroBrandCode: '',
      trendyolBrandId: null,
      trendyolBrandName: ''
    });
    this.selectedManagementMikroBrand.set(null);
    this.managementMikroBrandSearch.set('');
    this.managementBrandSearchQuery.set('');
    this.managementBrandSearchResults.set([]);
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
      next: (saved: ITrendyolGoBrandMappingApiDto) => {
        this.managementMutationSeq++;
        if (saved) {
          this.managementOverview.update((current) => {
            if (!current) return current;
            const remaining = current.brandMappings.filter(
              (row) => row.id !== saved.id && row.id !== value.id
            );
            return { ...current, brandMappings: [saved, ...remaining] };
          });
        }
        this.setFeedback('success', 'Mikro ve Trendyol marka eşlemesi kaydedildi. Sonraki katalog işlemleri bu eşlemeyi yerel veritabanından kullanacak.');
        this.resetBrandMappingForm();
        this.loadManagement(true);
      },
      error: (error: unknown) =>
        this.setFeedback('error', getErrorMessage(error, 'Marka eşlemesi kaydedilemedi.'))
    });
  }

  protected async deleteBrandMapping(item: ITrendyolGoBrandMappingApiDto): Promise<void> {
    if (!this.canUpdate() || this.isDeletingManagementItem(item.id)) return;
    if (!await this.confirmDialog.confirm({
      title: 'Marka eşlemesi kaldırılsın mı?',
      message: `${item.mikroBrandCode} markasındaki yeni ürünler tekrar marka eşlemesi bekleyebilir.`,
      confirmText: 'Kaldır',
      tone: 'danger'
    })) return;

    this.setManagementDeleting(item.id, true);
    try {
      await firstValueFrom(this.service.deleteTrendyolGoBrandMapping(item.id));
      this.managementMutationSeq++;
      this.managementOverview.update((current) => {
        if (!current) return current;
        return {
          ...current,
          brandMappings: current.brandMappings.filter((row) => row.id !== item.id)
        };
      });
      if (this.managementBrandMappingForm.controls.id.value === item.id) {
        this.resetBrandMappingForm();
      }
      this.setFeedback('success', 'Marka eşlemesi kaldırıldı.');
      this.loadManagement(true);
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'Marka eşlemesi kaldırılamadı.'));
    } finally {
      this.setManagementDeleting(item.id, false);
    }
  }

  protected editProductOverride(item: ITrendyolGoProductCategoryOverrideApiDto): void {
    this.managementProductOverrideForm.reset({
      id: item.id,
      stockCode: item.stockCode,
      categoryId: item.categoryId
    });
    this.managementProductOverrideSelectedId.set(item.categoryId);
  }

  protected resetProductOverrideForm(): void {
    this.managementProductOverrideForm.reset({ id: null, stockCode: '', categoryId: null });
    this.managementProductOverrideSelectedId.set(null);
    this.managementProductTrendyolCategorySearch.set('');
  }

  protected async deleteProductBrandOverride(item: ITrendyolGoProductBrandOverrideApiDto): Promise<void> {
    if (!this.canUpdate() || this.isDeletingManagementItem(item.id)) return;
    if (!await this.confirmDialog.confirm({
      title: 'Ürün marka istisnası kaldırılsın mı?',
      message: `${item.stockCode} stok kodu bundan sonra genel marka kurallarıyla değerlendirilecek.`,
      confirmText: 'Kaldır',
      tone: 'danger'
    })) return;

    this.setManagementDeleting(item.id, true);
    try {
      await firstValueFrom(this.service.deleteTrendyolGoProductBrandOverride(item.id));
      this.managementMutationSeq++;
      const normalizedCode = item.stockCode.trim().toLocaleUpperCase('tr-TR');
      this.managementOverview.update((current) => {
        if (!current) return current;
        return {
          ...current,
          productBrandOverrides: (current.productBrandOverrides ?? []).filter(
            (row) => row.id !== item.id && row.stockCode.trim().toLocaleUpperCase('tr-TR') !== normalizedCode
          )
        };
      });
      const activeCodes = this.managementBrandOverrideStockCodes();
      if (activeCodes.some((code) => code.trim().toLocaleUpperCase('tr-TR') === normalizedCode)) {
        const remaining = activeCodes.filter((code) => code.trim().toLocaleUpperCase('tr-TR') !== normalizedCode);
        if (!remaining.length) {
          this.resetManagementProductBrandOverrideForm();
        } else {
          this.managementBrandOverrideStockCodes.set(remaining);
        }
      }
      this.setFeedback('success', `${item.stockCode} ürün marka istisnası kaldırıldı.`);
      this.loadManagement(true);
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'Ürün marka istisnası kaldırılamadı.'));
    } finally {
      this.setManagementDeleting(item.id, false);
    }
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
      next: (saved: ITrendyolGoProductCategoryOverrideApiDto) => {
        this.managementMutationSeq++;
        if (saved) {
          this.managementOverview.update((current) => {
            if (!current) return current;
            const remaining = current.productOverrides.filter(
              (row) => row.id !== saved.id && row.id !== value.id
            );
            return { ...current, productOverrides: [saved, ...remaining] };
          });
        }
        this.setFeedback('success', 'Ürün kategori istisnası kaydedildi.');
        this.resetProductOverrideForm();
        this.loadManagement(true);
      },
      error: (error: unknown) =>
        this.setFeedback('error', getErrorMessage(error, 'Ürün istisnası kaydedilemedi.'))
    });
  }

  protected async deleteProductOverride(item: ITrendyolGoProductCategoryOverrideApiDto): Promise<void> {
    if (!this.canUpdate() || this.isDeletingManagementItem(item.id)) return;
    if (!await this.confirmDialog.confirm({
      title: 'Ürün istisnası kaldırılsın mı?',
      message: `${item.stockCode} bundan sonra kategori kurallarıyla değerlendirilecek.`,
      confirmText: 'Kaldır',
      tone: 'danger'
    })) return;

    this.setManagementDeleting(item.id, true);
    try {
      await firstValueFrom(this.service.deleteTrendyolGoProductCategoryOverride(item.id));
      this.managementMutationSeq++;
      const normalizedCode = item.stockCode.trim().toLocaleUpperCase('tr-TR');
      this.managementOverview.update((current) => {
        if (!current) return current;
        return {
          ...current,
          productOverrides: current.productOverrides.filter(
            (row) => row.id !== item.id && row.stockCode.trim().toLocaleUpperCase('tr-TR') !== normalizedCode
          )
        };
      });
      if (this.managementProductOverrideForm.controls.id.value === item.id) {
        this.resetProductOverrideForm();
      }
      this.setFeedback('success', `${item.stockCode} ürün kategori istisnası kaldırıldı.`);
      this.loadManagement(true);
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'Ürün istisnası kaldırılamadı.'));
    } finally {
      this.setManagementDeleting(item.id, false);
    }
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

    if (clearFeedback) {
      this.feedback.set(null);
    }
    this.selectedOrder.set(null);
    this.orderDetail.set(null);
    this.closeInvoiceForm();
    const loadedStore = isAllStores ? null : this.selectedStore();
    const loadedScope = isAllStores ? 'Tüm Şubeler' : (loadedStore?.storeName || `Mağaza ${storeId}`);
    this.orderNumberRead.cancel();

    this.ordersRead.run<TrendyolGoJsonDto>(this.service
      .getTrendyolGoOrders({
        storeId: storeId ?? undefined,
        startDate: this.toTimestamp(value.startDate, false),
        endDate: this.toTimestamp(value.endDate, true),
        page: value.page,
        size: value.size,
        status: value.status ? [value.status] : [],
        sortDirection: value.sortDirection
      }), this.loadingOrders, {
        next: (response: TrendyolGoJsonDto) => {
          this.lastOrdersLoad.set({ startDate: value.startDate, endDate: value.endDate, scope: loadedScope,
            loadedAt: new Date().toISOString(), store: loadedStore, allStores: isAllStores });
          this.orderResponse.set(response);
          const rows = this.extractRows(response);
          this.orders.set(rows);
          this.invoiceLimits.set(null);
          this.invoiceOpenOrderKey.set(null);

          this.expandedOrderKeys.set(new Set());
        },
        error: (error: unknown) => {
          this.orders.set([]);
          this.orderResponse.set(null);
          if (this.activeView() === 'orders') this.setFeedback('error', getErrorMessage(error, 'Siparişler alınamadı.'));
        }
      });
  }

  protected setOrdersScope(scope: 'all' | 'selected'): void {
    if (scope === 'all' && !this.canAccessAllStores()) return;
    if (this.ordersScope() === scope) return;
    this.ordersScope.set(scope);
    this.filterForm.controls.page.setValue(0);
    if (scope === 'all' || this.selectedStoreId()) {
      this.loadOrders();
    }
  }

  protected getOrderStoreMeta(storeId: number | null | undefined): TrendyolGoStoreMappingDto | null {
    if (!storeId) return null;
    return this.storesById().get(storeId) ?? null;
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

    this.ordersRead.cancel();
    this.orderNumberRead.run<TrendyolGoJsonDto>(this.service
      .getTrendyolGoOrderByNumber(orderNumber)
      , this.loadingDetail, {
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

          this.orderCustomerSearch.set('');
          this.orderOnlyAlternative.set(false);
          this.filterForm.controls.page.setValue(0, { emitEvent: false });
          this.orders.set(resolved);
          this.lastOrdersLoad.set({ startDate: '', endDate: '', scope: `Sipariş No: ${orderNumber}`,
            loadedAt: new Date().toISOString(), store: null, allStores: true });
          this.expandedOrderKeys.set(new Set(resolved.map(row => buildTrendyolGoOrderCardView(row).key)));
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
      const loaded = this.lastOrdersLoad();
      const options = buildTrendyolGoOrderExport(cards, this.stores(),
        loaded?.store ?? null, loaded?.allStores ?? true, this.formatDateIso(new Date()));
      await exportRowsToExcel(options);
      this.setFeedback('success', `${loaded?.scope || 'Siparişler'} — ${cards.length} sipariş (${options.rows.length} satır) Excel'e aktarıldı.`);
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
    this.orderNumberRead.cancel();
    this.closeInvoiceForm();
    this.selectedOrder.set(order);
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

    this.orderNumberRead.run<TrendyolGoJsonDto>(this.service
      .getTrendyolGoOrderByNumber(orderNumber)
      , this.loadingDetail, {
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
      .getTrendyolGoInvoiceAmount(orderId, this.getPackageId(order))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (this.busyAction() === `limits:${orderId}`) this.busyAction.set(null);
        })
      )
      .subscribe({
        next: (limits: TrendyolGoJsonDto) => {
          if (this.selectedOrder() !== order || this.invoiceOpenOrderKey() !== cardKey) return;
          this.invoiceLimits.set(limits);
          const suggestedAmount = this.getNumericValue(limits, 'invoiceAmount', 'suggestedAmount', 'totalPrice', 'maxAmount', 'maximumAmount');
          if (suggestedAmount !== null) {
            this.invoiceForm.controls.invoiceAmount.setValue(suggestedAmount);
          }
        },
        error: (error: unknown) => {
          if (this.selectedOrder() !== order || this.invoiceOpenOrderKey() !== cardKey) return;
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
      if (!this.canViewWorkflows()) {
        this.setFeedback('error', 'Sonuç sorgulamak için işlem takibi ve tüm depolar yetkisi gerekir.');
        return;
      }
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
    const storeId = this.selectedStore()?.storeId;
    if (!storeId) { this.setFeedback('error', 'Ürün şablonu için mağaza seçin.'); return; }
    this.productBatchForm.controls.body.setValue(buildTrendyolGoProductBatchTemplate(this.productBatchForm.controls.action.value, storeId));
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
          this.setFeedback('info', result.message?.trim() || (this.directMode() ? 'Önizleme kontrol edildi.' : 'Önizleme arka planda hazırlanıyor.'));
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
          const outcome = result.directOutcome;
          if (outcome) {
            this.setFeedback(outcome.success ? 'success' : 'error', [
              `Trendyol onaylı ${outcome.confirmedCount}, reddedilen ${outcome.rejectedCount}, doğrulanamayan ${outcome.unconfirmedCount}.`,
              outcome.posError || `Kasaya yazılan ${outcome.posWrittenCount}.`,
              outcome.packages.find(p => p.error)?.error
            ].filter(Boolean).join(' '));
            return;
          }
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
    if (!batchId || !this.canViewWorkflows()) return;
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

  protected readonly getBatchFailedItems = parseTrendyolGoBatchFailedItems;

  protected getMissingCatalogInfo(batchResult: unknown): { storeId: number | null; barcodes: string[] } {
    return parseTrendyolGoMissingCatalogInfo(batchResult, this.selectedStoreId());
  }

  protected catalogRecoveryMessage(batchId: string): string {
    if (!this.directDispatchAutoCatalogEnabled()) {
      return '';
    }

    const workflow = this.workflowByBatchId().get(batchId);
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

    const issues = this.getWorkflowSummaryView(workflow).issues;
    const issue = issues.find(item => item.source === 'furpa') ?? issues[0];
    return issue?.recommendedAction || 'Mağaza kataloğundaki barkodu ve ürün eşlemelerini kontrol edin.';
  }

  protected async autoCreateFromBatch(storeId: number | null, barcodes: string[]): Promise<void> {
    const targetStoreId = storeId || this.selectedStoreId();
    if (!targetStoreId || !barcodes.length || !this.canCreateCatalog() || this.busyAction()) {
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

  protected readonly getBatchSummary = parseTrendyolGoBatchSummary;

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

    const { mode, sinceDate, search, syncWebProductPrices } = this.directPriceStockForm.getRawValue();
    const requestId = ++this.directPreviewRequestId;
    this.loadingDirectPreview.set(true);
    this.directDispatchResult.set(null);

    this.service
      .getTrendyolGoDirectPriceStockPreview({
        storeId,
        mode,
        syncWebProductPrices,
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
          if (!syncWebProductPrices) this.selectedDirectBarcodes.set(new Set());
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

  protected clearDirectBarcodeSelection(): void {
    this.selectedDirectBarcodes.set(new Set());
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

  protected readonly selectAllDirectStores = () => this.queueControls.selectAll(this.selectedDirectStoreIds);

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

  protected readonly dispatchDirectPriceStock = () =>
    this.queueControls.runDispatch(this.busyAction, () => this.executeDirectPriceStock());

  private async executeDirectPriceStock(): Promise<void> {
    if (!this.canUpdate() || this.componentDestroyed) return;
    const { targetScope, mode, sinceDate, search, autoCreateMissingCatalog: catalogRequested, syncWebProductStocks, syncWebProductPrices } = this.directPriceStockForm.getRawValue();
    const autoCreateMissingCatalog = !this.directMode() && catalogRequested;
    const isAllStores = targetScope === 'all';
    const isMultipleStores = targetScope === 'multiple';
    const selectedSingleStore = this.selectedStore();
    const bulkStores = isAllStores ? await this.queueControls.loadBulkStores() : null;
    if (this.componentDestroyed || (isAllStores && bulkStores === null)) return;
    const targetStores: TrendyolGoStoreMappingDto[] = isAllStores
      ? [...(bulkStores ?? [])]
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
    const modeLabel = syncWebProductPrices
      ? 'Webe açık ürünlerin fiyat ve stokları'
      : mode === 'changed' ? `Fiyat Günü: ${sinceDate || 'Bugün'}` : 'Tüm Aktif Fiyatlar ve Stoklar';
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

    const saleOffNote = mode === 'changed'
      ? `${sinceDate || 'Bugün'} tarihinde satışa kapatılan ürünler de seçim kapsamına göre satıştan kaldırılacak.`
      : 'Kapsamdaki satışa kapalı ürünler için kapatma isteği de gönderilecek.';
    const notes = [targetLabel, modeLabel];
    if (selectedBarcodes.length) notes.push(`Fiyat ve stok yalnızca seçili ${selectedBarcodes.length} barkod için gönderilecek.`);
    else if (!search.trim()) notes.push(scopeDetail);
    if (search.trim()) notes.push(`Fiyat ve stok için “${search.trim()}” arama filtresi de uygulanacak.`);
    if (syncWebProductPrices) {
      notes.push('Bu kapsamdaki aktif web ürünleri fiyat değişmemiş olsa da gönderilecek.');
      if (this.isBranchPosSyncEnabled()) notes.push('Onaylanan fiyatlar şube kasasına da aktarılır.');
    } else if (syncWebProductStocks) {
      notes.push('Seçim ve arama dışında kalan diğer aktif web ürünlerinin de sadece stokları gönderilecek. Bu ek paketler kasaya yazılmaz.');
    }
    if (autoCreateMissingCatalog) notes.push('Katalogda eksik olan uygun ürünler için kayıt açılması denenecek.');
    notes.push(saleOffNote, 'Devam edilsin mi?');
    const confirmed = await this.confirmDialog.confirm({
      title: 'Gönderim Onayı',
      message: notes.join('\n'),
      confirmText: 'Gönder',
      tone: 'warning'
    });

    if (!confirmed || this.componentDestroyed) {
      return;
    }

    const sessionId = ++this.directDispatchSessionSeq;
    this.queueControls.beginSession();
    this.directDispatchAbortFlag = false;
    this.workflowPollAttempt = 0;
    this.directDispatchCompletionNotified = false;
    this.directDispatchAutoCatalogEnabled.set(autoCreateMissingCatalog);
    this.liveSource.set('all');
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
          enforceBulkStoreEligibility: isAllStores,
          storeIds: [store.storeId],
          mode,
          sinceDate: normalizedSinceDate,
          search: normalizedSearch,
          barcodes: normalizedBarcodes,
          autoCreateMissingCatalog,
          syncWebProductStocks: syncWebProductStocks && !syncWebProductPrices,
          syncWebProductPrices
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
              success: false,
              errorMessage: 'Şube sonucu doğrulanamadı. Tekrar göndermeden önce Trendyol kaydını kontrol edin.',
              batchRequestIds: [],
              catalogBatchRequestIds: [],
              workflowStatus: 'Failed'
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

          // Polling continues while sending. Avoid reloading both queues for each fast group of stores.
          if (resultByStoreId.size === 1 || (resultByStoreId.size % 3 === 0 &&
            Date.now() - this.lastWorkflowRefreshAtMs() >= 6000)) {
            this.loadBatchWorkflows();
          }
        } catch (error: unknown) {
          if (this.componentDestroyed || sessionId !== this.directDispatchSessionSeq) {
            return;
          }

          const uncertain = !(error instanceof HttpErrorResponse) || error.status === 0 || error.status === 408 || error.status >= 500;
          const connection = error instanceof HttpErrorResponse && [0, 408, 502, 503, 504].includes(error.status);
          const errorMessage = uncertain
            ? (connection ? 'Bağlantı sorunu. ' : '') + 'Gönderim sonucu doğrulanamadı. Tekrar göndermeden önce Trendyol ve şube kasasını kontrol edin.'
            : getErrorMessage(error, 'Gönderim isteği kabul edilmedi. Girilen bilgileri kontrol edin.');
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
            workflowStatus: uncertain ? (this.directMode() ? 'DirectUnknown' : 'Unconfirmed') : 'Failed'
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
        if (this.loadingBatchWorkflows()) this.workflowReloadPending = true;
        else this.loadBatchWorkflows();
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
    if (!batchId || !this.canViewWorkflows()) return;

    const matchedWorkflow = this.workflowByBatchId().get(batchId) ?? workflow ?? null;
    this.batchDetailBatchId.set(batchId);
    this.batchDetailWorkflow.set(matchedWorkflow);
    this.batchDetailError.set('');
    this.batchDetailSearch.set('');
    this.batchDetailPage.set(0);
    this.batchDetailErrorCategory.set('all');
    this.batchDetailModalOpen.set(true);

    const cached = this.priceStockBatchResults()[batchId];
    if (cached && !forceRefresh && isTrendyolGoTerminalStatus(this.getBatchSummary(cached)?.rawStatus || '')) {
      const failedCount = parseTrendyolGoBatchItems(cached).filter((item) => item.isFailed).length;
      this.batchDetailFilter.set(failedCount > 0 ? 'failed' : 'all');
      this.batchDetailLoading.set(false);
      void this.loadBatchDetailProducts(forceRefresh);
      return;
    }

    this.batchDetailFilter.set('all');
    this.batchDetailLoading.set(true);
    this.service.getTrendyolGoProductBatchRequest(batchId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => { if (this.batchDetailBatchId() === batchId) this.batchDetailLoading.set(false); })
      )
      .subscribe({
        next: (result: TrendyolGoJsonDto) => {
          this.priceStockBatchResults.update((current) => ({
            ...current,
            [batchId]: result
          }));
          const failedCount = parseTrendyolGoBatchItems(result).filter((item) => item.isFailed).length;
          if (this.batchDetailBatchId() !== batchId) return;
          this.batchDetailFilter.set(failedCount > 0 ? 'failed' : 'all');
          void this.loadBatchDetailProducts(forceRefresh);
        },
        error: (error: unknown) => {
          if (this.batchDetailBatchId() === batchId) this.batchDetailError.set(getErrorMessage(error, 'Paket sonucu Trendyol Go üzerinden alınamadı.'));
        }
      });
  }

  protected closeBatchDetailModal(): void {
    this.batchDetailModalOpen.set(false);
  }

  protected onBatchDetailSearch(event: Event): void {
    this.batchDetailSearch.set((event.target as HTMLInputElement | null)?.value ?? '');
    this.batchDetailPage.set(0);
  }

  private seedReportProducts(): void {
    this.reportProducts.seed([...(this.directPreview()?.items ?? []), ...(this.priceStockPreview()?.items ?? []),
      ...(this.catalogSyncPreview()?.items ?? []), ...this.storeProducts().map(item => ({ ...item, productName: item.title }))]);
  }

  private async loadBatchDetailProducts(retry = false): Promise<void> {
    this.seedReportProducts();
    await this.reportProducts.load(this.batchDetailAllItems().map(item => item.barcode), retry);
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

    this.exportingFailedExcel.set(true);
    try {
      this.seedReportProducts();
      await this.reportProducts.load(failedItems.map(item => item.barcode));
      const recoveryIds = trendyolGoRecoveryBatchIds(this.directDispatchModalRows()).filter(id => !this.priceStockBatchResults()[id]);
      const fetched = await fetchTrendyolGoReportBatches(this.service, recoveryIds, this.priceStockBatchResults());
      this.priceStockBatchResults.update(current => ({ ...current, ...fetched.results }));
      const currentStatus = buildTrendyolGoRecoveryLookup(fetched.results, this.queueControls.trackedWorkflows(this.batchWorkflows()));
      const packetSummary = this.getBatchSummary(fetched.results[batchId]);
      const rows = failedItems.map(item => ({ warehouseNo, storeName, source: errorSourceText(item.errors), barcode: item.barcode,
        stockCode: (item.stockCode !== '-' ? item.stockCode : '') || this.reportProducts.values().get(item.barcode)?.stockCode || '',
        productName: item.productName || this.reportProducts.values().get(item.barcode)?.productName || '',
        reason: item.reasons.join(' | '), batchRequestId: batchId,
        operation: wf ? this.batchWorkflowKindLabel(wf) : 'Bilinmiyor',
        currentStatus: currentStatus(batchId, wf?.storeId ?? this.selectedStoreId() ?? 0, item.barcode),
        code: item.errors.map(error => error.code).join(' | '), title: item.errors.map(error => error.title).join(' | '),
        action: item.errors.map(error => error.action).join(' | '), rawMessage: item.reasons.join(' | '),
        completeness: this.reportProducts.error() || (Object.keys(fetched.errors).length || packetSummary?.countsUncertain || packetSummary?.pendingItemCount ? 'Eksik rapor: bekleyen veya alınamayan sonuçlar var' : 'Alınan işlem satırları') }));
      const now = new Date();
      const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
      await exportTrendyolGoFailures(`trendyol-go-paket-hatalari-${batchId.slice(0, 8)}-${stamp}`, rows);
      this.setFeedback(rows.some(row => row.completeness !== 'Alınan işlem satırları') ? 'info' : 'success', `${rows.length} hatalı işlem satırı Excel'e aktarıldı. ${rows[0]?.completeness || ''}`);
    } catch (error: unknown) {
      this.setFeedback('error', getErrorMessage(error, 'Excel dosyası oluşturulamadı.'));
    } finally {
      this.exportingFailedExcel.set(false);
    }
  }

  protected isBatchInProgress(rawStatus: string | null | undefined): boolean {
    const normalized = (rawStatus || '').toUpperCase();
    return !isTrendyolGoTerminalStatus(normalized);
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
    this.liveSource.set('all');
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
    failedBatchIds.push(...trendyolGoRecoveryBatchIds(targetRows));

    this.exportingFailedExcel.set(true);
    try {
      const batchResults: Record<string, TrendyolGoJsonDto> = {
        ...this.priceStockBatchResults()
      };
      const fetchErrors: Record<string, string> = {};

      const missingBatchIds = failedBatchIds.filter((id) => !batchResults[id] || this.isBatchInProgress(this.getBatchSummary(batchResults[id])?.rawStatus));
      if (!this.canViewWorkflows()) missingBatchIds.forEach(id => fetchErrors[id] = 'Paket ayrıntısını okuma yetkisi yok.');
      if (this.canViewWorkflows() && missingBatchIds.length > 0) {
        const fetched = await fetchTrendyolGoReportBatches(this.service, missingBatchIds, batchResults);
        Object.assign(batchResults, fetched.results);
        Object.assign(fetchErrors, fetched.errors);
        this.priceStockBatchResults.update(current => ({ ...current, ...batchResults }));
      }

      this.seedReportProducts();
      let excelRows = buildTrendyolGoFailedExcelRows(targetRows, batchResults, this.reportProducts.values(), fetchErrors);
      if (excelRows.length === 0) {
        this.setFeedback('info', 'Excel aktarımı için hatalı satır bulunamadı.');
        return;
      }

      const missingInfoBarcodes = Array.from(
        new Set(
          excelRows
            .filter((row) => !!row.barcode && row.barcode !== '-' && (!row.stockCode || !row.productName))
            .map((row) => row.barcode)
        )
      );
      if (missingInfoBarcodes.length > 0 && this.canDetail()) {
        await this.reportProducts.load(missingInfoBarcodes);
        excelRows = buildTrendyolGoFailedExcelRows(targetRows, batchResults, this.reportProducts.values(), fetchErrors);
      }
      const incomplete = Object.keys(fetchErrors).length > 0 || excelRows.some(row => row.completeness?.startsWith('Eksik')) || !!this.reportProducts.error();
      if (this.reportProducts.error()) excelRows.forEach(row => row.completeness = `${row.completeness}; ${this.reportProducts.error()}`);

      const now = new Date();
      const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
      const storeSuffix = targetRows.length === 1 ? `-depo-${targetRows[0].warehouseNo}` : '';

      await exportTrendyolGoFailures(`trendyol-go-hatali-satirlar${storeSuffix}-${stamp}`, excelRows);
      this.setFeedback(incomplete ? 'info' : 'success', `${excelRows.length} rapor satırı Excel'e aktarıldı.${incomplete ? ' Eksik rapor: alınamayan veya kesinleşmeyen sonuçlar dosyada işaretlendi.' : ''}`);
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

  protected readonly shortBatchId = shortTrendyolGoBatchId;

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

  protected readonly isCatalogPending = isTrendyolGoCatalogPending;
  protected readonly directStoreStatusLabel = formatTrendyolGoDirectStoreStatusLabel;

  private workflowReloadPending = false;

  protected loadBatchWorkflows(): void {
    if (this.directMode() || !this.canViewWorkflows() || this.loadingBatchWorkflows()) return;

    this.loadingBatchWorkflows.set(true);
    const page = this.workflowHistoryPage();
    const session = this.directDispatchSession();
    const expected = !page && session && !this.directDispatchCompletionNotified
      ? session.stores.reduce((sum, store) => sum + (store.result?.batchRequestIds?.length ?? 0)
          + (store.result?.catalogBatchRequestIds?.length ?? 0), session.stores.length) : 0;
    const take = Math.min(500, Math.max(this.workflowHistoryPageSize, expected));
    this.service.getTrendyolGoWorkflowStatus(take, page * this.workflowHistoryPageSize)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loadingBatchWorkflows.set(false);
          if (this.workflowReloadPending && !this.componentDestroyed) {
            this.workflowReloadPending = false;
            this.loadBatchWorkflows();
          }
        })
      )
      .subscribe({
        next: (status: ITrendyolGoWorkflowStatusApiDto) => {
          this.workflowLoadError.set(false);
          if (this.loadedWorkflowPage() !== page) this.expandedWorkflowKey.set(null);
          this.loadedWorkflowPage.set(page);
          this.queueControls.rememberSession(this.directDispatchSession(), status.batchWorkflows ?? [], status.branchPosSyncTasks ?? [], this.directDispatchCompletionNotified);
          this.batchWorkflows.set(this.queueControls.historyPageItems(status.batchWorkflows ?? []));
          this.branchPosSyncTasks.set(this.queueControls.historyPageItems(status.branchPosSyncTasks ?? []));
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
        error: () => {
          if (this.workflowHistoryPage() === page) this.workflowHistoryPage.set(this.loadedWorkflowPage() ?? 0);
          this.workflowLoadError.set(true);
          this.scheduleBatchWorkflowPolling();
        }
      });
  }

  protected retryBranchPosSyncTask(task: ITrendyolGoBranchPosSyncTaskApiDto): void {
    if (task.status !== 'Failed' || !this.canRetryPos() || !this.isBranchPosSyncEnabled() || this.busyAction()) return;

    const actionKey = `branch-pos-retry:${task.id}`;
    this.busyAction.set(actionKey);
    this.service.retryTrendyolGoBranchPosSyncTask(task.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyAction.set(null))
      )
      .subscribe({
        next: (updated: ITrendyolGoBranchPosSyncTaskApiDto) => {
          this.branchPosSyncTasks.update(tasks =>
            tasks.map(item => item.id === updated.id ? updated : item)
          );
          this.setFeedback('success', `${updated.warehouseNo} numarali subenin ${updated.itemCount} urunu yeniden kasa aktarim kuyruguna alindi.`);
          this.loadBatchWorkflows();
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Sube kasa aktarimi yeniden baslatilamadi.'))
      });
  }

  protected isBranchPosSyncEnabled(): boolean {
    return this.workflowBranchPosSyncEnabled() ??
      this.managementOverview()?.runtimeSettings?.branchPosPriceSyncEnabled ??
      false;
  }

  protected readonly batchWorkflowLabel = formatTrendyolGoBatchWorkflowLabel;

  protected readonly batchWorkflowKindLabel = formatTrendyolGoBatchWorkflowKindLabel;

  protected openWorkflowsWithFilter(filter: TrendyolGoWorkflowFilter): void {
    if (!this.canViewWorkflows()) return;
    this.workflowSource.set('all');
    this.workflowSearch.set('');
    this.expandedWorkflowKey.set(null);
    this.workflowFilter.set(filter);
    this.activeView.set('workflows');
  }

  protected readonly formatBranchPosErrorSummary = formatTrendyolGoBranchErrorSummary;

  protected readonly branchPosStatusLabel = formatTrendyolGoBranchPosStatus;

  protected readonly changeWorkflowHistoryPage = (delta: number) =>
    this.queueControls.changeHistoryPage(delta, this.loadingBatchWorkflows() || this.directDispatchModalSummary()?.isActive === true, () => this.loadBatchWorkflows());

  protected readonly hasMoreWorkflowHistory = computed(() =>
    this.queueControls.hasMoreHistory(this.batchWorkflows(), this.branchPosSyncTasks())
  );

  protected onWorkflowSearch(event: Event): void {
    this.workflowSearch.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  protected getWorkflowRowKey(item: ITrendyolGoBatchWorkflowApiDto, index: number): string {
    return `${item.id || item.batchRequestId || index}-${item.warehouseNo}`;
  }

  protected toggleWorkflowExpand(key: string): void {
    this.expandedWorkflowKey.update((current) => (current === key ? null : key));
  }

  protected getWorkflowSummaryView(item: ITrendyolGoBatchWorkflowApiDto): ITrendyolGoWorkflowSummaryView {
    const cached = this.workflowSummaryCache.get(item);
    if (cached) {
      return cached;
    }
    const parsed = parseTrendyolGoWorkflowSummary(item);
    this.workflowSummaryCache.set(item, parsed);
    return parsed;
  }

  protected getStoreLabelForWarehouse(warehouseNo: number, storeId?: number): string {
    const matched =
      (storeId ? this.storesById().get(storeId) : undefined) ??
      this.storesByWarehouseNo().get(warehouseNo);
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
      ? Math.min(15_000, 6_000 + this.workflowPollAttempt * 1_500)
      : Math.min(30_000, 8_000 + this.workflowPollAttempt * 3_000);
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
          if ((preview.snapshotStatus === 'Preparing' || preview.snapshotStatus === 'Refreshing') && this.catalogPreviewPollAttempt < 20) {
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

  protected refreshCatalogSyncSnapshot(): void {
    const storeId = this.selectedStoreId();
    if (!storeId || !this.canList() || this.busyAction()) return;

    this.catalogPreviewPollAttempt = 0;
    this.busyAction.set('catalog-sync-refresh');
    this.service.refreshTrendyolGoPriceStockPreview(storeId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyAction.set(null))
      )
      .subscribe({
        next: (result: TrendyolGoPriceStockRefreshStatusDto) => {
          this.setFeedback('info', result.message?.trim() || 'Trendyol magaza katalogu canli olarak yenileniyor.');
          this.loadCatalogSyncPreview();
        },
        error: (error: unknown) =>
          this.setFeedback('error', getErrorMessage(error, 'Trendyol katalog yenilemesi baslatilamadi.'))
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

  private quickMappingAutoScanSeq = 0;

  protected async openCatalogIssuesForStore(storeId?: number | null, issueBarcodes?: string[]): Promise<void> {
    if (!this.canResolveMapping()) return;
    this.closeDirectDispatchModal();
    const targetStoreId = storeId || this.selectedStoreId();
    if (!targetStoreId) {
      this.setFeedback('error', 'Eşleştirme sihirbazı için önce bir mağaza seçin.');
      return;
    }

    if (this.selectedStoreId() !== targetStoreId) {
      this.selectedStoreId.set(targetStoreId);
      this.filterForm.controls.storeId.setValue(targetStoreId, { emitEvent: false });
      this.invalidateCatalogSyncPreview();
    }

    this.activeView.set('catalog-sync');
    this.catalogSyncForm.patchValue({ view: 'issues', search: '' }, { emitEvent: false });

    // Sihirbazı anında yükleme durumunda aç — kullanıcı 150 satırlık tabloda kaybolmaz
    this.quickMappingTargets.set([]);
    this.quickMappingLoadingTargets.set(true);
    this.quickMappingModalOpen.set(true);

    const overviewPromise = this.managementOverview()
      ? Promise.resolve()
      : firstValueFrom(this.service.getTrendyolGoManagement())
          .then((overview) => {
            this.managementOverview.set(overview);
          })
          .catch(() => undefined);

    try {
      const [preview] = await Promise.all([
        firstValueFrom(this.service.getTrendyolGoCatalogPreview(targetStoreId, issueBarcodes ? 'all' : 'issues', 0, '')),
        overviewPromise
      ]);

      if (!this.quickMappingModalOpen() || this.selectedStoreId() !== targetStoreId) {
        return;
      }

      this.catalogSyncPreview.set(preview);
      this.catalogPreviewPage.set(0);
      this.keepSelectableCatalogBarcodes(preview);

      const scope = new Set(issueBarcodes);
      const mappingItems = (preview.items ?? []).filter(
        (item: ITrendyolGoCatalogPreviewItemApiDto) => !!item.stockCode && (issueBarcodes
          ? !!item.barcode && scope.has(item.barcode) && ['MappingRequired','Ready'].includes(item.status ?? '')
          : item.status === 'MappingRequired')
      );

      if (mappingItems.length > 0) {
        this.quickMappingLoadingTargets.set(false);
        this.openQuickMappingModal(mappingItems);
        return;
      }

      this.quickMappingLoadingTargets.set(false);
      this.quickMappingModalOpen.set(false);
      if (issueBarcodes && preview.snapshotStatus !== 'Preparing') {
        this.setFeedback('info','Seçili depoda uygun eşleme bulunamadı. Ürünlerin katalog durumunu yenileyin.');
        return;
      }
      if (preview.snapshotStatus === 'Preparing') {
        this.setFeedback('info', 'Trendyol mağaza kataloğu hazırlanıyor. Birkaç saniye sonra tekrar açın.');
        this.loadCatalogSyncPreview();
      } else if (preview.readyCount > 0) {
        this.setFeedback('success', `Eşleme bekleyen ürün kalmadı. ${preview.readyCount} ürün Trendyol'a gönderilmeye hazır.`);
      } else {
        this.setFeedback('info', 'Bu mağazada marka veya kategori eşlemesi bekleyen ürün bulunamadı.');
      }
    } catch (error: unknown) {
      this.quickMappingLoadingTargets.set(false);
      this.quickMappingModalOpen.set(false);
      this.setFeedback('error', getErrorMessage(error, 'Eşleme bekleyen ürünler yüklenemedi.'));
    }
  }

  protected openAllCatalogMappingWizard(): void {
    const items = this.catalogMappingRequiredItems();
    if (!items.length) {
      this.setFeedback('info', 'Eşleme bekleyen ürün bulunamadı.');
      return;
    }
    this.openQuickMappingModal(items);
  }

  protected openQuickMappingModal(items: readonly ITrendyolGoCatalogPreviewItemApiDto[]): void {
    const targets = items.filter((item) => !!item.stockCode);
    if (!targets.length) return;

    this.quickMappingAutoScanSeq++;
    this.quickMappingLoadingTargets.set(false);
    this.quickMappingTargets.set(targets);
    this.quickMappingSavedBrands.set({});
    this.quickMappingSavedCategories.set({});
    this.quickMappingAutoBrandMatches.set([]);
    this.quickMappingAutoScanning.set(false);
    this.quickMappingShowAdvancedCategoryMode.set(false);
    this.quickMappingDispatchingReady.set(false);
    this.quickMappingError.set(null);
    this.quickMappingSidebarFilter.set('all');
    this.quickMappingDirty.set(false);
    this.quickMappingBrandResults.set([]);
    this.quickMappingSelectedBrand.set(null);
    this.quickMappingSelectedCategoryId.set(null);

    const brandGroups = this.quickMappingBrandGroups();
    const categoryGroups = this.quickMappingCategoryGroups();
    const firstBrand = brandGroups.find((group) => !group.alreadyMappedBrandId) ?? brandGroups[0] ?? null;
    const firstCategory = categoryGroups.find((group) => !group.alreadyMappedCategoryId) ?? categoryGroups[0] ?? null;

    this.quickMappingActiveBrandKey.set(firstBrand?.key ?? null);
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
    } else {
      this.quickMappingActiveTab.set('done');
    }

    this.quickMappingModalOpen.set(true);

    if (!this.managementOverview()) {
      this.loadManagement();
    }

    if (this.quickMappingPendingBrandCount() > 0) {
      void this.ensureUnbrandedOptionLoaded();
    }

    if (this.quickMappingActiveTab() === 'brands' && firstBrand) {
      void this.searchQuickMappingBrands();
      if (this.quickMappingPendingBrandCount() > 1) {
        void this.scanAutoBrandMatches();
      }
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
    if (this.quickMappingSaving() || this.quickMappingDispatchingReady()) return;
    const hadChanges = this.quickMappingDirty();
    const savedCounts = this.quickMappingSavedCounts();

    this.quickMappingBrandSearchSeq++;
    this.quickMappingAutoScanSeq++;
    this.quickMappingBrandSearching.set(false);
    this.quickMappingAutoScanning.set(false);
    this.quickMappingLoadingTargets.set(false);

    this.quickMappingModalOpen.set(false);
    this.quickMappingTargets.set([]);
    this.quickMappingActiveBrandKey.set(null);
    this.quickMappingActiveCategoryKey.set(null);
    this.quickMappingSavedBrands.set({});
    this.quickMappingSavedCategories.set({});
    this.quickMappingAutoBrandMatches.set([]);
    this.quickMappingShowAdvancedCategoryMode.set(false);
    this.quickMappingError.set(null);
    this.quickMappingSidebarFilter.set('all');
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

  protected setQuickMappingTab(tab: 'brands' | 'categories' | 'done'): void {
    this.quickMappingError.set(null);
    this.quickMappingActiveTab.set(tab);
    if (tab === 'brands') {
      const active = this.quickMappingActiveBrandGroup();
      if (active && this.quickMappingBrandResults().length === 0 && !this.quickMappingBrandSearching()) {
        this.quickMappingBrandSearch.set(active.name || active.code);
        void this.searchQuickMappingBrands();
      }
    } else if (tab === 'categories') {
      this.quickMappingCategorySearch.set('');
      this.quickMappingShowAdvancedCategoryMode.set(false);
    }
  }

  protected returnToPendingMappings(): void {
    this.quickMappingError.set(null);
    if (this.quickMappingPendingBrandCount() > 0) {
      const nextBrand = this.quickMappingBrandGroups().find(
        (group) => !group.saved && !group.alreadyMappedBrandId
      );
      this.quickMappingActiveTab.set('brands');
      if (nextBrand) {
        this.selectQuickMappingBrandGroup(nextBrand.key);
      }
      return;
    }

    if (this.quickMappingPendingCategoryCount() > 0) {
      const nextCat = this.quickMappingCategoryGroups().find(
        (group) => !group.saved && !group.alreadyMappedCategoryId
      );
      this.quickMappingActiveTab.set('categories');
      if (nextCat) {
        this.selectQuickMappingCategoryGroup(nextCat.key);
      }
    }
  }

  protected selectQuickMappingBrandGroup(key: string): void {
    const group = this.quickMappingBrandGroups().find((item) => item.key === key);
    if (!group) return;
    this.quickMappingError.set(null);
    this.quickMappingActiveBrandKey.set(key);
    this.quickMappingSelectedBrand.set(group.saved);
    this.quickMappingBrandResults.set([]);
    this.quickMappingBrandSearch.set(group.name || group.code);
    void this.searchQuickMappingBrands();
  }

  protected selectQuickMappingCategoryGroup(key: string): void {
    const group = this.quickMappingCategoryGroups().find((item) => item.key === key);
    if (!group) return;
    this.quickMappingError.set(null);
    this.quickMappingActiveCategoryKey.set(key);
    this.quickMappingSelectedCategoryId.set(group.saved?.categoryId ?? null);
    this.quickMappingCategoryMode.set(group.mikroCategoryCode ? 'categoryRule' : 'productOverride');
    this.quickMappingShowAdvancedCategoryMode.set(false);
    this.quickMappingCategorySearch.set('');
  }

  protected quickSearchFallbackBrand(term: string): void {
    this.quickMappingBrandSearch.set(term);
    void this.searchQuickMappingBrands();
  }

  private async ensureUnbrandedOptionLoaded(): Promise<{ id: number; name: string } | null> {
    const cached = this.quickMappingUnbrandedOption();
    if (cached) return cached;

    try {
      const response = await firstValueFrom(
        this.service.getTrendyolGoBrands({ page: 0, size: 10, name: 'Markasiz' })
      );
      const found = this.parseTrendyolBrandOptions(response);
      const ranked = rankTrendyolGoBrandMatches('Markasiz', found);
      const picked = ranked[0] ?? found[0] ?? null;
      if (picked) {
        const option = { id: picked.id, name: picked.name };
        this.quickMappingUnbrandedOption.set(option);
        return option;
      }
    } catch {
      // ignore — fallback to manual search if Trendyol API is unreachable
    }
    return null;
  }

  private async scanAutoBrandMatches(): Promise<void> {
    const seq = ++this.quickMappingAutoScanSeq;
    const pending = this.quickMappingBrandGroups()
       .filter(group => !group.saved && !group.alreadyMappedBrandId && group.kind === 'mikroBrandCode'
        && !!group.code && !!group.name);

    if (!pending.length) {
      this.quickMappingAutoBrandMatches.set([]);
      return;
    }

    this.quickMappingAutoScanning.set(true);
    const current = () => seq === this.quickMappingAutoScanSeq && !this.componentDestroyed;
    try {
      const failed = await scanBrands(pending, async name => this.parseTrendyolBrandOptions(
        await firstValueFrom(this.service.getTrendyolGoBrands({ page: 0, size: 15, name }))
      ), current, matches => this.quickMappingAutoBrandMatches.set(matches));
      if (current() && failed) this.quickMappingError.set(failed + ' marka sorgulanamadı. Elle arayabilirsiniz.');
    } finally {
      if (current()) this.quickMappingAutoScanning.set(false);
    }
  }

  private async saveBrandGroupToApi(
    group: { kind: 'mikroBrandCode' | 'productBrandOverride'; code: string; stockCodes: readonly string[] },
    brand: { id: number; name: string }
  ): Promise<void> {
    if (group.kind === 'mikroBrandCode' && group.code) {
      await firstValueFrom(this.service.upsertTrendyolGoBrandMapping({
        mikroBrandCode: group.code,
        trendyolBrandId: brand.id,
        trendyolBrandName: brand.name
      }));
    } else {
      await firstValueFrom(this.service.upsertTrendyolGoProductBrandOverrides({
        stockCodes: [...group.stockCodes],
        trendyolBrandId: brand.id,
        trendyolBrandName: brand.name
      }));
    }
  }

  private advanceAfterBrandSaved(savedKey: string): void {
    const nextPending = this.quickMappingBrandGroups().find(
      (group) => group.key !== savedKey && !group.saved && !group.alreadyMappedBrandId
    );
    if (nextPending) {
      this.selectQuickMappingBrandGroup(nextPending.key);
      return;
    }

    if (this.quickMappingPendingCategoryCount() > 0) {
      const nextCat = this.quickMappingCategoryGroups().find(
        (group) => !group.saved && !group.alreadyMappedCategoryId
      );
      this.quickMappingActiveTab.set('categories');
      if (nextCat) {
        this.selectQuickMappingCategoryGroup(nextCat.key);
      }
      return;
    }

    this.quickMappingActiveTab.set('done');
  }

  protected async applyAllAutoBrandMatches(): Promise<void> {
    if (!this.canUpdate() || this.quickMappingSaving()) return;
    const matches = this.quickMappingPendingAutoBrandMatches();
    if (!matches.length) return;

    if (!await this.confirmDialog.confirm({
      title: 'Tüm mağazalarda marka kuralları kaydedilsin mi?',
      message: matches.map(m => m.groupName + ' → ' + m.brand.name + ' (' + m.productCount + ' ürün)').join(' · '),
      confirmText: 'Kuralları kaydet', tone: 'warning'
    }) || this.quickMappingSaving() || !this.quickMappingModalOpen()) return;
    const groupsByKey = new Map(this.quickMappingBrandGroups().map((group) => [group.key, group]));
    this.quickMappingError.set(null);
    this.quickMappingSaving.set(true);
    let savedAny = false;
    let lastSavedKey = '';
    try {
      for (const match of matches) {
        const group = groupsByKey.get(match.groupKey);
        if (!group || group.saved || group.alreadyMappedBrandId) continue;
        await this.saveBrandGroupToApi(group, match.brand);
        this.quickMappingSavedBrands.update((current) => ({
          ...current,
          [group.key]: match.brand
        }));
        this.quickMappingDirty.set(true);
        savedAny = true;
        lastSavedKey = group.key;
      }

      if (savedAny) {
        this.quickMappingDirty.set(true);
        this.advanceAfterBrandSaved(lastSavedKey);
      }
    } catch (error: unknown) {
      this.quickMappingError.set(getErrorMessage(error, 'Otomatik marka eşlemesi sırasında hata oluştu.'));
    } finally {
      this.quickMappingSaving.set(false);
    }
  }

  protected async assignActiveBrandAsUnbranded(): Promise<void> {
    if (!this.canUpdate() || this.quickMappingSaving()) return;
    const activeGroup = this.quickMappingActiveBrandGroup();
    if (!activeGroup) return;

    this.quickMappingError.set(null);
    this.quickMappingSaving.set(true);
    try {
      const unbranded = await this.ensureUnbrandedOptionLoaded();
      if (!unbranded) {
        this.quickMappingError.set('Trendyol "Markasız" markası sorgulanamadı. Lütfen arama kutusundan "Markasiz" arayın.');
        return;
      }

      await this.saveBrandGroupToApi(activeGroup, unbranded);
      this.quickMappingSavedBrands.update((current) => ({
        ...current,
        [activeGroup.key]: unbranded
      }));
      this.quickMappingDirty.set(true);
      this.advanceAfterBrandSaved(activeGroup.key);
    } catch (error: unknown) {
      this.quickMappingError.set(getErrorMessage(error, 'Markasız eşlemesi kaydedilemedi.'));
    } finally {
      this.quickMappingSaving.set(false);
    }
  }

  private quickMappingBrandSearchSeq = 0;

  protected async searchQuickMappingBrands(): Promise<void> {
    const term = this.quickMappingBrandSearch().trim();
    if (!term) return;

    const seq = ++this.quickMappingBrandSearchSeq;
    this.quickMappingError.set(null);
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
      this.quickMappingError.set(getErrorMessage(error, 'Trendyol markaları sorgulanamadı.'));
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

    this.quickMappingError.set(null);
    this.quickMappingSaving.set(true);
    try {
      await this.saveBrandGroupToApi(activeGroup, selectedBrand);

      this.quickMappingSavedBrands.update((current) => ({
        ...current,
        [activeGroup.key]: selectedBrand
      }));
      this.quickMappingDirty.set(true);
      this.advanceAfterBrandSaved(activeGroup.key);
    } catch (error: unknown) {
      this.quickMappingError.set(getErrorMessage(error, 'Marka eşlemesi kaydedilemedi.'));
    } finally {
      this.quickMappingSaving.set(false);
    }
  }

  protected readonly exactCategories = computed(() => {
    const leaves = this.managementLeafCategories();
    const rules = this.managementOverview()?.categoryMappings ?? [];
    return this.quickMappingCategoryGroups().flatMap(group => {
      const code = group.mikroCategoryCode;
      if (group.saved || group.alreadyMappedCategoryId || !code || !group.name ||
          rules.some(rule => rule.mikroCategoryCode === code &&
            (!rule.mikroMainGroupCode || rule.mikroMainGroupCode === group.mikroMainGroupCode))) return [];
      const matches = leaves.filter(item =>
        item.name.trim().toLocaleUpperCase('tr') === group.name.trim().toLocaleUpperCase('tr'));
      return matches.length === 1 ? [{group, code, category:matches[0]}] : [];
    });
  });

  protected async applyExactCategories(): Promise<void> {
    const matches = this.exactCategories();
    if (!this.canResolveMapping() || !this.canUpdate() || this.quickMappingSaving() || !matches.length) return;
    if (!await this.confirmDialog.confirm({
      title: 'Tüm mağazalarda kategori kuralları kaydedilsin mi?',
      message: matches.map(m => m.code + ' / ' + (m.group.mikroMainGroupCode || 'Tümü') +
        ' → ' + m.category.path + ' (' + m.group.productCount + ' ürün)').join(' · '),
      confirmText: 'Kuralları kaydet', tone: 'warning'
    }) || this.quickMappingSaving() || !this.quickMappingModalOpen()) return;
    this.quickMappingSaving.set(true);
    this.quickMappingError.set(null);
    try {
      for (const {group,code,category} of matches) {
        await firstValueFrom(this.service.upsertTrendyolGoCategoryMapping({
          mikroCategoryCode:code,mikroMainGroupCode:group.mikroMainGroupCode,categoryId:category.categoryId
        }));
        this.quickMappingDirty.set(true);
        this.quickMappingSavedCategories.update(current => ({...current, [group.key]: {
          categoryId:category.categoryId,path:category.path,scopeLabel:'Kategori kuralı'
        }}));
      }
      if (this.quickMappingPendingBrandCount() + this.quickMappingPendingCategoryCount()) this.returnToPendingMappings();
      else this.quickMappingActiveTab.set('done');
    } catch (error: unknown) {
      this.quickMappingError.set(getErrorMessage(error,'Kategori kaydı durdu. Kaydedilen gruplar korunuyor.'));
    } finally { this.quickMappingSaving.set(false); }
  }

  protected async saveActiveQuickMappingCategory(): Promise<void> {
    if (!this.canUpdate() || this.quickMappingSaving()) return;
    const activeGroup = this.quickMappingActiveCategoryGroup();
    const selectedCategory = this.quickMappingSelectedCategory();
    const mode = this.quickMappingCategoryMode();
    if (!activeGroup || !selectedCategory) return;

    this.quickMappingError.set(null);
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
      } else if (this.quickMappingPendingBrandCount() > 0) {
        const nextBrand = this.quickMappingBrandGroups().find(
          (group) => !group.saved && !group.alreadyMappedBrandId
        );
        this.quickMappingActiveTab.set('brands');
        if (nextBrand) {
          this.selectQuickMappingBrandGroup(nextBrand.key);
        }
      } else {
        this.quickMappingActiveTab.set('done');
      }
    } catch (error: unknown) {
      this.quickMappingError.set(getErrorMessage(error, 'Kategori eşlemesi kaydedilemedi.'));
    } finally {
      this.quickMappingSaving.set(false);
    }
  }

  protected async finishQuickMappingAndDispatch(): Promise<void> {
    const storeId = this.selectedStoreId();
    if (!storeId || !this.canUpdate() || this.quickMappingDispatchingReady()) return;

    this.quickMappingError.set(null);
    this.quickMappingDispatchingReady.set(true);
    try {
      const readyPreview = await firstValueFrom(
        this.service.getTrendyolGoCatalogPreview(storeId, 'actionable', 0, '')
      );
      const previewHash = readyPreview.previewHash?.trim();

      const targets = new Set(this.quickMappingTargets().map(row => row.barcode));
      const barcodes = (readyPreview.items ?? []).flatMap((row: ITrendyolGoCatalogPreviewItemApiDto) =>
        row.status === 'Ready' && row.barcode && targets.has(row.barcode) ? [row.barcode] : []);
      if (barcodes.length && previewHash) {
        if (!await this.confirmDialog.confirm({title:'Katalog gönderimini onaylayın',
          message: barcodes.length + ' seçili ürün oluşturulacak. Onaydan sonra mağazaların fiyat ve stoklarını kontrol edin.',
          confirmText:'Gönder',tone:'warning'})) {
          this.quickMappingDispatchingReady.set(false);
          return;
        }
        const result = await firstValueFrom(
          this.service.dispatchTrendyolGoCatalog({
            storeId: readyPreview.storeId,
            previewHash,
            sendAll: false,
            barcodes
          })
        );
        const batchIds = this.extractBatchIds(result.upstreamResponses);
        this.catalogBatchIds.set(batchIds);
        this.catalogBatchResults.set({});
        const sentCount = result.sentCount ?? barcodes.length;
        this.quickMappingDirty.set(false);
        this.quickMappingDispatchingReady.set(false);
        this.closeQuickMappingModal();
        this.loadManagement();
        this.loadCatalogSyncPreview();
        this.loadBatchWorkflows();
        this.setFeedback(
          'success',
          `${sentCount} ürün Trendyol Go kataloğuna gönderildi. Onaydan sonra Hata ve Eşleştirme Merkezi’nden fiyat ve stokları kontrol edin.`
        );
        return;
      }

      this.quickMappingDirty.set(false);
      this.quickMappingDispatchingReady.set(false);
      this.closeQuickMappingModal();
      this.loadManagement();
      this.loadCatalogSyncPreview();
      this.setFeedback(
        'info',
        readyPreview.mappingRequiredCount > 0
          ? `Eşlemeler kaydedildi. Hâlâ ${readyPreview.mappingRequiredCount} ürün için eksik eşleme görünüyor.`
          : 'Eşlemeler kaydedildi. Gönderilmeyi bekleyen yeni ürün kalmadı.'
      );
    } catch (error: unknown) {
      this.quickMappingDispatchingReady.set(false);
      this.quickMappingError.set(getErrorMessage(error, 'Eşlenen ürünler Trendyol\'a gönderilemedi.'));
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
    if (!batchId || !this.canViewWorkflows() || this.busyAction()) return;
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

  protected readonly getEnvironmentLabel = formatTrendyolGoEnvironmentLabel;

  protected getPreviewItemStatusLabel(status: string | null | undefined): string {
    return formatTrendyolGoPreviewItemStatusLabel(status);
  }

  protected getSnapshotStatusLabel(status: string | null | undefined): string {
    return formatTrendyolGoSnapshotStatusLabel(status);
  }

  protected readonly getSettingSourceLabel = formatTrendyolGoSettingSourceLabel;

  protected readonly getBatchRequestTypeLabel = formatTrendyolGoBatchRequestTypeLabel;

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

  protected trackByStore = trendGoTrackBy.store;
  protected trackByOrderLine = trendGoTrackBy.orderLine;
  protected trackByClaim = trendGoTrackBy.claim;
  protected trackByClaimItem = trendGoTrackBy.claimItem;
  protected trackByStoreProduct = trendGoTrackBy.storeProduct;
  protected trackByBatchWorkflow = (index: number, item: ITrendyolGoBatchWorkflowApiDto): string =>
    this.getWorkflowRowKey(item, index);
  protected trackByPriceStockPreviewItem = trendGoTrackBy.priceStockPreviewItem;
  protected trackByString = trendGoTrackBy.string;
  protected trackByBrandOption = trendGoTrackBy.brandOption;
  protected trackByMikroLookup = trendGoTrackBy.mikroLookup;
  protected trackByBrandMapping = trendGoTrackBy.brandMapping;
  protected trackByCategoryMapping = trendGoTrackBy.categoryMapping;
  protected trackByProductOverride = trendGoTrackBy.productOverride;
  protected trackByProductBrandOverride = trendGoTrackBy.productBrandOverride;
  protected trackByTrendyolCategory = trendGoTrackBy.trendyolCategory;
  protected trackByQuickMappingGroup = trendGoTrackBy.quickMappingGroup;
  protected trackDirectItem = trendGoTrackBy.directItem;
  protected trackCatalogItem = trendGoTrackBy.catalogItem;
  protected trackBatchDetailItem = trendGoTrackBy.batchDetailItem;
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

  private hasPermission(action: string): boolean {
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

  private canView(view: TrendyolGoView): boolean {
    return view === 'workflows' ? this.canViewWorkflows() : this.hasPermission(VIEW_PERMISSION_ACTIONS[view].view);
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
    if (!this.canViewClaims()) return;
    if (!this.claimsStartDate() || !this.claimsEndDate() || this.claimsStartDate() > this.claimsEndDate()) {
      this.setFeedback('error', 'Geçerli bir iade tarih aralığı seçin.');
      return;
    }
    const targetPage = Math.max(0, page);
    this.claimsList.set([]);
    this.claimsRead.run<TrendyolGoJsonDto>(this.service.getTrendyolGoClaims({
      claimItemStatus: this.claimsStatusFilter().trim() || null,
      startDate: this.toTimestamp(this.claimsStartDate(), false),
      endDate: this.toTimestamp(this.claimsEndDate(), true),
      page: targetPage,
      size: 25
    }), this.claimsLoading, {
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
    if (!storeId || !this.canViewStoreProducts()) {
      if (!storeId) this.setFeedback('error', 'Mağaza ürünlerini görmek için üstten bir mağaza seçin.');
      return;
    }
    const targetPage = Math.max(0, page);
    this.storeProducts.set([]);
    this.selectedStoreProductBarcodes.set(new Set());
    this.productEditTarget.set(null);
    this.productsRead.run<TrendyolGoJsonDto>(this.service.getTrendyolGoProducts({
      storeId,
      listType: this.storeProductsListType(),
      barcode: this.storeProductsBarcode().trim() || null,
      stockCode: this.storeProductsStockCode().trim() || null,
      page: targetPage,
      size: 25
    }), this.storeProductsLoading, {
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
