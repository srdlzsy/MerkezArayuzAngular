import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type {
  CashTurnoverListItemDto,
  CashTurnoverOverviewBranchDto,
  CashTurnoverOverviewDto,
  CashTurnoverRouteSource,
  CashTurnoverSource,
  KasaCiroBranchDto,
  YeniKasaAnomalyItemDto,
  YeniKasaKasaOzetItemDto,
} from '@interfaces';
import { catchError, finalize, forkJoin, of, Subscription } from 'rxjs';

import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import {
  formatCurrentWarehouseLabel,
  getCurrentWarehouseNo
} from '../../../core/admin-warehouse.helpers';
import { ApiTaskListPageBase } from '../../../core/api-list-page/api-task-list-page.base';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import { ApiListTableColumn } from '../../../core/api-list-table/api-list-table.types';
import {
  ExcelExportColumn,
  ExcelExportSheet,
  exportRowsToExcel
} from '../../../core/excel-export/excel-export.utils';
import { KasaCirolariDetailComponent } from '../detail/kasa-cirolari-detail.component';
import { CashTurnoverDetailDialogData } from '../kasa-cirolari.models';
import {
  BranchDeltaSummary,
  BranchFilters,
  BranchFreshnessInfo,
  BranchPaymentMix,
  ComparisonMode,
  DEFAULT_FILTERS,
  DONUT_CIRCUMFERENCE,
  DONUT_RADIUS,
  DatePresetKey,
  MetricDelta,
  MissingBranchItem,
  PaymentDonutSegment,
  PaymentMethodBreakdownRow,
  TurnoverInsight,
  branchRegion,
  buildBranchDeltaMap,
  buildExecutiveInsights,
  buildPaymentDonutSegments,
  buildPaymentMethodBreakdown,
  turnoverTrend,
  calculateBranchPaymentMix,
  calculateMetricDelta,
  comparison as getBranchComparisonTotal,
  computeComparisonRange,
  computeDatePresetRange,
  detectDatePreset,
  evaluateBranchFreshness,
  filterBranches,
  findMissingBranches,
  formatIsoDateLocal,
  grossSales as getBranchGrossSalesTotal,
  hasSalesGap,
  salesGap,
  receiptGapRows,
  withPaymentTotals,
  summarizeBranches,
  summarizeRegions
} from './turnover-analysis';

type WorkspaceTab = 'branches' | 'alerts' | 'shifts' | 'pos';
type PosSubTab = 'methods' | 'registers' | 'anomalies';
type BranchSortKey =
  | 'sales'
  | 'collection'
  | 'comparison'
  | 'customer'
  | 'basket'
  | 'cash'
  | 'credit'
  | 'gift'
  | 'furpara'
  | 'name';

interface DatePresetOption {
  key: Exclude<DatePresetKey, 'custom'>;
  label: string;
}

interface BranchSelectOption {
  branchNo: number;
  label: string;
  region: string;
}

const DATE_PRESET_OPTIONS: readonly DatePresetOption[] = [
  { key: 'today', label: 'Bugün' },
  { key: 'yesterday', label: 'Dün' },
  { key: 'last7', label: 'Son 7 Gün' },
  { key: 'last30', label: 'Son 30 Gün' },
  { key: 'thisMonth', label: 'Bu Ay' },
  { key: 'lastMonth', label: 'Geçen Ay' }
];

function toDateOnly(value: string | null | undefined): string {
  const normalizedValue = value?.trim() ?? '';

  if (!normalizedValue) {
    return '';
  }

  return normalizedValue.includes('T')
    ? normalizedValue.split('T')[0] ?? normalizedValue
    : normalizedValue;
}

function toFixedNumber(value: number | null | undefined, digits = 2): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '';
  }

  return value.toFixed(digits);
}

function buildWarehouseLabel(row: CashTurnoverListItemDto): string {
  const warehouseName = row.warehouseName?.trim() ?? '';

  if (warehouseName && Number.isFinite(row.warehouseNo)) {
    return `${warehouseName} (${row.warehouseNo})`;
  }

  if (warehouseName) {
    return warehouseName;
  }

  return Number.isFinite(row.warehouseNo) ? String(row.warehouseNo) : '';
}

function getCashTurnoverGrossSalesTotal(row: CashTurnoverListItemDto): number {
  return row.grossSalesTotal ?? row.totalSalesAmount;
}

function getCashTurnoverComparisonTotal(row: CashTurnoverListItemDto): number {
  return row.comparisonTotal ?? row.totalCollectionAmount;
}

function getCashTurnoverSourceLabel(
  source: CashTurnoverSource | CashTurnoverRouteSource | null | undefined
): string {
  switch (source) {
    case 'old':
      return 'Eski Kasa';
    case 'total':
      return 'Toplam';
    case 'new':
    default:
      return 'Yeni Kasa';
  }
}

const CASH_TURNOVER_LIST_COLUMNS: readonly ApiListTableColumn<CashTurnoverListItemDto>[] = [
  {
    key: 'businessDate',
    label: 'Tarih',
    resolveValue: (row) => toDateOnly(row.businessDate)
  },
  {
    key: 'warehouseName',
    label: 'Şube',
    resolveValue: (row) => buildWarehouseLabel(row)
  },
  {
    key: 'source',
    label: 'Kaynak',
    resolveValue: (row) => getCashTurnoverSourceLabel(row.source)
  },
  {
    key: 'shiftNo',
    label: 'Vardiya'
  },
  {
    key: 'cashierCode',
    label: 'Kasiyer Kodu'
  },
  {
    key: 'cashierName',
    label: 'Kasiyer'
  },
  {
    key: 'productLineCount',
    label: 'Ürün Satırı'
  },
  {
    key: 'totalSalesQuantity',
    label: 'Miktar',
    resolveValue: (row) => toFixedNumber(row.totalSalesQuantity, 2)
  },
  {
    key: 'totalSalesAmount',
    label: 'Brüt Satış',
    resolveValue: (row) => toFixedNumber(getCashTurnoverGrossSalesTotal(row), 2)
  },
  {
    key: 'comparisonTotal',
    label: 'Mutabakat',
    resolveValue: (row) => toFixedNumber(getCashTurnoverComparisonTotal(row), 2)
  },
  {
    key: 'paymentLineCount',
    label: 'Ödeme Satırı'
  },
  {
    key: 'netCollectionAmount',
    label: 'Net Tahsilat',
    resolveValue: (row) => toFixedNumber(row.netCollectionAmount, 2)
  },
  {
    key: 'paymentDataMissing',
    label: 'Ödeme Verisi',
    resolveValue: (row) => (row.paymentDataMissing ? 'Eksik' : 'Tam')
  }
];

@Component({
  selector: 'app-kasa-cirolari-list',
  standalone: true,
  imports: [CommonModule, ApiListTableComponent],
  templateUrl: './kasa-cirolari-list.component.html',
  styleUrl: './kasa-cirolari-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'handleEscapeKey()' }
})
export class KasaCirolariListComponent
  extends ApiTaskListPageBase<CashTurnoverListItemDto, CashTurnoverDetailDialogData>
  implements OnDestroy
{
  protected readonly page: DocsContentPage = DOCS_PAGES['kasa-cirolari'];
  protected readonly tableColumns = CASH_TURNOVER_LIST_COLUMNS;
  protected readonly detailComponent = KasaCirolariDetailComponent;
  protected readonly createComponent = KasaCirolariDetailComponent;
  protected override readonly canCreate = false;
  protected readonly datePresetOptions = DATE_PRESET_OPTIONS;
  protected readonly donutRadius = DONUT_RADIUS;
  protected readonly donutCircumference = DONUT_CIRCUMFERENCE;

  protected readonly selectedSource = signal<CashTurnoverRouteSource>('total');
  private readonly requestedScope = signal<'all' | 'current' | null>(null);
  protected readonly selectedBranchNo = computed(
    () => this.resolveListWarehouseNo() ?? getCurrentWarehouseNo(this.authService.currentUser())
  );
  protected readonly overviewScope = computed(() => {
    if (!this.isAdminUser()) return 'current';
    if (!this.selectedBranchNo()) return 'all';
    return this.requestedScope() ?? (this.resolveListWarehouseNo() ? 'current' : 'all');
  });

  // Yönetici özeti varsayılan olarak açık başlar
  protected readonly overviewPanelOpen = signal(true);
  protected readonly activeWorkspaceTab = signal<WorkspaceTab>('branches');
  protected readonly activePosSubTab = signal<PosSubTab>('methods');
  protected readonly paymentCardMode = signal<'donut' | 'methods'>('donut');
  protected readonly regionDisplayMode = signal<'cards' | 'table'>('cards');
  protected readonly hoveredDonutKey = signal<PaymentDonutSegment['key'] | null>(null);
  protected readonly comparisonMode = signal<ComparisonMode>('none');
  protected readonly autoRefreshEnabled = signal(false);
  protected readonly lastUpdatedTime = signal<string>('');
  protected readonly overviewExporting = signal(false);
  protected readonly excelExportErrorMessage = signal<string | null>(null);

  // Şube detay drawer ve mobil kart state
  protected readonly inspectedBranchNo = signal<number | null>(null);
  protected readonly shiftDrillBranchNo = signal<number | null>(null);
  protected readonly expandedMobileBranchNo = signal<number | null>(null);

  private readonly authService = inject(AuthService);
  private readonly kasaIslemleriService = inject(KasaIslemleriService);
  private overviewRequest?: Subscription;
  private comparisonRequest?: Subscription;
  private posAnalyticsRequest?: Subscription;
  private autoRefreshTimer: ReturnType<typeof setInterval> | null = null;

  private readonly overviewKey = computed(() =>
    [
      this.selectedSource(),
      this.startDate(),
      this.endDate(),
      this.overviewScope(),
      this.selectedBranchNo()
    ].join('|')
  );
  private readonly loadedOverviewKey = signal('');
  private readonly loadedPosAnalyticsKey = signal('');

  protected override readonly currentWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.authService.currentUser())
  );
  protected readonly selectedSourceLabel = computed(() =>
    getCashTurnoverSourceLabel(this.selectedSource())
  );
  protected readonly activeDatePreset = computed<DatePresetKey>(() =>
    detectDatePreset(this.startDate().trim(), this.endDate().trim())
  );
  protected readonly isTodaySelected = computed(() => {
    const today = formatIsoDateLocal(new Date());
    return this.startDate().trim() === today && this.endDate().trim() === today;
  });
  protected readonly selectedDateRangeLabel = computed(() => {
    const startDate = this.startDate().trim() || 'YYYY-MM-DD';
    const endDate = this.endDate().trim() || 'YYYY-MM-DD';
    return startDate === endDate ? this.formatTurkishDate(startDate) : `${this.formatTurkishDate(startDate)} – ${this.formatTurkishDate(endDate)}`;
  });
  protected readonly comparisonRange = computed(() =>
    computeComparisonRange(this.startDate().trim(), this.endDate().trim(), this.comparisonMode())
  );

  // Ham veri sinyalleri
  private readonly rawOverview = signal<CashTurnoverOverviewDto | null>(null);
  private readonly rawComparisonOverview = signal<CashTurnoverOverviewDto | null>(null);
  protected readonly comparisonLoading = signal(false);
  protected readonly branchCatalog = computed<KasaCiroBranchDto[]>(() =>
    this.rawOverview()?.missingBranches ?? []
  );
  protected readonly adjustmentLabel = computed(() => this.selectedSource() === 'new'
    ? 'İade' : this.selectedSource() === 'old' ? 'Gider pusulası' : 'İade / gider pusulası');
  protected readonly trend = computed(() => this.selectedSource() === 'new'
    ? turnoverTrend(this.overview()?.subeCirolari ?? [], this.startDate() === this.endDate()) : []);
  protected readonly distributionTotal = computed(() =>
    this.donutSegments().reduce((sum, segment) => sum + segment.amount, 0)
  );
  protected readonly paymentMethodsLoading = computed(() => this.overviewLoading());
  private readonly rawRegisters = signal<YeniKasaKasaOzetItemDto[]>([]);
  private readonly rawAnomalies = signal<YeniKasaAnomalyItemDto[]>([]);
  protected readonly posError = signal<string | null>(null);
  private readonly posBranchFilter = computed(() => this.hasActiveBranchFilters()
    ? new Set(this.overview()?.subeCirolari.map(row => row.branchNo) ?? []) : null);
  protected readonly posRegisters = computed(() => this.rawRegisters().filter(row =>
    this.posBranchFilter()?.has(row.warehouseNo) ?? true));
  protected readonly posAnomalies = computed(() => this.rawAnomalies().filter(row =>
    this.posBranchFilter()?.has(row.warehouseNo) ?? true));
  protected readonly posAnalyticsLoading = signal(false);

  protected readonly branchFilters = signal<BranchFilters>(DEFAULT_FILTERS);
  protected readonly regionName = branchRegion;

  protected readonly regions = computed(() =>
    [...new Set([...(this.rawOverview()?.subeCirolari ?? []), ...this.branchCatalog()].map(branchRegion))].sort((a, b) =>
      a.localeCompare(b, 'tr', { numeric: true })
    )
  );
  protected readonly regionSelectOptions = computed(() => {
    const active = this.branchFilters().region;
    const list = this.regions();
    return active && !list.includes(active) ? [active, ...list] : list;
  });
  private readonly allBranchOptions = signal<BranchSelectOption[]>([]);
  protected readonly branchSelectOptions = computed<BranchSelectOption[]>(() => {
    const map = new Map<number, BranchSelectOption>(
      this.allBranchOptions().map(branch => [branch.branchNo, branch])
    );
    for (const item of this.branchCatalog()) {
      map.set(item.branchNo, {
        branchNo: item.branchNo,
        label: `${item.branchNo} - ${item.branchName}`,
        region: branchRegion({ region: item.region })
      });
    }
    for (const item of this.rawOverview()?.subeCirolari ?? []) {
      if (!map.has(item.branchNo)) {
        map.set(item.branchNo, {
          branchNo: item.branchNo,
          label: `${item.branchNo} - ${item.branchName}`,
          region: branchRegion(item)
        });
      }
    }
    return [...map.values()].sort(
      (a, b) => a.branchNo - b.branchNo || a.label.localeCompare(b.label, 'tr')
    );
  });

  protected readonly invalidAmounts = computed(() => {
    const { minimum, maximum } = this.branchFilters();
    return minimum !== null && maximum !== null && minimum > maximum;
  });
  protected readonly hasActiveBranchFilters = computed(() => {
    const f = this.branchFilters();
    return !!(
      f.region ||
      f.search.trim() ||
      f.status !== 'all' ||
      f.minimum !== null ||
      f.maximum !== null
    );
  });
  protected readonly overviewPendingChanges = computed(
    () => this.loadedOverviewKey() !== this.overviewKey()
  );
  protected readonly overview = computed(() => {
    const data = this.rawOverview();
    if (!data || this.overviewPendingChanges()) return null;
    const filtered = filterBranches(data.subeCirolari, this.branchFilters());
    return summarizeBranches(filtered);
  });
  protected readonly comparisonOverview = computed(() => {
    const data = this.rawComparisonOverview();
    if (!data || this.comparisonMode() === 'none' || this.overviewPendingChanges()) return null;
    const filtered = filterBranches(data.subeCirolari, this.branchFilters());
    return summarizeBranches(filtered);
  });
  protected readonly regionRows = computed(() => {
    const data = this.rawOverview();
    if (!data || this.overviewPendingChanges()) return [];
    // Bölge kartları tüm bölgeleri gösterir; aktif bölge seçimi görsel olarak vurgulanır
    const withoutRegionFilter: BranchFilters = { ...this.branchFilters(), region: '' };
    const scoped = summarizeBranches(filterBranches(data.subeCirolari, withoutRegionFilter));
    return summarizeRegions(scoped);
  });
  protected readonly filteredRegionRows = computed(() => {
    const data = this.overview();
    return data ? summarizeRegions(data) : [];
  });
  protected readonly availableBranchCount = computed(
    () => this.rawOverview()?.subeCirolari.length ?? 0
  );

  // Ödeme dağılımı ve grafik sinyalleri
  protected readonly donutSegments = computed<PaymentDonutSegment[]>(() =>
    buildPaymentDonutSegments(this.overview())
  );
  protected readonly hoveredDonutSegment = computed<PaymentDonutSegment | null>(() => {
    const key = this.hoveredDonutKey();
    if (!key) return null;
    return this.donutSegments().find((s) => s.key === key) ?? null;
  });
  protected readonly paymentMethodRows = computed<PaymentMethodBreakdownRow[]>(() =>
    buildPaymentMethodBreakdown(this.overview()?.paymentMethods ?? [])
  );

  // Karşılaştırma delta metrikleri
  protected readonly salesDelta = computed<MetricDelta | null>(() => {
    const curr = this.overview();
    const prev = this.comparisonOverview();
    if (!curr || !prev) return null;
    return calculateMetricDelta(
      this.getDailyGrossSalesTotal(curr),
      this.getDailyGrossSalesTotal(prev)
    );
  });
  protected readonly customerDelta = computed<MetricDelta | null>(() => {
    const curr = this.overview();
    const prev = this.comparisonOverview();
    if (!curr || !prev) return null;
    return calculateMetricDelta(curr.dailyCustomerCount, prev.dailyCustomerCount);
  });
  protected readonly basketDelta = computed<MetricDelta | null>(() => {
    const curr = this.overview();
    const prev = this.comparisonOverview();
    if (!curr || !prev) return null;
    return calculateMetricDelta(curr.averageBasketAmount, prev.averageBasketAmount);
  });
  protected readonly branchDeltaMap = computed<Map<number, BranchDeltaSummary>>(() => {
    const curr = this.overview();
    const prev = this.comparisonOverview();
    if (!curr || !prev) return new Map();
    return buildBranchDeltaMap(curr.subeCirolari, prev.subeCirolari);
  });

  // Kart penetrasyonu & tahsilat sağlığı
  protected readonly furparaShare = computed(() => {
    const data = this.overview();
    if (!data || !data.dailyCustomerCount) return 0;
    return (data.dailyFurparaCardCustomerCount / data.dailyCustomerCount) * 100;
  });
  protected readonly discountCardShare = computed(() => {
    const data = this.overview();
    if (!data || !data.dailyCustomerCount) return 0;
    return (data.dailyDiscountCardCustomerCount / data.dailyCustomerCount) * 100;
  });
  protected readonly expenseNoteShare = computed(() => {
    const data = this.overview();
    const gross = data ? this.getDailyGrossSalesTotal(data) : 0;
    if (!data || !gross) return 0;
    return (data.dailyExpenseNoteTotal / gross) * 100;
  });
  protected readonly overviewCollectionRate = computed(() => {
    const data = this.overview();
    const gross = data ? this.getDailyGrossSalesTotal(data) : 0;
    if (!data || !gross) return 0;
    return (this.getDailyCollectionTotal(data) / gross) * 100;
  });
  protected readonly overviewReconciliationGap = computed(() => {
    const data = this.overview();
    if (!data) return 0;
    return (
      Math.round(
        (this.getDailyGrossSalesTotal(data) - this.getDailyComparisonTotal(data)) * 100
      ) / 100
    );
  });
  protected readonly showLoyaltyEmptyHint = computed(() => {
    const data = this.overview();
    return (
      this.selectedSource() === 'new' &&
      !!data &&
      data.dailyFurparaCardCustomerCount === 0 &&
      data.dailyDiscountCardCustomerCount === 0
    );
  });

  // Gelmeyen & Riskli şube takibi
  protected readonly missingBranches = computed<MissingBranchItem[]>(() => {
    const data = this.rawOverview();
    if (!data || this.overviewPendingChanges()) return [];
    return findMissingBranches(
      this.branchCatalog(),
      data.subeCirolari,
      this.branchFilters().region
    );
  });
  protected readonly riskyBranches = computed<CashTurnoverOverviewBranchDto[]>(() => {
    const data = this.overview();
    if (!data) return [];
    return data.subeCirolari
      .filter((row) => !!row.paymentDataMissing || hasSalesGap(row))
      .sort((a, b) => Math.abs(salesGap(b)) - Math.abs(salesGap(a)));
  });
  protected readonly staleBranches = computed<
    Array<{ branch: CashTurnoverOverviewBranchDto; freshness: BranchFreshnessInfo }>
  >(() => {
    const data = this.overview();
    if (!data || !this.isTodaySelected()) return [];
    const now = new Date();
    return data.subeCirolari
      .map((branch) => ({
        branch,
        freshness: evaluateBranchFreshness(branch.lastBillTime, true, now)
      }))
      .filter((item) => item.freshness.tone === 'stale')
      .sort((a, b) => (b.freshness.minutesAgo ?? 0) - (a.freshness.minutesAgo ?? 0));
  });
  protected readonly totalAlertCount = computed(
    () =>
      this.missingBranches().length +
      this.riskyBranches().length +
      this.staleBranches().length
  );

  // Akıllı içgörü şeridi
  protected readonly executiveInsights = computed<TurnoverInsight[]>(() =>
    buildExecutiveInsights(
      this.overview(),
      this.missingBranches().length,
      this.staleBranches().length,
      (val) => this.formatCurrencyCompact(val),
      (val) => this.formatPercent(val)
    )
  );

  // İncelenen şube (sağ drawer)
  protected readonly inspectedBranch = computed<CashTurnoverOverviewBranchDto | null>(() => {
    const branchNo = this.inspectedBranchNo();
    if (branchNo === null) return null;
    const branch = this.rawOverview()?.subeCirolari.find((row) => row.branchNo === branchNo);
    return branch ? withPaymentTotals(branch) : null;
  });
  protected readonly inspectedBranchShifts = computed<CashTurnoverListItemDto[]>(() => {
    const branchNo = this.inspectedBranchNo();
    if (branchNo === null) return [];
    return this.rows()
      .filter((row) => row.warehouseNo === branchNo)
      .sort(
        (a, b) =>
          (b.businessDate || '').localeCompare(a.businessDate || '') ||
          b.netCollectionAmount - a.netCollectionAmount
      );
  });

  protected readonly statusOptions = [
    { value: 'all', label: 'Tüm şubeler' },
    { value: 'missing', label: 'Ödeme verisi eksik' },
    { value: 'complete', label: 'Ödeme verisi mevcut' },
    { value: 'gap', label: 'Brüt satış ≠ Mutabakat' }
  ] as const;

  protected readonly overviewLoading = signal(false);
  protected readonly overviewError = signal<string | null>(null);
  protected readonly newRowCount = computed(
    () => this.rows().filter((row) => row.source === 'new').length
  );
  protected readonly oldRowCount = computed(
    () => this.rows().filter((row) => row.source === 'old').length
  );
  protected readonly filteredShiftRows = computed<CashTurnoverListItemDto[]>(() => {
    const drillBranch = this.shiftDrillBranchNo();
    const activeRegion = this.branchFilters().region;
    let list = this.rows();

    if (drillBranch !== null) {
      list = list.filter((row) => row.warehouseNo === drillBranch);
    } else if (activeRegion) {
      const regionBranchNos = new Set(
        (this.rawOverview()?.subeCirolari ?? [])
          .filter((b) => branchRegion(b) === activeRegion)
          .map((b) => b.branchNo)
      );
      if (regionBranchNos.size > 0) {
        list = list.filter((row) => regionBranchNos.has(row.warehouseNo));
      }
    }

    return list;
  });
  protected readonly totalNetCollection = computed(() =>
    this.filteredShiftRows().reduce(
      (total, row) => total + this.toSafeNumber(row.netCollectionAmount),
      0
    )
  );
  protected readonly totalSalesAmount = computed(() =>
    this.filteredShiftRows().reduce(
      (total, row) => total + this.toSafeNumber(getCashTurnoverGrossSalesTotal(row)),
      0
    )
  );
  protected readonly totalComparisonAmount = computed(() =>
    this.filteredShiftRows().reduce(
      (total, row) => total + this.toSafeNumber(getCashTurnoverComparisonTotal(row)),
      0
    )
  );
  protected readonly totalCommissionAmount = computed(() =>
    this.filteredShiftRows().reduce(
      (total, row) => total + this.toSafeNumber(row.totalCustomerCommission),
      0
    )
  );
  protected readonly paymentDataMissingCount = computed(
    () => this.filteredShiftRows().filter((row) => row.paymentDataMissing).length
  );
  protected readonly overviewScopeLabel = computed(() =>
    this.overviewScope() === 'all' ? 'Tüm Şubeler' : this.selectedBranchLabel()
  );
  protected readonly selectedBranchLabel = computed(() =>
    this.resolveListWarehouseNo() ? this.selectedWarehouseLabel() : this.currentWarehouseLabel()
  );

  // Sıralama durumları
  protected readonly sortField = signal<
    'collection' | 'sales' | 'comparison' | 'gap' | 'date' | 'warehouse'
  >('collection');
  protected readonly sortDirection = signal<'asc' | 'desc'>('desc');
  protected readonly branchSortField = signal<BranchSortKey>('sales');
  protected readonly branchSortDirection = signal<'asc' | 'desc'>('desc');

  protected readonly sortedRows = computed<CashTurnoverListItemDto[]>(() => {
    const list = [...this.filteredShiftRows()];
    const field = this.sortField();
    const mult = this.sortDirection() === 'asc' ? 1 : -1;

    return list.sort((a, b) => {
      switch (field) {
        case 'collection':
          return (
            (this.toSafeNumber(a.netCollectionAmount) -
              this.toSafeNumber(b.netCollectionAmount)) *
            mult
          );
        case 'sales':
          return (
            (this.toSafeNumber(getCashTurnoverGrossSalesTotal(a)) -
              this.toSafeNumber(getCashTurnoverGrossSalesTotal(b))) *
            mult
          );
        case 'comparison':
          return (
            (this.toSafeNumber(getCashTurnoverComparisonTotal(a)) -
              this.toSafeNumber(getCashTurnoverComparisonTotal(b))) *
            mult
          );
        case 'gap': {
          const gapA =
            this.toSafeNumber(getCashTurnoverGrossSalesTotal(a)) -
            this.toSafeNumber(a.netCollectionAmount);
          const gapB =
            this.toSafeNumber(getCashTurnoverGrossSalesTotal(b)) -
            this.toSafeNumber(b.netCollectionAmount);
          return (gapA - gapB) * mult;
        }
        case 'date':
          return (a.businessDate || '').localeCompare(b.businessDate || '') * mult;
        case 'warehouse':
          return ((a.warehouseNo ?? 0) - (b.warehouseNo ?? 0)) * mult;
        default:
          return 0;
      }
    });
  });

  protected readonly sortedBranchOverviewRows = computed<CashTurnoverOverviewBranchDto[]>(() => {
    const list = [...(this.overview()?.subeCirolari ?? [])];
    const field = this.branchSortField();
    const mult = this.branchSortDirection() === 'asc' ? 1 : -1;

    return list.sort((a, b) => {
      switch (field) {
        case 'sales':
          return (
            (this.toSafeNumber(getBranchGrossSalesTotal(a)) -
              this.toSafeNumber(getBranchGrossSalesTotal(b))) *
            mult
          );
        case 'collection':
          return (
            (this.toSafeNumber(this.getBranchCollectionTotal(a)) -
              this.toSafeNumber(this.getBranchCollectionTotal(b))) *
            mult
          );
        case 'comparison':
          return (
            (this.toSafeNumber(this.getBranchComparisonTotal(a)) -
              this.toSafeNumber(this.getBranchComparisonTotal(b))) *
            mult
          );
        case 'customer':
          return (this.toSafeNumber(a.customerCount) - this.toSafeNumber(b.customerCount)) * mult;
        case 'basket':
          return (
            (this.toSafeNumber(a.averageBasketAmount) -
              this.toSafeNumber(b.averageBasketAmount)) *
            mult
          );
        case 'cash':
          return (this.toSafeNumber(a.cashTotal) - this.toSafeNumber(b.cashTotal)) * mult;
        case 'credit':
          return (this.toSafeNumber(a.creditTotal) - this.toSafeNumber(b.creditTotal)) * mult;
        case 'gift':
          return (this.toSafeNumber(a.giftCardTotal) - this.toSafeNumber(b.giftCardTotal)) * mult;
        case 'furpara': {
          const rA = a.customerCount > 0 ? a.furparaCardCustomerCount / a.customerCount : 0;
          const rB = b.customerCount > 0 ? b.furparaCardCustomerCount / b.customerCount : 0;
          return (rA - rB) * mult;
        }
        case 'name':
          return (a.branchName || '').localeCompare(b.branchName || '', 'tr') * mult;
        default:
          return 0;
      }
    });
  });

  protected readonly branchOverviewRows = computed(() => this.sortedBranchOverviewRows());
  protected readonly branchOverviewCount = computed(() => this.sortedBranchOverviewRows().length);

  protected readonly overviewCashRate = computed(() => {
    const overview = this.overview();
    const dailyTotal =
      overview?.dailyComparisonTotal ?? overview?.dailyCollectionTotal ?? overview?.dailyTotal;

    if (!dailyTotal) {
      return 0;
    }

    return (this.toSafeNumber(overview?.dailyCashPayment) / this.toSafeNumber(dailyTotal)) * 100;
  });
  protected readonly overviewCreditRate = computed(() => {
    const overview = this.overview();
    const dailyTotal =
      overview?.dailyComparisonTotal ?? overview?.dailyCollectionTotal ?? overview?.dailyTotal;

    if (!dailyTotal) {
      return 0;
    }

    return (
      (this.toSafeNumber(overview?.dailyCreditCardPayment) / this.toSafeNumber(dailyTotal)) * 100
    );
  });

  ngOnDestroy(): void {
    this.overviewRequest?.unsubscribe();
    this.comparisonRequest?.unsubscribe();
    this.posAnalyticsRequest?.unsubscribe();
    this.clearAutoRefreshTimer();
  }

  protected updateBranchFilter(change: Partial<BranchFilters>): void {
    this.branchFilters.update((current) => ({ ...current, ...change }));
  }

  protected resetBranchFilters(): void {
    this.branchFilters.set(DEFAULT_FILTERS);
  }

  protected setAmount(field: 'minimum' | 'maximum', input: HTMLInputElement): void {
    this.updateBranchFilter({
      [field]: Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null
    });
  }

  protected selectDatePreset(preset: Exclude<DatePresetKey, 'custom'>): void {
    const range = computeDatePresetRange(preset);
    this.startDate.set(range.startDate);
    this.endDate.set(range.endDate);
    this.loadRows();
  }

  protected selectWarehouseDropdown(rawValue: string): void {
    const trimmed = rawValue.trim();
    this.inspectedBranchNo.set(null);
    this.updateAdminWarehouseNo(trimmed);
    if (!trimmed) {
      this.requestedScope.set('all');
      this.shiftDrillBranchNo.set(null);
    } else {
      this.requestedScope.set('current');
      this.shiftDrillBranchNo.set(Number(trimmed) || null);
    }
    this.resetBranchFilters();
    this.loadRows();
  }

  protected setComparisonMode(mode: ComparisonMode): void {
    if (this.comparisonMode() === mode) {
      return;
    }
    this.comparisonMode.set(mode);
    if (mode === 'none') {
      this.comparisonRequest?.unsubscribe();
      this.rawComparisonOverview.set(null);
      this.comparisonLoading.set(false);
    } else {
      this.loadComparisonOverview();
    }
  }

  protected toggleAutoRefresh(): void {
    const next = !this.autoRefreshEnabled();
    this.autoRefreshEnabled.set(next);
    this.clearAutoRefreshTimer();
    if (next) {
      this.autoRefreshTimer = setInterval(() => {
        if (!document.hidden && !this.isLoading() && !this.overviewLoading() && !this.comparisonLoading()) {
          this.loadRows();
        }
      }, 60000);
    }
  }

  private clearAutoRefreshTimer(): void {
    if (this.autoRefreshTimer !== null) {
      clearInterval(this.autoRefreshTimer);
      this.autoRefreshTimer = null;
    }
  }

  protected selectWorkspaceTab(tab: WorkspaceTab): void {
    this.activeWorkspaceTab.set(tab);
    if (tab === 'pos' && this.selectedSource() !== 'old') {
      this.ensurePosAnalyticsLoaded();
    }
  }

  protected selectPosSubTab(subTab: PosSubTab): void {
    this.activePosSubTab.set(subTab);
    this.ensurePosAnalyticsLoaded();
  }

  protected setPaymentCardMode(mode: 'donut' | 'methods'): void {
    this.paymentCardMode.set(mode);
  }

  protected setRegionDisplayMode(mode: 'cards' | 'table'): void {
    this.regionDisplayMode.set(mode);
  }

  protected setHoveredDonut(key: PaymentDonutSegment['key'] | null): void {
    this.hoveredDonutKey.set(key);
  }

  protected toggleRegionFilter(region: string): void {
    const current = this.branchFilters().region;
    this.updateBranchFilter({ region: current === region ? '' : region });
  }

  protected readonly hasOverviewGaps = computed(() =>
    this.overview()?.subeCirolari.some(hasSalesGap) ?? false
  );
  protected readonly gapBranch = signal<number | null>(null);
  protected readonly gapLimit = signal(50);
  protected readonly gapRows = computed(() => {
    const no = this.gapBranch();
    const rows = this.overview()?.subeCirolari ?? [];
    return receiptGapRows(no == null ? rows : rows.filter(row => row.branchNo === no));
  });
  protected readonly inspectedMethods = computed(() =>
    buildPaymentMethodBreakdown(this.inspectedBranch()?.paymentMethods ?? [])
  );

  protected showGaps(dialog: HTMLDialogElement, branch?: CashTurnoverOverviewBranchDto): void {
    this.gapBranch.set(branch?.branchNo ?? null);
    this.gapLimit.set(50);
    dialog.showModal();
  }

  protected openBranchInspector(branch: CashTurnoverOverviewBranchDto): void {
    this.inspectedBranchNo.set(branch.branchNo);
  }

  protected closeBranchInspector(): void {
    this.inspectedBranchNo.set(null);
  }

  protected handleEscapeKey(): void {
    if (typeof document !== 'undefined' && document.querySelector('dialog.receipt-gaps[open]')) return;
    if (typeof document !== 'undefined' && document.querySelector('.cdk-overlay-pane')) {
      return;
    }
    this.closeBranchInspector();
  }

  protected drillToBranchShifts(branchNo: number): void {
    this.inspectedBranchNo.set(null);
    this.shiftDrillBranchNo.set(branchNo);
    this.activeWorkspaceTab.set('shifts');
  }

  protected clearShiftDrill(): void {
    this.shiftDrillBranchNo.set(null);
  }

  protected toggleMobileBranchCard(branchNo: number): void {
    this.expandedMobileBranchNo.update((current) => (current === branchNo ? null : branchNo));
  }

  protected handleInsightClick(insight: TurnoverInsight): void {
    if (insight.branchNo) {
      this.inspectedBranchNo.set(insight.branchNo);
      return;
    }
    if (insight.targetTab) {
      this.selectWorkspaceTab(insight.targetTab);
    }
  }

  protected toggleBranchSort(field: BranchSortKey): void {
    if (this.branchSortField() === field) {
      this.branchSortDirection.set(this.branchSortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.branchSortField.set(field);
      this.branchSortDirection.set('desc');
    }
  }

  protected override fetchRows(_zamanlama: string, warehouseNo?: number) {
    this.markUpdatedNow();
    if (this.overviewPanelOpen() || this.activeWorkspaceTab() === 'pos') {
      this.loadOverview();
    }

    if (this.activeWorkspaceTab() === 'pos' && this.selectedSource() !== 'old') {
      this.ensurePosAnalyticsLoaded(true);
    }

    return this.kasaIslemleriService.getKasaCirolari(
      {
        warehouseNo,
        startDate: this.startDate().trim(),
        endDate: this.endDate().trim()
      },
      this.selectedSource()
    );
  }

  protected selectSource(source: CashTurnoverRouteSource): void {
    if (this.selectedSource() === source) {
      return;
    }

    this.selectedSource.set(source);
    if (source === 'old') {
      if (this.paymentCardMode() === 'methods') {
        this.paymentCardMode.set('donut');
      }
      if (this.activeWorkspaceTab() === 'pos') {
        this.activeWorkspaceTab.set('branches');
      }
    }
    this.loadRows();
  }

  protected selectOverviewScope(scope: 'all' | 'current'): void {
    if (!this.isAdminUser()) return;

    const own = getCurrentWarehouseNo(this.authService.currentUser());
    const target = scope === 'current' && own ? String(own) : '';
    if (this.overviewScope() === scope && this.adminWarehouseNo() === target) return;
    this.selectWarehouseDropdown(target);
  }

  protected toggleOverviewPanel(): void {
    const nextOpenState = !this.overviewPanelOpen();
    this.overviewPanelOpen.set(nextOpenState);

    if (nextOpenState) {
      this.loadOverview();
    } else {
      this.overviewRequest?.unsubscribe();
      this.comparisonRequest?.unsubscribe();
    }
  }

  protected getSourcePillCount(source: CashTurnoverRouteSource): number {
    switch (source) {
      case 'old':
        return this.oldRowCount();
      case 'total':
        return this.totalCount();
      case 'new':
      default:
        return this.newRowCount();
    }
  }

  protected getDailyGrossSalesTotal(overview: CashTurnoverOverviewDto): number {
    return overview.dailyGrossSalesTotal ?? overview.dailyTotal;
  }

  protected getDailyCollectionTotal(overview: CashTurnoverOverviewDto): number {
    return overview.dailyCollectionTotal ?? overview.dailyTotal;
  }

  protected getDailyComparisonTotal(overview: CashTurnoverOverviewDto): number {
    return overview.dailyComparisonTotal ?? overview.dailyCollectionTotal ?? overview.dailyTotal;
  }

  protected getDailyPaymentDataMissingBranchCount(overview: CashTurnoverOverviewDto): number {
    return overview.dailyPaymentDataMissingBranchCount ?? 0;
  }

  protected getBranchCollectionTotal(branch: CashTurnoverOverviewBranchDto): number {
    return branch.collectionTotal ?? getBranchComparisonTotal(branch);
  }

  protected getBranchGrossSalesTotal(branch: CashTurnoverOverviewBranchDto): number {
    return getBranchGrossSalesTotal(branch);
  }

  protected getBranchComparisonTotal(branch: CashTurnoverOverviewBranchDto): number {
    return getBranchComparisonTotal(branch);
  }

  protected getBranchGap(branch: CashTurnoverOverviewBranchDto): number {
    return salesGap(branch);
  }

  protected branchHasGap(branch: CashTurnoverOverviewBranchDto): boolean {
    return hasSalesGap(branch);
  }

  protected getBranchSharePercent(branch: CashTurnoverOverviewBranchDto): number {
    const total = this.overview() ? this.getDailyGrossSalesTotal(this.overview()!) : 0;
    if (!total) return 0;
    return (getBranchGrossSalesTotal(branch) / total) * 100;
  }

  protected getBranchPaymentMix(branch: CashTurnoverOverviewBranchDto): BranchPaymentMix {
    return calculateBranchPaymentMix(branch);
  }

  protected getBranchFreshness(branch: CashTurnoverOverviewBranchDto): BranchFreshnessInfo {
    return evaluateBranchFreshness(branch.lastBillTime, this.isTodaySelected());
  }

  protected getBranchFurparaRate(branch: CashTurnoverOverviewBranchDto): number {
    if (!branch.customerCount) return 0;
    return (branch.furparaCardCustomerCount / branch.customerCount) * 100;
  }

  protected getBranchDelta(branchNo: number): BranchDeltaSummary | null {
    return this.branchDeltaMap().get(branchNo) ?? null;
  }

  protected formatDeltaLabel(delta: MetricDelta | null): string {
    if (!delta) return '';
    if (delta.percent === null) {
      return delta.direction === 'up' ? 'Yeni' : '—';
    }
    const sign = delta.percent > 0 ? '+' : '';
    return `${sign}${delta.percent.toLocaleString('tr-TR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    })}%`;
  }

  protected formatCurrencyCompact(value: number): string {
    return `${value.toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })} TL`;
  }

  protected formatPercent(value: number): string {
    return `%${value.toLocaleString('tr-TR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    })}`;
  }

  protected formatTurkishDate(isoDate: string): string {
    const [year, month, day] = isoDate.split('-');
    if (!year || !month || !day) return isoDate;
    return `${day}.${month}.${year}`;
  }

  protected override getLoadingMessage(): string {
    return `${this.selectedSourceLabel()} için seçilen tarih aralığındaki kasa ciro kayıtları getiriliyor.`;
  }

  protected override getEmptyMessage(): string {
    return `${this.selectedSourceLabel()} için seçilen tarih aralığında kasa ciro kaydı bulunmuyor.`;
  }

  protected override getTableFilterPlaceholder(): string {
    return 'Tarih, kaynak, şube, vardiya, kasiyer veya tutar ara';
  }

  protected getListExportFileName(): string {
    return [
      'Kasa Cirolari',
      this.selectedSourceLabel(),
      this.selectedDateRangeLabel(),
      this.selectedWarehouseLabel()
    ].join(' ');
  }

  protected async exportOverview(): Promise<void> {
    const overview = this.overview();

    if (
      !overview ||
      !overview.subeCirolari.length ||
      this.overviewLoading() ||
      this.overviewExporting()
    ) {
      return;
    }

    const sheets = this.buildOverviewSheets(overview);

    this.overviewExporting.set(true);
    this.excelExportErrorMessage.set(null);

    try {
      await exportRowsToExcel({
        fileName: [
          'Kasa Ciro Ozeti',
          this.selectedSourceLabel(),
          this.selectedDateRangeLabel(),
          this.overviewScopeLabel(),
          this.branchFilters().region
        ]
          .filter(Boolean)
          .join(' '),
        sheets
      });
    } catch {
      this.excelExportErrorMessage.set('Excel dosyası oluşturulamadı.');
    } finally {
      this.overviewExporting.set(false);
    }
  }

  protected override buildDetailData(row: CashTurnoverListItemDto): CashTurnoverDetailDialogData {
    return {
      summary: row,
      routeSource: row.source
    };
  }

  protected override getTrackId(_index: number, row: CashTurnoverListItemDto): string {
    return [
      toDateOnly(row.businessDate),
      row.warehouseNo,
      row.shiftNo,
      row.cashierCode,
      row.source
    ].join('|');
  }

  protected readonly trackByBranch = (_index: number, row: CashTurnoverOverviewBranchDto): string =>
    `${row.branchNo}-${row.region}`;

  private markUpdatedNow(): void {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    this.lastUpdatedTime.set(`${hh}:${mm}:${ss}`);
  }

  private loadOverview(): void {
    this.overviewRequest?.unsubscribe();
    this.comparisonRequest?.unsubscribe();
    this.rawComparisonOverview.set(null);
    this.rawOverview.set(null);
    this.overviewError.set(null);
    this.loadedOverviewKey.set(this.overviewKey());
    if (!this.startDate() || !this.endDate() || this.startDate() > this.endDate()) {
      this.overviewError.set('Geçerli bir tarih aralığı seçin.');
      return;
    }

    const requestWarehouseNo =
      this.isAdminUser() && this.overviewScope() === 'current'
        ? this.selectedBranchNo() ?? undefined
        : undefined;

    this.overviewLoading.set(true);
    this.overviewRequest = this.kasaIslemleriService
      .getKasaCiroOzeti(
        {
          startDate: this.startDate().trim(),
          endDate: this.endDate().trim(),
          warehouseNo: requestWarehouseNo
        },
        this.selectedSource()
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.overviewLoading.set(false))
      )
      .subscribe({
        next: (overview: CashTurnoverOverviewDto) => {
          if (this.isAdminUser() && this.overviewScope() === 'all') {
            const options = [...overview.subeCirolari, ...(overview.missingBranches ?? [])];
            this.allBranchOptions.set(options.map(item => ({
              branchNo: item.branchNo,
              label: `${item.branchNo} - ${item.branchName}`,
              region: branchRegion(item)
            })));
          }
          this.rawOverview.set(overview);
          if (this.comparisonMode() !== 'none') {
            this.loadComparisonOverview();
          }
        },
        error: (error: unknown) => {
          this.overviewError.set(
            this.resolveHttpErrorMessage(
              error,
              'Kasa ciro özeti getirilemedi. Tarih aralığını ve kaynak seçimini kontrol edin.'
            )
          );
        }
      });
  }

  private loadComparisonOverview(): void {
    const range = this.comparisonRange();
    if (!range) {
      this.rawComparisonOverview.set(null);
      return;
    }

    this.comparisonRequest?.unsubscribe();
    this.comparisonLoading.set(true);

    const requestWarehouseNo =
      this.isAdminUser() && this.overviewScope() === 'current'
        ? this.selectedBranchNo() ?? undefined
        : undefined;

    this.comparisonRequest = this.kasaIslemleriService
      .getKasaCiroOzeti(
        {
          startDate: range.startDate,
          endDate: range.endDate,
          warehouseNo: requestWarehouseNo
        },
        this.selectedSource()
      )
      .pipe(
        catchError(() => of(null as CashTurnoverOverviewDto | null)),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.comparisonLoading.set(false))
      )
      .subscribe((data: CashTurnoverOverviewDto | null) => {
        this.rawComparisonOverview.set(data);
      });
  }

  private buildAnalysisKey(): string {
    return [
      this.startDate().trim(),
      this.endDate().trim(),
      this.overviewScope() === 'current' ? this.selectedBranchNo() ?? '' : 'all'
    ].join('|');
  }

  private ensurePosAnalyticsLoaded(force = false): void {
    if (!this.overview() && !this.overviewLoading()) this.loadOverview();
    if (this.activePosSubTab() === 'methods') return;
    const key = this.buildAnalysisKey();
    if (!force && this.loadedPosAnalyticsKey() === key) {
      return;
    }
    this.loadedPosAnalyticsKey.set(key);
    this.posError.set(null);
    this.rawRegisters.set([]);
    this.rawAnomalies.set([]);

    if (
      typeof this.kasaIslemleriService.getYeniKasaKasaOzeti !== 'function' ||
      typeof this.kasaIslemleriService.getYeniKasaAnomaliler !== 'function'
    ) {
      return;
    }

    const warehouseNo =
      this.isAdminUser() && this.overviewScope() === 'current'
        ? this.selectedBranchNo() ?? undefined
        : !this.isAdminUser()
          ? this.selectedBranchNo() ?? undefined
          : undefined;
    const req = {
      startDate: this.startDate().trim(),
      endDate: this.endDate().trim(),
      warehouseNo,
      take: 150
    };

    this.posAnalyticsRequest?.unsubscribe();
    this.posAnalyticsLoading.set(true);
    this.posAnalyticsRequest = forkJoin({
      registers: this.kasaIslemleriService.getYeniKasaKasaOzeti(req),
      anomalies: this.kasaIslemleriService.getYeniKasaAnomaliler(req)
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.posAnalyticsLoading.set(false))
    ).subscribe({
      next: (result: { registers: YeniKasaKasaOzetItemDto[]; anomalies: YeniKasaAnomalyItemDto[] }) => {
        this.rawRegisters.set(result.registers);
        this.rawAnomalies.set(result.anomalies);
      },
      error: (error: unknown) => {
        this.loadedPosAnalyticsKey.set('');
        this.posError.set(this.resolveHttpErrorMessage(error, 'Kasa ve anomali bilgileri alınamadı.'));
      }
    });
  }

  private toSafeNumber(value: unknown): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === 'string' && value.trim()) {
      const parsedValue = Number(value);

      if (Number.isFinite(parsedValue)) {
        return parsedValue;
      }
    }

    return 0;
  }

  private buildOverviewSheets(overview: CashTurnoverOverviewDto): ExcelExportSheet<object>[] {
    const sheets: ExcelExportSheet<object>[] = [
      {
        sheetName: 'Dönem Özeti',
        rows: [overview],
        columns: this.getOverviewSummaryExportColumns()
      },
      {
        sheetName: 'Bölge Toplamları',
        rows: this.filteredRegionRows(),
        columns: [
          { label: 'Bölge', value: 'region' },
          { label: 'Şube Sayısı', value: 'branchCount', type: 'number' },
          { label: 'Brüt Satış', value: 'dailyTotal', type: 'currency' },
          { label: 'Ciro Payı (%)', value: 'share', type: 'number' },
          { label: 'Tahsilat', value: 'dailyCollectionTotal', type: 'currency' },
          { label: 'Mutabakat', value: 'dailyComparisonTotal', type: 'currency' },
          { label: 'Nakit', value: 'dailyCashPayment', type: 'currency' },
          { label: 'Kredi Kartı', value: 'dailyCreditCardPayment', type: 'currency' },
          { label: 'Mağaza Kartı', value: 'dailyStoreCardPayment', type: 'currency' },
          { label: 'Diğer', value: 'dailyOtherPayment', type: 'currency' },
          { label: 'Tanımsız', value: 'dailyUnknownPayment', type: 'currency' },
          { label: 'Net Satış', value: 'dailyNetSalesTotal', type: 'currency' },
          { label: 'Yemek Çeki', value: 'dailyGiftCardPayment', type: 'currency' },
          { label: 'Vadeli / Online', value: 'dailyFuturesSalesTotal', type: 'currency' },
          { label: this.adjustmentLabel(), value: 'dailyExpenseNoteTotal', type: 'currency' },
          { label: 'Müşteri', value: 'dailyCustomerCount', type: 'number' },
          { label: 'Furpara Kartlı', value: 'dailyFurparaCardCustomerCount', type: 'number' },
          { label: 'Ort. Sepet', value: 'averageBasketAmount', type: 'currency' },
          {
            label: 'Ödeme Verisi Eksik Şube',
            value: 'dailyPaymentDataMissingBranchCount',
            type: 'number'
          }
        ]
      },
      {
        sheetName: 'Şube Toplamları',
        rows: this.branchOverviewRows(),
        columns: this.getBranchOverviewExportColumns()
      }
    ];

    if (this.missingBranches().length > 0) {
      sheets.push({
        sheetName: 'Cirosu Gelmeyen Şubeler',
        rows: this.missingBranches(),
        columns: [
          { label: 'Bölge', value: 'region' },
          { label: 'Şube No', value: 'branchNo', type: 'number' },
          { label: 'Şube Adı', value: 'branchName' },
          {
            label: 'Durum',
            value: (row: MissingBranchItem) =>
              row.reason === 'zero-sales' ? 'Sıfır ciro' : 'Veri gelmedi'
          }
        ]
      });
    }

    if (this.paymentMethodRows().length > 0) {
      sheets.push({
        sheetName: 'Ödeme Yöntemleri',
        rows: this.paymentMethodRows(),
        columns: [
          { label: 'Kod', value: 'code' },
          { label: 'Ödeme Yöntemi', value: 'name' },
          { label: 'Kategori', value: 'categoryLabel' },
          { label: 'Fiş Sayısı', value: 'receiptCount', type: 'number' },
          { label: 'Ödeme Satırı', value: 'lineCount', type: 'number' },
          { label: 'Tutar', value: 'amount', type: 'currency' },
          { label: 'Tahsilat', value: 'collectionAmount', type: 'currency' },
          { label: 'Pay (%)', value: 'share', type: 'number' }
        ]
      });
    }

    const methods = overview.subeCirolari.flatMap(branch =>
      buildPaymentMethodBreakdown(branch.paymentMethods ?? []).map(method => ({
        ...method, branchNo: branch.branchNo, branchName: branch.branchName
      }))
    );
    if (methods.length) {
      sheets.push({
        sheetName: 'Şube Ödeme Yöntemleri', rows: methods,
        columns: [
          { label: 'Şube No', value: 'branchNo', type: 'number' },
          { label: 'Şube', value: 'branchName' },
          { label: 'Ödeme yöntemi', value: 'name' },
          { label: 'Kategori', value: 'categoryLabel' },
          { label: 'Fiş', value: 'receiptCount', type: 'number' },
          { label: 'Ödeme satırı', value: 'lineCount', type: 'number' },
          { label: 'Tutar', value: 'amount', type: 'currency' },
          { label: 'Tahsilat', value: 'collectionAmount', type: 'currency' }
        ]
      });
    }
    const gaps = receiptGapRows(overview.subeCirolari).map(row => ({
      ...row, displayReceipt: row.receivedAt ? row.receiptNo || 'Numarasız' : 'Fiş detayı yok'
    }));
    if (gaps.length) {
      sheets.push({
        sheetName: 'Mutabakat Farkları', rows: gaps,
        columns: [
          { label: 'Şube No', value: 'branchNo', type: 'number' },
          { label: 'Şube', value: 'branchName' },
          { label: 'Tarih ve saat', value: 'receivedAt' },
          { label: 'Kasa', value: 'registerNo' },
          { label: 'Fiş', value: 'displayReceipt' },
          { label: 'Brüt satış', value: 'salesAmount', type: 'currency' },
          { label: 'Tahsilat', value: 'collectionAmount', type: 'currency' },
          { label: 'Fark', value: 'difference', type: 'currency' }
        ]
      });
    }
    return sheets;
  }

  private getOverviewSummaryExportColumns(): readonly ExcelExportColumn<CashTurnoverOverviewDto>[] {
    return [
      { label: 'Kaynak', value: () => this.selectedSourceLabel() },
      { label: 'Kapsam', value: () => this.overviewScopeLabel() },
      { label: 'Bölge', value: () => this.branchFilters().region || 'Tüm bölgeler' },
      { label: 'Şube araması', value: () => this.branchFilters().search },
      {
        label: 'Durum',
        value: () => this.statusOptions.find((o) => o.value === this.branchFilters().status)?.label
      },
      { label: 'Alt sınır (TL)', value: () => this.branchFilters().minimum, type: 'currency' },
      { label: 'Üst sınır (TL)', value: () => this.branchFilters().maximum, type: 'currency' },
      { label: 'Tarih Aralığı', value: () => this.selectedDateRangeLabel() },
      {
        label: 'Brüt Satış',
        value: (row) => row.dailyGrossSalesTotal ?? row.dailyTotal,
        type: 'currency'
      },
      {
        label: 'Tahsilat',
        value: (row) => row.dailyCollectionTotal ?? row.dailyTotal,
        type: 'currency'
      },
      {
        label: 'Mutabakat Toplamı',
        value: (row) => row.dailyComparisonTotal ?? row.dailyTotal,
        type: 'currency'
      },
      { label: 'Müşteri', value: 'dailyCustomerCount', type: 'number' },
      { label: 'Furpara Kartlı Müşteri', value: 'dailyFurparaCardCustomerCount', type: 'number' },
      { label: 'İndirim Kartlı Müşteri', value: 'dailyDiscountCardCustomerCount', type: 'number' },
      { label: 'Nakit', value: 'dailyCashPayment', type: 'currency' },
      { label: 'Kredi Kartı', value: 'dailyCreditCardPayment', type: 'currency' },
      { label: 'Mağaza Kartı', value: 'dailyStoreCardPayment', type: 'currency' },
      { label: 'Diğer', value: 'dailyOtherPayment', type: 'currency' },
      { label: 'Tanımsız', value: 'dailyUnknownPayment', type: 'currency' },
      { label: 'Net Satış', value: 'dailyNetSalesTotal', type: 'currency' },
      { label: 'Yemek Çeki / Hediye Kartı', value: 'dailyGiftCardPayment', type: 'currency' },
      { label: 'Vadeli / Online', value: 'dailyFuturesSalesTotal', type: 'currency' },
      { label: this.adjustmentLabel(), value: 'dailyExpenseNoteTotal', type: 'currency' },
      {
        label: 'Ödeme Verisi Eksik Şube',
        value: (row) => row.dailyPaymentDataMissingBranchCount ?? 0,
        type: 'number'
      },
      { label: 'Ort. Sepet', value: 'averageBasketAmount', type: 'currency' },
      { label: 'Nakit Oranı (%)', value: () => this.overviewCashRate(), type: 'number' },
      { label: 'Kredi Oranı (%)', value: () => this.overviewCreditRate(), type: 'number' }
    ];
  }

  private getBranchOverviewExportColumns(): readonly ExcelExportColumn<CashTurnoverOverviewBranchDto>[] {
    return [
      { label: 'Şube No', value: 'branchNo', type: 'number' },
      { label: 'Şube', value: 'branchName' },
      { label: 'Bölge', value: (row) => branchRegion(row) },
      { label: 'Müşteri', value: 'customerCount', type: 'number' },
      { label: 'Furpara Kartlı', value: 'furparaCardCustomerCount', type: 'number' },
      { label: 'İndirim Kartlı', value: 'discountCardCustomerCount', type: 'number' },
      { label: 'Son Fiş', value: 'lastBillTime' },
      { label: 'Nakit', value: 'cashTotal', type: 'currency' },
      { label: 'Kredi Kartı', value: 'creditTotal', type: 'currency' },
      { label: 'Mağaza Kartı', value: 'storeCardTotal', type: 'currency' },
      { label: 'Diğer', value: 'otherPaymentTotal', type: 'currency' },
      { label: 'Tanımsız', value: 'unknownPaymentTotal', type: 'currency' },
      { label: 'Net Satış', value: 'netSalesTotal', type: 'currency' },
      { label: 'Yemek Çeki', value: 'giftCardTotal', type: 'currency' },
      { label: 'Vadeli / Online', value: 'futuresSalesTotal', type: 'currency' },
      { label: this.adjustmentLabel(), value: 'expenseNoteTotal', type: 'currency' },
      {
        label: 'Tahsilat',
        value: (row) => row.collectionTotal ?? getBranchComparisonTotal(row),
        type: 'currency'
      },
      { label: 'Brüt Satış', value: (row) => getBranchGrossSalesTotal(row), type: 'currency' },
      { label: 'Mutabakat', value: (row) => getBranchComparisonTotal(row), type: 'currency' },
      {
        label: 'Ödeme Verisi Eksik',
        value: (row) => (row.paymentDataMissing ? 'Evet' : 'Hayır')
      },
      { label: 'Ort. Sepet', value: 'averageBasketAmount', type: 'currency' }
    ];
  }
}
