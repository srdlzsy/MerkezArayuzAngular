import { CommonModule } from '@angular/common';
import '@angular/common/locales/global/tr';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  LOCALE_ID,
  OnDestroy,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, Subscription, catchError, finalize, map, of } from 'rxjs';
import type {
  KasaCiroBranchDto,
  YeniKasaAnalizHttpRequest,
  YeniKasaAnomalyItemDto,
  YeniKasaCiroOzetItemDto,
  YeniKasaDashboardOzetDto,
  YeniKasaFisDetayDto,
  YeniKasaFisMutabakatItemDto,
  YeniKasaKasaOzetItemDto,
  YeniKasaPaymentMethodItemDto,
  YeniKasaSaglikOzetItemDto
} from '@interfaces';

import {
  KasaIslemleriService,
  type PromotionSales
} from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import {
  currentUserCanUseAllWarehouses,
  formatCurrentWarehouseLabel
} from '../../../core/admin-warehouse.helpers';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import { ApiListTableColumn } from '../../../core/api-list-table/api-list-table.types';
import { ExcelExportButtonComponent } from '../../../core/excel-export/excel-export-button.component';
import {
  ExcelExportColumn,
  ExcelExportSheet,
  exportRowsToExcel
} from '../../../core/excel-export/excel-export.utils';
import {
  DATE_PRESET_OPTIONS,
  DONUT_RADIUS,
  DatePresetKey,
  DonutSegment,
  RankedBarItem,
  buildAnomalyDonut,
  buildAnomalyTypeBars,
  buildDonutSegments,
  buildHealthDonut,
  healthCounts,
  buildHealthIssueBars,
  buildPaymentMethodBars,
  buildPaymentMethodDonut,
  buildPromotionBars,
  buildPromotionDonut,
  buildRegisterPaymentDonut,
  buildWarehouseRankingBars,
  computeDatePresetRange,
  detectDatePreset
} from './yeni-kasa-analysis';

type YeniKasaAnalizTab =
  | 'saglik-ozeti'
  | 'ciro-ozeti'
  | 'kasa-ozeti'
  | 'fis-mutabakat'
  | 'anomaliler'
  | 'promosyon-analizi'
  | 'odeme-tipleri';

const ALL_WAREHOUSES_PERMISSION = 'kasa-islemleri.yeni-kasa-analizleri.all-warehouses';

type YeniKasaAnalizRow =
  | YeniKasaSaglikOzetItemDto
  | YeniKasaCiroOzetItemDto
  | YeniKasaKasaOzetItemDto
  | YeniKasaFisMutabakatItemDto
  | YeniKasaAnomalyItemDto
  | PromotionSales
  | YeniKasaPaymentMethodItemDto;

interface TabDefinition {
  id: YeniKasaAnalizTab;
  label: string;
  summary: string;
}

interface QuickDrillFilter {
  type: RankedBarItem['filterType'];
  value: string;
  label: string;
}

interface BranchOption {
  branchNo: number;
  label: string;
}

type RowsByTab = Record<YeniKasaAnalizTab, YeniKasaAnalizRow[]>;
type YeniKasaSaleRow = NonNullable<YeniKasaFisDetayDto['saleRows']>[number];
type YeniKasaProductLineRow = NonNullable<YeniKasaFisDetayDto['productLines']>[number];
type YeniKasaPaymentRow = NonNullable<YeniKasaFisDetayDto['payments']>[number];

const EMPTY_ROWS_BY_TAB: RowsByTab = {
  'saglik-ozeti': [],
  'ciro-ozeti': [],
  'kasa-ozeti': [],
  'fis-mutabakat': [],
  anomaliler: [],
  'promosyon-analizi': [],
  'odeme-tipleri': []
};

function formatDateOnly(value: string | null | undefined): string {
  const normalizedValue = value?.trim() ?? '';
  if (!normalizedValue) return '-';
  return normalizedValue.includes('T')
    ? normalizedValue.split('T')[0] ?? normalizedValue
    : normalizedValue;
}

const dateTimeFormat = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
const moneyFormat = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quantityFormat = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

function formatDateTime(value: string | null | undefined): string {
  const normalizedValue = value?.trim() ?? '';
  if (!normalizedValue) return '-';
  const date = new Date(normalizedValue);
  return Number.isNaN(date.getTime()) ? normalizedValue : dateTimeFormat.format(date);
}

function formatNumber(value: number | null | undefined, digits: 2 | 3 = 2): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '-';
  return (digits === 3 ? quantityFormat : moneyFormat).format(value);
}

function buildWarehouseLabel(row: { warehouseNo?: number; warehouseName?: string }): string {
  const warehouseName = row.warehouseName?.trim() ?? '';
  const warehouseNo = row.warehouseNo;
  if (warehouseName && Number.isFinite(warehouseNo)) return `${warehouseName} (${warehouseNo})`;
  if (warehouseName) return warehouseName;
  return Number.isFinite(warehouseNo) ? String(warehouseNo) : '-';
}

const labels: Record<string, string> = {
  Cash: 'Nakit',
  CreditCard: 'Banka / kredi kartı',
  GiftCard: 'Yemek / hediye kartı',
  Online: 'Online / harici',
  StoreCard: 'Furpa kart',
  None: 'Tahsilat dışı',
  Other: 'Diğer',
  Unknown: 'Tanımsız',
  MissingUuid: 'Fiş UUID eksik',
  MissingWarehouseMapping: 'Depo eşleşmedi',
  EmptyCashRegisterNo: 'Kasa no eksik',
  MissingCashier: 'Kasiyer eksik',
  DuplicateSaleRow: 'Tekrarlı satış',
  DuplicateReceiptNumber: 'Tekrarlı fiş no',
  MissingSaleItems: 'Ürün satırı yok',
  MissingPayment: 'Ödeme yok',
  MissingPaymentAmount: 'Eksik tahsilat',
  OverPaymentAmount: 'Fazla tahsilat',
  SaleLineTotalMismatch: 'Ürün tutarı farklı',
  UnknownPaymentMethod: 'Ödeme yöntemi eşleşmedi',
  High: 'Yüksek',
  Medium: 'Orta',
  Low: 'Düşük',
  OK: 'Uyumlu',
  Problem: 'Kontrol edin'
};
const labelOf = (key: string) => labels[key] ?? key;

function getRiskLabel(riskLevel: string | null | undefined): string {
  switch (riskLevel) {
    case 'Critical':
      return 'Kritik';
    case 'Warning':
      return 'Uyarı';
    case 'Healthy':
      return 'Sağlıklı';
    default:
      return riskLevel?.trim() || '-';
  }
}

const PROMOTION_COLUMNS: readonly ApiListTableColumn<PromotionSales>[] = [
  { key: 'warehouseNo', label: 'Şube' },
  { key: 'promotionId', label: 'Kampanya no' },
  { key: 'name', label: 'Kampanya' },
  { key: 'code', label: 'Tip' },
  { key: 'receiptCount', label: 'Fiş' },
  { key: 'gross', label: 'İndirim öncesi', resolveValue: (row) => formatNumber(row.gross) },
  { key: 'discount', label: 'İndirim', resolveValue: (row) => formatNumber(row.discount) },
  { key: 'net', label: 'İndirim sonrası', resolveValue: (row) => formatNumber(row.net) },
  { key: 'averageBasket', label: 'Ort. sepet', resolveValue: (row) => formatNumber(row.averageBasket) }
];

const SAGLIK_OZETI_COLUMNS: readonly ApiListTableColumn<YeniKasaSaglikOzetItemDto>[] = [
  { key: 'riskLevel', label: 'Risk', type: 'status', resolveValue: (row) => getRiskLabel(row.riskLevel) },
  { key: 'businessDate', label: 'Tarih', resolveValue: (row) => formatDateOnly(row.businessDate) },
  { key: 'warehouseName', label: 'Şube', resolveValue: (row) => buildWarehouseLabel(row) },
  { key: 'cashRegisterNo', label: 'Kasa' },
  { key: 'receiptCount', label: 'Fiş' },
  { key: 'problemReceiptCount', label: 'Problemli Fiş' },
  { key: 'criticalProblemCount', label: 'Kritik' },
  { key: 'saleTotal', label: 'Satış', resolveValue: (row) => formatNumber(row.saleTotal) },
  { key: 'paymentTotal', label: 'Ödeme', resolveValue: (row) => formatNumber(row.paymentTotal) },
  { key: 'refundCount', label: 'İade Adedi' },
  { key: 'refundTotal', label: 'İade Tutarı', resolveValue: (row) => formatNumber(row.refundTotal) },
  { key: 'differenceTotal', label: 'Mutlak fark', resolveValue: (row) => formatNumber(row.differenceTotal) },
  { key: 'topIssues', label: 'Öne çıkan sorunlar', resolveValue: (row) => row.topIssues?.map(labelOf).join(', ') || '-' },
  { key: 'lastSaleAt', label: 'Son Satış', resolveValue: (row) => formatDateTime(row.lastSaleAt) }
];

const CIRO_OZETI_COLUMNS: readonly ApiListTableColumn<YeniKasaCiroOzetItemDto>[] = [
  { key: 'businessDate', label: 'Tarih', resolveValue: (row) => formatDateOnly(row.businessDate) },
  { key: 'warehouseName', label: 'Şube', resolveValue: (row) => buildWarehouseLabel(row) },
  { key: 'cashRegisterNo', label: 'Kasa' },
  { key: 'cashierCode', label: 'Kasiyer Kodu' },
  { key: 'cashierName', label: 'Kasiyer' },
  { key: 'receiptCount', label: 'Fiş' },
  { key: 'saleRowCount', label: 'Satış Satırı' },
  { key: 'productLineCount', label: 'Ürün Satırı' },
  { key: 'productQuantity', label: 'Miktar', resolveValue: (row) => formatNumber(row.productQuantity, 3) },
  { key: 'saleTotal', label: 'Satış', resolveValue: (row) => formatNumber(row.saleTotal) },
  { key: 'paymentTotal', label: 'Ödeme', resolveValue: (row) => formatNumber(row.paymentTotal) },
  { key: 'refundCount', label: 'İade Adedi' },
  { key: 'refundTotal', label: 'İade Tutarı', resolveValue: (row) => formatNumber(row.refundTotal) },
  { key: 'difference', label: 'Fark', resolveValue: (row) => formatNumber(row.difference) },
  { key: 'lastSaleAt', label: 'Son Satış', resolveValue: (row) => formatDateTime(row.lastSaleAt) }
];

const KASA_OZETI_COLUMNS: readonly ApiListTableColumn<YeniKasaKasaOzetItemDto>[] = [
  { key: 'businessDate', label: 'Tarih', resolveValue: (row) => formatDateOnly(row.businessDate) },
  { key: 'warehouseName', label: 'Şube', resolveValue: (row) => buildWarehouseLabel(row) },
  { key: 'cashRegisterNo', label: 'Kasa' },
  { key: 'receiptCount', label: 'Fiş' },
  { key: 'cashierCount', label: 'Kasiyer' },
  { key: 'saleTotal', label: 'Satış', resolveValue: (row) => formatNumber(row.saleTotal) },
  { key: 'paymentTotal', label: 'Ödeme', resolveValue: (row) => formatNumber(row.paymentTotal) },
  { key: 'refundCount', label: 'İade Adedi' },
  { key: 'refundTotal', label: 'İade Tutarı', resolveValue: (row) => formatNumber(row.refundTotal) },
  { key: 'cashTotal', label: 'Nakit', resolveValue: (row) => formatNumber(row.cashTotal) },
  { key: 'creditCardTotal', label: 'Kart', resolveValue: (row) => formatNumber(row.creditCardTotal) },
  { key: 'giftCardTotal', label: 'Yemek / hediye', resolveValue: (row) => formatNumber(row.giftCardTotal) },
  { key: 'onlineTotal', label: 'Online / harici', resolveValue: (row) => formatNumber(row.onlineTotal) },
  { key: 'storeCardTotal', label: 'Furpa kart', resolveValue: (row) => formatNumber(row.storeCardTotal) },
  { key: 'otherPaymentTotal', label: 'Diğer', resolveValue: (row) => formatNumber(row.otherPaymentTotal) },
  { key: 'nonCollectionPaymentTotal', label: 'Tahsilat dışı', resolveValue: (row) => formatNumber(row.nonCollectionPaymentTotal ?? 0) },
  { key: 'unknownPaymentTotal', label: 'Bilinmeyen', resolveValue: (row) => formatNumber(row.unknownPaymentTotal) },
  { key: 'difference', label: 'Fark', resolveValue: (row) => formatNumber(row.difference) },
  { key: 'lastSaleAt', label: 'Son Satış', resolveValue: (row) => formatDateTime(row.lastSaleAt) }
];

const FIS_MUTABAKAT_COLUMNS: readonly ApiListTableColumn<YeniKasaFisMutabakatItemDto>[] = [
  { key: 'businessDate', label: 'Tarih', resolveValue: (row) => formatDateOnly(row.businessDate) },
  { key: 'warehouseName', label: 'Şube', resolveValue: (row) => buildWarehouseLabel(row) },
  { key: 'cashRegisterNo', label: 'Kasa' },
  { key: 'cashierCode', label: 'Kasiyer' },
  { key: 'receiptNumber', label: 'Fiş No' },
  { key: 'promotionId', label: 'Kampanya no' },
  { key: 'promotionDiscount', label: 'İndirim', resolveValue: (row) => formatNumber(row.promotionDiscount) },
  { key: 'paymentSummary', label: 'Ödeme dağılımı' },
  { key: 'paymentMethodCount', label: 'Yöntem' },
  { key: 'status', label: 'Durum', type: 'status', resolveValue: (row) => labelOf(row.status) },
  { key: 'saleTotal', label: 'Satış', resolveValue: (row) => formatNumber(row.saleTotal) },
  { key: 'productLineTotal', label: 'Ürün Toplamı', resolveValue: (row) => formatNumber(row.productLineTotal) },
  { key: 'paymentTotal', label: 'Ödeme', resolveValue: (row) => formatNumber(row.paymentTotal) },
  { key: 'salePaymentDifference', label: 'Ödeme Farkı', resolveValue: (row) => formatNumber(row.salePaymentDifference) },
  { key: 'saleLineDifference', label: 'Satır Farkı', resolveValue: (row) => formatNumber(row.saleLineDifference) },
  { key: 'issues', label: 'Sorunlar', resolveValue: (row) => row.issues?.map(labelOf).join(', ') || '-' },
  { key: 'receivedAt', label: 'Alınma', resolveValue: (row) => formatDateTime(row.receivedAt) }
];

const ANOMALI_COLUMNS: readonly ApiListTableColumn<YeniKasaAnomalyItemDto>[] = [
  { key: 'severity', label: 'Seviye', type: 'status', resolveValue: (row) => labelOf(row.severity) },
  { key: 'type', label: 'Tip', resolveValue: (row) => labelOf(row.type) },
  { key: 'businessDate', label: 'Tarih', resolveValue: (row) => formatDateOnly(row.businessDate) },
  { key: 'warehouseName', label: 'Şube', resolveValue: (row) => buildWarehouseLabel(row) },
  { key: 'cashRegisterNo', label: 'Kasa' },
  { key: 'cashierCode', label: 'Kasiyer' },
  { key: 'receiptNumber', label: 'Fiş No' },
  { key: 'saleTotal', label: 'Satış', resolveValue: (row) => formatNumber(row.saleTotal) },
  { key: 'paymentTotal', label: 'Ödeme', resolveValue: (row) => formatNumber(row.paymentTotal) },
  { key: 'difference', label: 'Fark', resolveValue: (row) => formatNumber(row.difference) },
  { key: 'description', label: 'Açıklama' }
];

const ODEME_TIPI_COLUMNS: readonly ApiListTableColumn<YeniKasaPaymentMethodItemDto>[] = [
  { key: 'paymentMethodCode', label: 'Kod' },
  { key: 'paymentMethodName', label: 'Ödeme Tipi' },
  { key: 'category', label: 'Kategori', type: 'status', resolveValue: (row) => labelOf(row.category) },
  { key: 'paymentMethodId', label: 'Yöntem ID' },
  { key: 'pavoMediator', label: 'Pavo aracı' },
  { key: 'pavoType', label: 'Pavo tipi' },
  { key: 'paymentLineCount', label: 'Satır' },
  { key: 'receiptCount', label: 'Fiş sayısı' },
  { key: 'collectionAmount', label: 'Tahsilat', resolveValue: (row) => formatNumber(row.collectionAmount) },
  { key: 'amount', label: 'Satır tutarı', resolveValue: (row) => formatNumber(row.amount) },
  { key: 'isKnown', label: 'Eşleşme', resolveValue: (row) => (row.isKnown ? 'Biliniyor' : 'Bilinmiyor') }
];

@Component({
  selector: 'app-yeni-kasa-analizleri-list',
  providers: [{ provide: LOCALE_ID, useValue: 'tr-TR' }],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ApiListTableComponent, ExcelExportButtonComponent],
  templateUrl: './yeni-kasa-analizleri-list.component.html',
  styleUrl: './yeni-kasa-analizleri-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'handleEscapeKey()' }
})
export class YeniKasaAnalizleriListComponent implements OnDestroy {
  protected readonly page: DocsContentPage = DOCS_PAGES['yeni-kasa-analizleri'];
  protected readonly datePresetOptions = DATE_PRESET_OPTIONS;
  protected readonly donutRadius = DONUT_RADIUS;
  protected readonly tabs: readonly TabDefinition[] = [
    { id: 'saglik-ozeti', label: 'Sağlık', summary: 'Şube ve kasa bazında risk, problemli fiş ve öne çıkan sorunlar' },
    { id: 'ciro-ozeti', label: 'Ciro Özeti', summary: 'Şube, kasa ve kasiyer bazında satış ve ödeme mutabakatı' },
    { id: 'kasa-ozeti', label: 'Kasa Özeti', summary: 'Kasa bazında nakit, kart, yemek çeki, online ve bilinmeyen toplamlar' },
    { id: 'fis-mutabakat', label: 'Fiş Mutabakat', summary: 'Fiş tutarı, ürün satırları ve ödeme toplamı karşılaştırması' },
    { id: 'anomaliler', label: 'Anomaliler', summary: 'Mükerrer kayıtlar, bilinmeyen ödemeler ve tutar farkları' },
    { id: 'promosyon-analizi', label: 'Promosyon Analizi', summary: 'Kampanya ve şubeye göre satış ve indirim performansı' },
    { id: 'odeme-tipleri', label: 'Ödeme Tipleri', summary: 'Shopigo ödeme kodları ve ödeme yöntemi eşleşmeleri' }
  ];

  protected readonly filterForm = new FormGroup({
    startDate: new FormControl<string>(this.getRelativeDate(0), { nonNullable: true, validators: [Validators.required] }),
    endDate: new FormControl<string>(this.getRelativeDate(0), { nonNullable: true, validators: [Validators.required] }),
    warehouseNo: new FormControl<number | null>(null),
    cashRegisterNo: new FormControl<string>('', { nonNullable: true }),
    promotionId: new FormControl<number | null>(null),
    receiptNumber: new FormControl('', { nonNullable: true }),
    cashierCode: new FormControl<string>('', { nonNullable: true }),
    take: new FormControl<number>(500, { nonNullable: true, validators: [Validators.min(1), Validators.max(2000)] }),
    onlyProblematic: new FormControl<boolean>(false, { nonNullable: true })
  });

  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly kasaIslemleriService = inject(KasaIslemleriService);

  protected readonly activeTab = signal<YeniKasaAnalizTab>('saglik-ozeti');
  protected readonly rowsByTab = signal<RowsByTab>({ ...EMPTY_ROWS_BY_TAB });
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly dashboard = signal<YeniKasaDashboardOzetDto | null>(null);
  protected readonly hourlyPeak = computed(() =>
    Math.max(1, ...(this.dashboard()?.hourlyTotals ?? []).map(h => h.receiptCount))
  );
  protected readonly lastLoadedAt = signal<string | null>(null);
  protected readonly selectedReceiptDetail = signal<YeniKasaFisDetayDto | null>(null);
  protected readonly receiptDetailLoading = signal(false);
  protected readonly receiptDetailError = signal<string | null>(null);
  protected readonly receiptDialogOpen = signal(false);
  protected readonly receiptDetailExporting = signal(false);
  protected readonly excelExportErrorMessage = signal<string | null>(null);

  // Yeni Komuta Merkezi UI durumları
  protected readonly overviewOpen = signal(true);
  protected readonly advancedFiltersOpen = signal(false);
  protected readonly autoRefreshEnabled = signal(false);
  protected readonly hoveredDonutKey = signal<string | null>(null);
  protected readonly quickDrillFilter = signal<QuickDrillFilter | null>(null);
  protected readonly inspectedRow = signal<YeniKasaAnalizRow | null>(null);
  protected readonly branchCatalog = signal<KasaCiroBranchDto[]>([]);
  protected readonly healthRankMode = signal<'issues' | 'warehouses'>('issues');

  protected readonly labelOf = labelOf;
  protected readonly getRiskLabel = getRiskLabel;
  protected readonly applied = signal<YeniKasaAnalizHttpRequest | null>(null);
  private rowsSubscription?: Subscription;
  private receiptSubscription?: Subscription;
  private autoRefreshTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly activeRows = computed(() => this.rowsByTab()[this.activeTab()]);
  protected readonly canReport = computed(
    () =>
      (this.authService.currentUser()?.permissions ?? []).includes(
        'kasa-islemleri.yeni-kasa-analizleri.promosyon-analizi'
      ) ||
      !!this.authService
        .getTaskPermissionCodes?.('yeni-kasa-analizleri')
        ?.includes('kasa-islemleri.yeni-kasa-analizleri.promosyon-analizi')
  );
  protected readonly visibleTabs = computed(() =>
    this.tabs.filter((tab) => tab.id !== 'promosyon-analizi' || this.canReport())
  );
  protected readonly activeColumns = computed<readonly ApiListTableColumn<YeniKasaAnalizRow>[]>(() => {
    switch (this.activeTab()) {
      case 'promosyon-analizi':
        return PROMOTION_COLUMNS;
      case 'saglik-ozeti':
        return SAGLIK_OZETI_COLUMNS;
      case 'kasa-ozeti':
        return KASA_OZETI_COLUMNS;
      case 'fis-mutabakat':
        return FIS_MUTABAKAT_COLUMNS;
      case 'anomaliler':
        return ANOMALI_COLUMNS;
      case 'odeme-tipleri':
        return ODEME_TIPI_COLUMNS;
      case 'ciro-ozeti':
      default:
        return CIRO_OZETI_COLUMNS;
    }
  });
  protected readonly activeTabDefinition = computed(
    () => this.tabs.find((tab) => tab.id === this.activeTab()) ?? this.tabs[0]
  );

  protected readonly activeDatePreset = computed<DatePresetKey>(() => {
    const applied = this.applied();
    const start = applied?.startDate ?? this.filterForm.controls.startDate.value;
    const end = applied?.endDate ?? this.filterForm.controls.endDate.value;
    return detectDatePreset(start, end);
  });

  protected readonly activeAdvancedCount = computed(() => {
    const a = this.applied();
    if (!a) return 0;
    let count = 0;
    if (a.cashRegisterNo) count++;
    if (a.cashierCode) count++;
    if (a.receiptNumber) count++;
    if (a.promotionId) count++;
    return count;
  });

  protected readonly branchSelectOptions = computed<BranchOption[]>(() => {
    const map = new Map<number, string>();
    for (const b of this.branchCatalog()) {
      map.set(b.branchNo, `${b.branchNo} - ${b.branchName}`);
    }
    for (const row of this.activeRows()) {
      const no = this.readRowNumber(row, 'warehouseNo');
      const name = this.readRowText(row, 'warehouseName').trim();
      if (no && !map.has(no)) {
        map.set(no, name ? `${no} - ${name}` : `Şube ${no}`);
      }
    }
    return [...map.entries()]
      .map(([branchNo, label]) => ({ branchNo, label }))
      .sort((a, b) => a.branchNo - b.branchNo);
  });

  protected readonly sortField = signal<'difference' | 'sale' | 'payment' | 'problems' | 'date' | 'warehouse'>('difference');
  protected readonly sortDirection = signal<'asc' | 'desc'>('desc');
  protected readonly filterOnlyDifference = signal<boolean>(false);

  protected readonly sortedActiveRows = computed<YeniKasaAnalizRow[]>(() => {
    let list = [...this.activeRows()];
    const drill = this.quickDrillFilter();

    if (drill) {
      list = list.filter((row) => {
        switch (drill.type) {
          case 'issue':
            return ((row as Partial<YeniKasaSaglikOzetItemDto>).topIssues ?? []).includes(drill.value);
          case 'warehouse':
            return String(this.readRowNumber(row, 'warehouseNo') ?? '') === drill.value;
          case 'anomalyType':
            return this.readRowText(row, 'type') === drill.value;
          case 'category':
            return this.readRowText(row, 'category') === drill.value;
          case 'promotion':
            return String(this.readRowNumber(row, 'promotionId') ?? '') === drill.value;
          default:
            return true;
        }
      });
    }

    if (this.filterOnlyDifference()) {
      list = list.filter((row) => {
        const diff = Math.abs(
          this.toSafeNumber(this.readFirstRowNumber(row, ['difference', 'differenceTotal', 'salePaymentDifference']))
        );
        return diff >= 0.01 || Math.abs(this.readRowNumber(row, 'saleLineDifference') ?? 0) >= 0.01;
      });
    }

    const field = this.sortField();
    const mult = this.sortDirection() === 'asc' ? 1 : -1;

    return list.sort((a, b) => {
      switch (field) {
        case 'difference': {
          const diffA = Math.abs(
            this.toSafeNumber(this.readFirstRowNumber(a, ['difference', 'differenceTotal', 'salePaymentDifference']))
          );
          const diffB = Math.abs(
            this.toSafeNumber(this.readFirstRowNumber(b, ['difference', 'differenceTotal', 'salePaymentDifference']))
          );
          return (diffA - diffB) * mult;
        }
        case 'sale':
          return (this.toSafeNumber(this.readRowNumber(a, 'saleTotal')) - this.toSafeNumber(this.readRowNumber(b, 'saleTotal'))) * mult;
        case 'payment':
          return (this.toSafeNumber(this.readRowNumber(a, 'paymentTotal')) - this.toSafeNumber(this.readRowNumber(b, 'paymentTotal'))) * mult;
        case 'problems': {
          const valA = this.toSafeNumber(this.readRowNumber(a, 'problemReceiptCount') ?? (this.isProblemRow(a) ? 1 : 0));
          const valB = this.toSafeNumber(this.readRowNumber(b, 'problemReceiptCount') ?? (this.isProblemRow(b) ? 1 : 0));
          return (valA - valB) * mult;
        }
        case 'date': {
          const valA = this.readRowText(a, 'businessDate') || this.readRowText(a, 'lastSaleAt');
          const valB = this.readRowText(b, 'businessDate') || this.readRowText(b, 'lastSaleAt');
          return valA.localeCompare(valB) * mult;
        }
        case 'warehouse':
          return (this.toSafeNumber(this.readRowNumber(a, 'warehouseNo')) - this.toSafeNumber(this.readRowNumber(b, 'warehouseNo'))) * mult;
        default:
          return 0;
      }
    });
  });

  protected sumColumn(...keys: string[]): number {
    return (
      this.sortedActiveRows().reduce(
        (sum, row) => sum + Math.round(this.toSafeNumber(this.readFirstRowNumber(row, keys)) * 100),
        0
      ) / 100
    );
  }

  protected readonly totalSale = computed(() => this.sumColumn('saleTotal'));
  protected readonly totalPayment = computed(() => this.sumColumn('collectionAmount', 'paymentTotal'));
  protected readonly excludedAmount = computed(() =>
    Math.round((this.sumColumn('amount') - this.totalPayment()) * 100) / 100
  );
  protected readonly netAfterLinkedRefunds = computed(() =>
    Math.round((this.totalSale() - this.sumColumn('refundTotal')) * 100) / 100
  );
  protected readonly totalDifference = computed(() =>
    this.sumColumn('difference', 'differenceTotal', 'salePaymentDifference')
  );
  protected readonly paymentLines = computed(() => this.sumColumn('paymentLineCount'));
  protected readonly totalReceiptCount = computed(() => this.sumColumn('receiptCount'));
  protected readonly collectionRatio = computed(() => {
    const sale = this.totalSale();
    return sale > 0 ? (this.totalPayment() / sale) * 100 : 0;
  });
  protected readonly problemCount = computed(
    () => this.sortedActiveRows().filter((row) => this.isProblemRow(row)).length
  );
  protected readonly severityCounts = computed(() =>
    ['High', 'Medium', 'Low'].map((key) => ({
      key,
      name: labelOf(key),
      count: this.sortedActiveRows().filter((row) => this.readRowText(row, 'severity') === key).length
    }))
  );
  protected readonly risk = computed(() => healthCounts(
    this.sortedActiveRows() as YeniKasaSaglikOzetItemDto[],
    this.quickDrillFilter() || this.filterOnlyDifference() ? null : this.dashboard()
  ));
  protected readonly problemReceiptCount = computed(() =>
    this.sortedActiveRows().reduce(
      (total, row) => total + this.toSafeNumber(this.readRowNumber(row, 'problemReceiptCount')),
      0
    )
  );
  protected readonly showReceiptAction = computed(
    () => this.activeTab() === 'fis-mutabakat' || this.activeTab() === 'anomaliler'
  );
  protected readonly showRegisterInspectAction = computed(
    () =>
      this.activeTab() === 'saglik-ozeti' ||
      this.activeTab() === 'kasa-ozeti' ||
      this.activeTab() === 'ciro-ozeti'
  );

  // Görsel Analitik: Donut & Sıralama Barları (aktif sekmeye özel)
  protected readonly chartTitle = computed(() => {
    switch (this.activeTab()) {
      case 'saglik-ozeti':
        return { kicker: 'POS Sağlık Haritası', left: 'Kasa Risk Dağılımı', right: this.healthRankMode() === 'issues' ? 'En Sık Görülen Sorunlar' : 'Riskli Şube Sıralaması' };
      case 'kasa-ozeti':
        return { kicker: 'Kasa Ödeme Kırılımı', left: 'Ödeme Kanalı Dağılımı', right: 'Şube Bazlı Satış Sıralaması' };
      case 'ciro-ozeti':
        return { kicker: 'Kasiyer & Şube Performansı', left: 'Uyumluluk Dağılımı', right: 'Şube Bazlı Satış Sıralaması' };
      case 'fis-mutabakat':
        return { kicker: 'Fiş Mutabakat Röntgeni', left: 'Fiş Durum Dağılımı', right: 'Şube Bazlı Fiş Yoğunluğu' };
      case 'anomaliler':
        return { kicker: 'Anomali Analizi', left: 'Öncelik Seviyeleri', right: 'Anomali Tipleri Dağılımı' };
      case 'promosyon-analizi':
        return { kicker: 'Kampanya Performansı', left: 'Net Satış vs İndirim', right: 'En Yüksek Cirolu Kampanyalar' };
      case 'odeme-tipleri':
        return { kicker: 'Ödeme Yöntemi Kırılımı', left: 'Kategori Dağılımı', right: 'Tahsilata Göre Ödeme Yöntemleri' };
    }
  });

  protected readonly donutSegments = computed<DonutSegment[]>(() => {
    const rows = this.sortedActiveRows();
    if (!rows.length) return [];

    switch (this.activeTab()) {
      case 'saglik-ozeti':
        return buildHealthDonut(this.risk());
      case 'kasa-ozeti':
        return buildRegisterPaymentDonut(rows as YeniKasaKasaOzetItemDto[]);
      case 'odeme-tipleri':
        return buildPaymentMethodDonut(rows as YeniKasaPaymentMethodItemDto[], labelOf);
      case 'anomaliler':
        return buildAnomalyDonut(rows as YeniKasaAnomalyItemDto[]);
      case 'promosyon-analizi':
        return buildPromotionDonut(rows as PromotionSales[]);
      case 'fis-mutabakat':
      case 'ciro-ozeti':
      default: {
        const problem = rows.filter((r) => this.isProblemRow(r)).length;
        const ok = rows.length - problem;
        return buildDonutSegments([
          { key: 'OK', label: 'Uyumlu Kayıt', shortLabel: 'Uyumlu', value: ok, color: '#059669' },
          { key: 'Problem', label: 'Kontrol Gerekli', shortLabel: 'Kontrol', value: problem, color: '#dc2626' }
        ]);
      }
    }
  });

  protected readonly hoveredDonutSegment = computed<DonutSegment | null>(() => {
    const key = this.hoveredDonutKey();
    if (!key) return null;
    return this.donutSegments().find((s) => s.key === key) ?? null;
  });

  protected readonly rankedBars = computed<RankedBarItem[]>(() => {
    const rows = this.activeRows();
    if (!rows.length) return [];
    const fmt = (n: number) => formatNumber(n, 2);

    switch (this.activeTab()) {
      case 'saglik-ozeti': {
        const healthRows = rows as YeniKasaSaglikOzetItemDto[];
        return this.healthRankMode() === 'issues'
          ? buildHealthIssueBars(this.dashboard()?.topIssues ?? [], labelOf)
          : buildWarehouseRankingBars(healthRows, 'risk', fmt);
      }
      case 'kasa-ozeti':
        return buildWarehouseRankingBars(rows as YeniKasaKasaOzetItemDto[], 'sales', fmt);
      case 'ciro-ozeti':
        return buildWarehouseRankingBars(rows as YeniKasaCiroOzetItemDto[], 'sales', fmt);
      case 'fis-mutabakat':
        return buildWarehouseRankingBars(
          (rows as YeniKasaFisMutabakatItemDto[]).map((r) => ({
            warehouseNo: r.warehouseNo,
            warehouseName: r.warehouseName,
            saleTotal: r.saleTotal,
            difference: r.salePaymentDifference,
            problemReceiptCount: this.isProblemRow(r) ? 1 : 0
          })),
          'risk',
          fmt
        );
      case 'anomaliler':
        return buildAnomalyTypeBars(rows as YeniKasaAnomalyItemDto[], labelOf);
      case 'promosyon-analizi':
        return buildPromotionBars(rows as PromotionSales[], fmt);
      case 'odeme-tipleri':
        return buildPaymentMethodBars(rows as YeniKasaPaymentMethodItemDto[], labelOf, fmt);
    }
  });

  protected readonly canUseWarehouseScope = computed(() =>
    currentUserCanUseAllWarehouses(this.authService.currentUser(), ALL_WAREHOUSES_PERMISSION)
  );
  protected readonly scopeLabel = computed(() => {
    if (!this.canUseWarehouseScope()) {
      return formatCurrentWarehouseLabel(this.authService.currentUser());
    }
    const warehouseNo = this.applied()?.warehouseNo;
    if (warehouseNo) {
      const found = this.branchSelectOptions().find((b) => b.branchNo === warehouseNo);
      return found ? found.label : `Depo ${warehouseNo}`;
    }
    return 'Tüm Şubeler';
  });

  constructor() {
    this.loadBranchCatalog();
    this.loadRows();
  }

  ngOnDestroy(): void {
    this.rowsSubscription?.unsubscribe();
    this.receiptSubscription?.unsubscribe();
    this.clearAutoRefreshTimer();
  }

  protected handleEscapeKey(): void {
    if (this.receiptDialogOpen()) {
      this.closeReceiptDetail();
      return;
    }
    if (this.inspectedRow()) {
      this.closeInspector();
    }
  }

  protected selectDatePreset(preset: Exclude<DatePresetKey, 'custom'>): void {
    const range = computeDatePresetRange(preset);
    this.filterForm.patchValue({ startDate: range.startDate, endDate: range.endDate });
    this.loadRows();
  }

  protected onWarehouseDropdownChange(rawValue: string): void {
    const parsed = rawValue.trim() ? Number(rawValue) : null;
    this.filterForm.controls.warehouseNo.setValue(parsed && Number.isFinite(parsed) ? parsed : null);
    this.loadRows();
  }

  protected toggleAutoRefresh(): void {
    const next = !this.autoRefreshEnabled();
    this.autoRefreshEnabled.set(next);
    this.clearAutoRefreshTimer();
    if (next) {
      this.autoRefreshTimer = setInterval(() => {
        if (!this.isLoading() && !this.inspectedRow() && !this.receiptDialogOpen()) this.loadRows();
      }, 60000);
    }
  }

  private clearAutoRefreshTimer(): void {
    if (this.autoRefreshTimer !== null) {
      clearInterval(this.autoRefreshTimer);
      this.autoRefreshTimer = null;
    }
  }

  protected toggleOverview(): void {
    this.overviewOpen.update((v) => !v);
  }

  protected toggleAdvancedFilters(): void {
    this.advancedFiltersOpen.update((v) => !v);
  }

  protected setHealthRankMode(mode: 'issues' | 'warehouses'): void {
    this.healthRankMode.set(mode);
  }

  protected setHoveredDonut(key: string | null): void {
    this.hoveredDonutKey.set(key);
  }

  protected toggleQuickDrill(item: RankedBarItem): void {
    if (item.filterType === 'none') return;
    const current = this.quickDrillFilter();
    if (current && current.type === item.filterType && current.value === item.filterValue) {
      this.quickDrillFilter.set(null);
      return;
    }
    this.quickDrillFilter.set({
      type: item.filterType,
      value: item.filterValue,
      label: item.label
    });
  }

  protected clearQuickDrill(): void {
    this.quickDrillFilter.set(null);
  }

  protected toggleSort(field: 'difference' | 'sale' | 'payment' | 'problems' | 'date' | 'warehouse'): void {
    if (this.sortField() === field) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortField.set(field);
      this.sortDirection.set('desc');
    }
  }

  protected toggleOnlyDifference(): void {
    this.filterOnlyDifference.set(!this.filterOnlyDifference());
  }

  protected selectTab(tab: YeniKasaAnalizTab): void {
    if (tab === 'promosyon-analizi' && !this.canReport()) return;
    if (this.activeTab() === tab) return;

    this.activeTab.set(tab);
    this.filterOnlyDifference.set(false);
    this.quickDrillFilter.set(null);
    this.hoveredDonutKey.set(null);
    this.inspectedRow.set(null);
    this.loadRows(true);
  }

  protected loadRows(tabChange = false): void {
    this.rowsSubscription?.unsubscribe();
    this.lastLoadedAt.set(null);
    this.rowsByTab.set({ ...EMPTY_ROWS_BY_TAB });
    const request = this.buildRequest();

    const activeTab = this.activeTab();
    const previous = this.applied();
    const scope = ['startDate', 'endDate', 'warehouseNo', 'cashRegisterNo', 'cashierCode', 'receiptNumber', 'promotionId'] as const;
    const scopeChanged = !request || !previous || scope.some(key => previous[key] !== request[key]);
    if (!tabChange || scopeChanged || activeTab === 'saglik-ozeti') this.dashboard.set(null);
    if (scopeChanged) this.quickDrillFilter.set(null);
    if (!request) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.applied.set(request);

    this.rowsSubscription = this.fetchRows(activeTab, request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false))
      )
      .subscribe({
        next: (rows: YeniKasaAnalizRow[]) => {
          this.rowsByTab.update((currentRows) => ({
            ...currentRows,
            [activeTab]: rows ?? []
          }));
          this.lastLoadedAt.set(formatDateTime(new Date().toISOString()));
        },
        error: (error: unknown) => {
          this.rowsByTab.update((currentRows) => ({
            ...currentRows,
            [activeTab]: []
          }));
          this.errorMessage.set(this.getErrorMessage(error, 'Yeni kasa analiz kayıtları getirilemedi.'));
        }
      });
  }

  protected handleTableRowAction(row: YeniKasaAnalizRow): void {
    if (this.showRegisterInspectAction()) {
      this.inspectedRow.set(row);
      return;
    }
    this.openReceiptDetail(row);
  }

  protected closeInspector(): void {
    this.inspectedRow.set(null);
  }

  protected drillFromInspector(target: 'fis-mutabakat' | 'anomaliler', onlyProblematic: boolean): void {
    const row = this.inspectedRow();
    if (!row) return;
    const warehouseNo = this.readRowNumber(row, 'warehouseNo');
    const cashRegisterNo = this.readRowText(row, 'cashRegisterNo');
    const cashierCode = this.readRowText(row, 'cashierCode');

    this.filterForm.patchValue({
      warehouseNo: this.canUseWarehouseScope() ? warehouseNo : this.filterForm.controls.warehouseNo.value,
      cashRegisterNo: cashRegisterNo || '',
      cashierCode: cashierCode || '',
      onlyProblematic
    });
    this.inspectedRow.set(null);
    if (this.activeTab() === target) {
      this.loadRows();
    } else {
      this.selectTab(target);
    }
  }

  protected openReceiptDetail(row: YeniKasaAnalizRow): void {
    if ('averageBasket' in row) {
      const applied = this.applied();
      if (applied) {
        this.filterForm.patchValue({
          startDate: applied.startDate,
          endDate: applied.endDate,
          cashRegisterNo: applied.cashRegisterNo ?? '',
          cashierCode: applied.cashierCode ?? '',
          receiptNumber: applied.receiptNumber ?? '',
          warehouseNo: row.warehouseNo,
          promotionId: row.promotionId,
          onlyProblematic: false
        });
      }
      this.selectTab('fis-mutabakat');
      return;
    }

    const request = this.buildReceiptDetailRequest(row);
    this.receiptSubscription?.unsubscribe();
    this.receiptDialogOpen.set(true);
    this.selectedReceiptDetail.set(null);

    if (!request) {
      this.receiptDetailError.set('Fiş için UUID veya tarih, depo, kasa ve fiş numarası bulunamadı.');
      return;
    }

    this.receiptDetailLoading.set(true);
    this.receiptDetailError.set(null);

    this.receiptSubscription = this.kasaIslemleriService
      .getYeniKasaFisDetay(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.receiptDetailLoading.set(false))
      )
      .subscribe({
        next: (detail: YeniKasaFisDetayDto) => {
          this.selectedReceiptDetail.set(detail);
        },
        error: (error: unknown) => {
          this.selectedReceiptDetail.set(null);
          this.receiptDetailError.set(this.getErrorMessage(error, 'Fiş detayı getirilemedi.'));
        }
      });
  }

  protected closeReceiptDetail(): void {
    this.receiptSubscription?.unsubscribe();
    this.receiptDialogOpen.set(false);
    this.selectedReceiptDetail.set(null);
    this.receiptDetailError.set(null);
  }

  protected clearFilters(): void {
    this.filterOnlyDifference.set(false);
    this.quickDrillFilter.set(null);
    this.filterForm.reset({
      startDate: this.getRelativeDate(0),
      endDate: this.getRelativeDate(0),
      warehouseNo: null,
      cashRegisterNo: '',
      cashierCode: '',
      take: 500,
      promotionId: null,
      receiptNumber: '',
      onlyProblematic: false
    });
    this.rowsByTab.set({ ...EMPTY_ROWS_BY_TAB });
    this.loadRows();
  }

  protected getTabCount(tab: YeniKasaAnalizTab): number {
    const summary = this.dashboard();
    if (summary) {
      switch (tab) {
        case 'saglik-ozeti': return summary.registerCount;
        case 'ciro-ozeti': return summary.cashierSummaryCount;
        case 'kasa-ozeti': return summary.registerHealth.length;
        case 'fis-mutabakat': return this.applied()?.onlyProblematic ? summary.problemReceiptCount : summary.receiptCount;
        case 'anomaliler': return summary.anomalyCount;
        case 'odeme-tipleri': return summary.paymentMethodCount;
      }
    }
    return this.rowsByTab()[tab].length;
  }

  protected getRowActionLabel(): string {
    if (this.activeTab() === 'promosyon-analizi') return 'Fişleri gör';
    if (this.showRegisterInspectAction()) return 'İncele';
    return 'Fiş Detayı';
  }

  protected getSearchPlaceholder(): string {
    switch (this.activeTab()) {
      case 'promosyon-analizi':
        return 'Kampanya adı, numarası, tipi veya şube ara';
      case 'odeme-tipleri':
        return 'Ödeme kodu, ad veya kategori ara';
      case 'saglik-ozeti':
        return 'Risk, şube, kasa veya sorun ara';
      case 'anomaliler':
        return 'Seviye, tip, fiş, şube veya açıklama ara';
      case 'fis-mutabakat':
        return 'Fiş no, uuid, sorun, kasa veya kasiyer ara';
      default:
        return 'Tarih, şube, kasa, kasiyer veya tutar ara';
    }
  }

  protected getExportFileName(): string {
    const formValue = this.applied() ?? this.filterForm.getRawValue();
    return [
      'Yeni Kasa',
      this.activeTabDefinition().label,
      `${formValue.startDate} - ${formValue.endDate}`,
      this.scopeLabel()
    ].join(' ');
  }

  protected formatPercent(value: number): string {
    return `%${value.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
  }

  protected readInspectorText(key: string): string {
    const row = this.inspectedRow();
    return row ? this.readRowText(row, key) : '';
  }

  protected readInspectorNumber(key: string): number {
    const row = this.inspectedRow();
    return row ? this.toSafeNumber(this.readRowNumber(row, key)) : 0;
  }

  protected readInspectorIssues(): string[] {
    const row = this.inspectedRow();
    if (!row) return [];
    const issues = (row as Partial<YeniKasaSaglikOzetItemDto>).topIssues;
    return Array.isArray(issues) ? [...issues] : [];
  }

  protected isInspectorKasaSummary(): boolean {
    const row = this.inspectedRow();
    return !!row && 'cashTotal' in row;
  }

  protected exportReceiptDetail(detail: YeniKasaFisDetayDto): Promise<void> {
    const receiptLabel = detail.receiptNumber || detail.uuid || 'Fiş';
    return this.exportDetailWorkbook(`Yeni Kasa Fiş Detay ${receiptLabel}`, [
      { sheetName: 'Ozet', rows: [detail], columns: this.getReceiptSummaryExportColumns() },
      { sheetName: 'Satış Satırları', rows: detail.saleRows ?? [], columns: this.getSaleRowExportColumns() },
      { sheetName: 'Ürün Satırları', rows: detail.productLines ?? [], columns: this.getProductLineExportColumns() },
      { sheetName: 'Ödeme Satırları', rows: detail.payments ?? [], columns: this.getPaymentExportColumns() },
      {
        sheetName: 'İadeler',
        rows: detail.refunds ?? [],
        columns: [
          { label: 'Fiş no', value: 'receiptNumber' },
          { label: 'UUID', value: 'uuid' },
          { label: 'İade tarihi', value: 'receivedAt', type: 'datetime' },
          { label: 'İade tutarı', value: 'amount', type: 'currency' }
        ] as ExcelExportColumn<NonNullable<YeniKasaFisDetayDto['refunds']>[number]>[]
      }
    ]);
  }

  private loadBranchCatalog(): void {
    if (
      !this.canUseWarehouseScope() ||
      typeof this.kasaIslemleriService.getKasaCiroAktarimiSubeleri !== 'function'
    ) {
      return;
    }
    this.kasaIslemleriService
      .getKasaCiroAktarimiSubeleri()
      .pipe(
        catchError(() => of([] as KasaCiroBranchDto[])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((branches: KasaCiroBranchDto[]) => {
        if (branches.length > 0) {
          this.branchCatalog.set(branches);
        }
      });
  }

  private buildRequest(): YeniKasaAnalizHttpRequest | null {
    const formValue = this.filterForm.getRawValue();
    if (formValue.startDate > formValue.endDate) {
      this.errorMessage.set('Başlangıç tarihi bitiş tarihinden sonra olamaz.');
      return null;
    }
    if (
      !formValue.startDate ||
      !formValue.endDate ||
      (this.showReceiptAction() && this.filterForm.controls.take.invalid)
    ) {
      this.filterForm.markAllAsTouched();
      this.errorMessage.set('Tarihleri seçin ve 1 ile 2000 arasında bir limit girin.');
      return null;
    }

    return {
      startDate: formValue.startDate.trim(),
      endDate: formValue.endDate.trim(),
      warehouseNo: this.canUseWarehouseScope() ? this.toOptionalNumber(formValue.warehouseNo) : undefined,
      cashRegisterNo: formValue.cashRegisterNo.trim() || null,
      cashierCode: formValue.cashierCode.trim() || null,
      promotionId: formValue.promotionId,
      receiptNumber: formValue.receiptNumber.trim() || null,
      take: this.showReceiptAction() ? this.toOptionalNumber(formValue.take) ?? 500 : undefined,
      onlyProblematic: this.activeTab() === 'fis-mutabakat' && formValue.onlyProblematic
    };
  }

  private fetchRows(tab: YeniKasaAnalizTab, request: YeniKasaAnalizHttpRequest): Observable<YeniKasaAnalizRow[]> {
    switch (tab) {
      case 'promosyon-analizi':
        return this.kasaIslemleriService.getYeniKasaPromosyonAnalizi(request);
      case 'saglik-ozeti':
        return this.kasaIslemleriService.getYeniKasaDashboardOzeti(request).pipe(
          map((summary: YeniKasaDashboardOzetDto) => {
            this.dashboard.set(summary);
            return summary.registerHealth ?? [];
          })
        );
      case 'kasa-ozeti':
        return this.kasaIslemleriService.getYeniKasaKasaOzeti(request);
      case 'fis-mutabakat':
        return this.kasaIslemleriService.getYeniKasaFisMutabakat(request);
      case 'anomaliler':
        return this.kasaIslemleriService.getYeniKasaAnomaliler(request);
      case 'odeme-tipleri':
        return this.kasaIslemleriService.getYeniKasaOdemeTipleri(request);
      case 'ciro-ozeti':
      default:
        return this.kasaIslemleriService.getYeniKasaCiroOzeti(request);
    }
  }

  private isProblemRow(row: YeniKasaAnalizRow): boolean {
    const status = this.readRowText(row, 'status').toLocaleLowerCase('tr-TR');
    const severity = this.readRowText(row, 'severity').toLocaleLowerCase('tr-TR');
    const riskLevel = this.readRowText(row, 'riskLevel');
    const issues = (row as Partial<YeniKasaFisMutabakatItemDto>).issues ?? [];
    const difference = this.toSafeNumber(this.readRowNumber(row, 'difference'));
    const salePaymentDifference = this.toSafeNumber(this.readRowNumber(row, 'salePaymentDifference'));
    const saleLineDifference = this.toSafeNumber(this.readRowNumber(row, 'saleLineDifference'));
    const problemReceiptCount = this.toSafeNumber(this.readRowNumber(row, 'problemReceiptCount'));

    return (
      ('isKnown' in row && !row.isKnown) ||
      status.includes('problem') ||
      !!severity ||
      riskLevel === 'Warning' ||
      riskLevel === 'Critical' ||
      issues.length > 0 ||
      problemReceiptCount > 0 ||
      Math.abs(difference) > 0.004 ||
      Math.abs(salePaymentDifference) > 0.004 ||
      Math.abs(saleLineDifference) > 0.004
    );
  }

  private buildReceiptDetailRequest(row: YeniKasaAnalizRow) {
    const uuid = this.readRowText(row, 'uuid').trim();
    if (uuid) return { uuid };

    const businessDate = this.readRowText(row, 'businessDate').trim();
    const warehouseNo = this.readRowNumber(row, 'warehouseNo');
    const cashRegisterNo = this.readRowText(row, 'cashRegisterNo').trim();
    const receiptNumber = this.readRowText(row, 'receiptNumber').trim();
    if (!businessDate || !warehouseNo || !cashRegisterNo || !receiptNumber) return null;

    return {
      businessDate: formatDateOnly(businessDate),
      warehouseNo,
      cashRegisterNo,
      receiptNumber
    };
  }

  private readRowText(row: YeniKasaAnalizRow, key: string): string {
    const value = (row as unknown as Record<string, unknown>)[key];
    return typeof value === 'string' ? value : '';
  }

  private readRowNumber(row: YeniKasaAnalizRow, key: string): number | null {
    const value = (row as unknown as Record<string, unknown>)[key];
    return typeof value === 'number' ? value : null;
  }

  private readFirstRowNumber(row: YeniKasaAnalizRow, keys: readonly string[]): number | null {
    for (const key of keys) {
      const value = this.readRowNumber(row, key);
      if (typeof value === 'number') return value;
    }
    return null;
  }

  private toSafeNumber(value: number | null | undefined): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  }

  private toOptionalNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const numericValue = Number(value);
    return Number.isFinite(numericValue) && numericValue > 0 ? numericValue : null;
  }

  private getRelativeDate(dayOffset: number): string {
    const date = new Date();
    date.setDate(date.getDate() + dayOffset);
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    if (typeof error !== 'object' || error === null) return fallback;
    const httpError = error as { error?: unknown; message?: unknown };
    if (typeof httpError.error === 'string' && httpError.error.trim()) return httpError.error;
    if (typeof httpError.error === 'object' && httpError.error !== null) {
      const body = httpError.error as Record<string, unknown>;
      const bodyMessage = body['message'] ?? body['title'] ?? body['detail'];
      if (typeof bodyMessage === 'string' && bodyMessage.trim()) return bodyMessage;
    }
    if (typeof httpError.message === 'string' && httpError.message.trim()) return httpError.message;
    return fallback;
  }

  private async exportDetailWorkbook(
    fileName: string,
    sheets: readonly ExcelExportSheet<object>[]
  ): Promise<void> {
    if (this.receiptDetailExporting()) return;
    this.receiptDetailExporting.set(true);
    this.excelExportErrorMessage.set(null);
    try {
      await exportRowsToExcel({
        fileName,
        sheets: sheets.filter((sheet) => sheet.rows.length > 0)
      });
    } catch {
      this.excelExportErrorMessage.set('Excel dosyası oluşturulamadı.');
    } finally {
      this.receiptDetailExporting.set(false);
    }
  }

  private getReceiptSummaryExportColumns(): readonly ExcelExportColumn<YeniKasaFisDetayDto>[] {
    return [
      { label: 'Fiş No', value: 'receiptNumber' },
      { label: 'Uuid', value: 'uuid' },
      { label: 'Kampanya', value: 'promotionId' },
      { label: 'İndirim', value: 'promotionDiscount', type: 'currency' },
      { label: 'Depo No', value: 'warehouseNo', type: 'number' },
      { label: 'Depo', value: 'warehouseName' },
      { label: 'Kasa', value: 'cashRegisterNo' },
      { label: 'Kasiyer Kodu', value: 'cashierCode' },
      { label: 'Kasiyer', value: 'cashierName' },
      { label: 'Durum', value: 'status' },
      { label: 'Satış', value: 'saleTotal', type: 'currency' },
      { label: 'Ürün Toplamı', value: 'productLineTotal', type: 'currency' },
      { label: 'Ödeme', value: 'paymentTotal', type: 'currency' },
      { label: 'Ödeme Farkı', value: 'salePaymentDifference', type: 'currency' },
      { label: 'Satır Farkı', value: 'saleLineDifference', type: 'currency' },
      { label: 'Sorunlar', value: (row) => row.issues?.map(labelOf).join(', ') || '-' }
    ];
  }

  private getSaleRowExportColumns(): readonly ExcelExportColumn<YeniKasaSaleRow>[] {
    return [
      { label: 'Id', value: 'id', type: 'number' },
      { label: 'Belge no', value: 'documentNo' },
      { label: 'Fatura no', value: 'invoiceNo' },
      { label: 'Cihaz seri no', value: 'deviceSerialNo' },
      { label: 'Alınma', value: 'receivedAt', type: 'datetime' },
      { label: 'Market', value: (row) => row.marketId || row.warehouseCode || '-' },
      { label: 'Tutar', value: 'saleTotal', type: 'currency' },
      { label: 'Shopigo kalan', value: 'remainingAmount', type: 'currency' },
      { label: 'Durum', value: 'status' }
    ];
  }

  private getProductLineExportColumns(): readonly ExcelExportColumn<YeniKasaProductLineRow>[] {
    return [
      { label: 'Id', value: 'id', type: 'number' },
      { label: 'Stok kodu', value: 'inventoryCode' },
      { label: 'Ürün', value: 'inventoryName' },
      { label: 'Barkod', value: 'barcode' },
      { label: 'Birim fiyat', value: 'unitPrice', type: 'currency' },
      { label: 'Miktar', value: 'quantity', type: 'number' },
      { label: 'Toplam', value: 'totalPrice', type: 'currency' }
    ];
  }

  private getPaymentExportColumns(): readonly ExcelExportColumn<YeniKasaPaymentRow>[] {
    return [
      { label: 'Ödeme', value: (row) => row.paymentMethodName || row.paymentMethodCode || '-' },
      { label: 'Yöntem ID', value: 'paymentMethodId' },
      { label: 'Ödeme kodu', value: 'paymentMethodCode' },
      { label: 'Kategori', value: (row) => labelOf(row.category) },
      { label: 'Tutar', value: 'amount', type: 'currency' },
      { label: 'Toplam', value: (row) => (row.isIncludedInTotals ? 'Dahil' : 'Hariç') }
    ];
  }
}
