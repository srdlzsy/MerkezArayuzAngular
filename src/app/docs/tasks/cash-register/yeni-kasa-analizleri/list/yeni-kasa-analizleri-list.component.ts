import { CommonModule } from '@angular/common';
import '@angular/common/locales/global/tr';
import { ChangeDetectionStrategy, Component, DestroyRef, LOCALE_ID, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, Subscription, finalize } from 'rxjs';
import type {
  YeniKasaAnalizHttpRequest,
  YeniKasaAnomalyItemDto,
  YeniKasaCiroOzetItemDto,
  YeniKasaFisDetayDto,
  YeniKasaFisMutabakatItemDto,
  YeniKasaKasaOzetItemDto,
  YeniKasaPaymentMethodItemDto,
  YeniKasaSaglikOzetItemDto
} from '@interfaces';

import { KasaIslemleriService, type PromotionSales } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import { ApiListTableColumn } from '../../../core/api-list-table/api-list-table.types';
import { ExcelExportButtonComponent } from '../../../core/excel-export/excel-export-button.component';
import {
  ExcelExportColumn,
  ExcelExportSheet,
  exportRowsToExcel
} from '../../../core/excel-export/excel-export.utils';
import {
  currentUserCanUseAllWarehouses,
  formatCurrentWarehouseLabel
} from '../../../core/admin-warehouse.helpers';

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

  if (!normalizedValue) {
    return '-';
  }

  return normalizedValue.includes('T')
    ? normalizedValue.split('T')[0] ?? normalizedValue
    : normalizedValue;
}

const dateTimeFormat = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
const moneyFormat = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quantityFormat = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

function formatDateTime(value: string | null | undefined): string {
  const normalizedValue = value?.trim() ?? '';

  if (!normalizedValue) {
    return '-';
  }

  const date = new Date(normalizedValue);

  if (Number.isNaN(date.getTime())) {
    return normalizedValue;
  }

  return dateTimeFormat.format(date);
}

function formatNumber(value: number | null | undefined, digits: 2 | 3 = 2): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '-';
  }

  return (digits === 3 ? quantityFormat : moneyFormat).format(value);
}

function buildWarehouseLabel(row: { warehouseNo?: number; warehouseName?: string }): string {
  const warehouseName = row.warehouseName?.trim() ?? '';
  const warehouseNo = row.warehouseNo;

  if (warehouseName && Number.isFinite(warehouseNo)) {
    return `${warehouseName} (${warehouseNo})`;
  }

  if (warehouseName) {
    return warehouseName;
  }

  return Number.isFinite(warehouseNo) ? String(warehouseNo) : '-';
}

const PROMOTION_COLUMNS: readonly ApiListTableColumn<PromotionSales>[] = [
  { key: 'warehouseNo', label: 'Şube' },
  { key: 'promotionId', label: 'Kampanya no' },
  { key: 'name', label: 'Kampanya' },
  { key: 'code', label: 'Tip' },
  { key: 'receiptCount', label: 'Fiş' },
  { key: 'gross', label: 'İndirim öncesi', resolveValue: row => formatNumber(row.gross) },
  { key: 'discount', label: 'İndirim', resolveValue: row => formatNumber(row.discount) },
  { key: 'net', label: 'İndirim sonrası', resolveValue: row => formatNumber(row.net) },
  { key: 'averageBasket', label: 'Ort. sepet', resolveValue: row => formatNumber(row.averageBasket) }
];

const SAGLIK_OZETI_COLUMNS: readonly ApiListTableColumn<YeniKasaSaglikOzetItemDto>[] = [
  { key: 'riskLevel', label: 'Risk', type: 'status', resolveValue: (row) => getRiskLabel(row.riskLevel) },
  { key: 'businessDate', label: 'Tarih', resolveValue: (row) => formatDateOnly(row.businessDate) },
  { key: 'warehouseName', label: 'Depo', resolveValue: (row) => buildWarehouseLabel(row) },
  { key: 'cashRegisterNo', label: 'Kasa' },
  { key: 'receiptCount', label: 'Fiş' },
  { key: 'problemReceiptCount', label: 'Problemli Fiş' },
  { key: 'criticalProblemCount', label: 'Kritik' },
  { key: 'saleTotal', label: 'Satış', resolveValue: (row) => formatNumber(row.saleTotal) },
  { key: 'paymentTotal', label: 'Ödeme', resolveValue: (row) => formatNumber(row.paymentTotal) },
  { key: 'differenceTotal', label: 'Fark', resolveValue: (row) => formatNumber(row.differenceTotal) },
  { key: 'topIssues', label: 'Öne çıkan sorunlar', resolveValue: (row) => row.topIssues?.map(labelOf).join(', ') || '-' },
  { key: 'lastSaleAt', label: 'Son Satış', resolveValue: (row) => formatDateTime(row.lastSaleAt) }
];

const CIRO_OZETI_COLUMNS: readonly ApiListTableColumn<YeniKasaCiroOzetItemDto>[] = [
  { key: 'businessDate', label: 'Tarih', resolveValue: (row) => formatDateOnly(row.businessDate) },
  { key: 'warehouseName', label: 'Depo', resolveValue: (row) => buildWarehouseLabel(row) },
  { key: 'cashRegisterNo', label: 'Kasa' },
  { key: 'cashierCode', label: 'Kasiyer Kodu' },
  { key: 'cashierName', label: 'Kasiyer' },
  { key: 'receiptCount', label: 'Fiş' },
  { key: 'saleRowCount', label: 'Satış Satırı' },
  { key: 'productLineCount', label: 'Ürün Satırı' },
  { key: 'productQuantity', label: 'Miktar', resolveValue: (row) => formatNumber(row.productQuantity, 3) },
  { key: 'saleTotal', label: 'Satış', resolveValue: (row) => formatNumber(row.saleTotal) },
  { key: 'paymentTotal', label: 'Ödeme', resolveValue: (row) => formatNumber(row.paymentTotal) },
  { key: 'difference', label: 'Fark', resolveValue: (row) => formatNumber(row.difference) },
  { key: 'lastSaleAt', label: 'Son Satış', resolveValue: (row) => formatDateTime(row.lastSaleAt) }
];

const KASA_OZETI_COLUMNS: readonly ApiListTableColumn<YeniKasaKasaOzetItemDto>[] = [
  { key: 'businessDate', label: 'Tarih', resolveValue: (row) => formatDateOnly(row.businessDate) },
  { key: 'warehouseName', label: 'Depo', resolveValue: (row) => buildWarehouseLabel(row) },
  { key: 'cashRegisterNo', label: 'Kasa' },
  { key: 'receiptCount', label: 'Fiş' },
  { key: 'cashierCount', label: 'Kasiyer' },
  { key: 'saleTotal', label: 'Satış', resolveValue: (row) => formatNumber(row.saleTotal) },
  { key: 'paymentTotal', label: 'Ödeme', resolveValue: (row) => formatNumber(row.paymentTotal) },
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
  { key: 'warehouseName', label: 'Depo', resolveValue: (row) => buildWarehouseLabel(row) },
  { key: 'cashRegisterNo', label: 'Kasa' },
  { key: 'cashierCode', label: 'Kasiyer' },
  { key: 'receiptNumber', label: 'Fiş No' },
  { key: 'promotionId', label: 'Kampanya no' },
  { key: 'promotionDiscount', label: 'İndirim', resolveValue: row => formatNumber(row.promotionDiscount) },
  { key: 'paymentSummary', label: 'Ödeme dağılımı' },
  { key: 'paymentMethodCount', label: 'Yöntem sayısı' },
  { key: 'uuid', label: 'UUID' },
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
  { key: 'warehouseName', label: 'Depo', resolveValue: (row) => buildWarehouseLabel(row) },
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
  { key: 'pavoMediator', label: 'Pavo aracı kodu' },
  { key: 'pavoType', label: 'Pavo tipi' },
  { key: 'paymentLineCount', label: 'Satır' },
  { key: 'receiptCount', label: 'Fiş sayısı' },
  { key: 'collectionAmount', label: 'Tahsilat', resolveValue: (row) => formatNumber(row.collectionAmount) },
  { key: 'amount', label: 'Satır tutarı', resolveValue: (row) => formatNumber(row.amount) },
  { key: 'isKnown', label: 'Eşleşme', resolveValue: (row) => (row.isKnown ? 'Biliniyor' : 'Bilinmiyor') }
];

const labels: Record<string, string> = {
  Cash: 'Nakit', CreditCard: 'Banka / kredi kartı', GiftCard: 'Yemek / hediye kartı',
  Online: 'Online / harici', StoreCard: 'Furpa kart', None: 'Tahsilat dışı', Other: 'Diğer',
  Unknown: 'Tanımsız', MissingUuid: 'Fiş UUID eksik', MissingWarehouseMapping: 'Depo eşleşmedi',
  EmptyCashRegisterNo: 'Kasa no eksik', MissingCashier: 'Kasiyer eksik', DuplicateSaleRow: 'Tekrarlı satış',
  DuplicateReceiptNumber: 'Tekrarlı fiş no', MissingSaleItems: 'Ürün satırı yok', MissingPayment: 'Ödeme yok',
  MissingPaymentAmount: 'Eksik tahsilat', OverPaymentAmount: 'Fazla tahsilat',
  SaleLineTotalMismatch: 'Ürün tutarı farklı', UnknownPaymentMethod: 'Ödeme yöntemi eşleşmedi',
  High: 'Yüksek', Medium: 'Orta', Low: 'Düşük', OK: 'Uyumlu', Problem: 'Kontrol edin'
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

@Component({
  selector: 'app-yeni-kasa-analizleri-list',
  providers: [{ provide: LOCALE_ID, useValue: 'tr-TR' }],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ApiListTableComponent, ExcelExportButtonComponent],
  templateUrl: './yeni-kasa-analizleri-list.component.html',
  styleUrl: './yeni-kasa-analizleri-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class YeniKasaAnalizleriListComponent {
  protected readonly page: DocsContentPage = DOCS_PAGES['yeni-kasa-analizleri'];
  protected readonly tabs: readonly TabDefinition[] = [
    {
      id: 'saglik-ozeti',
      label: 'Sağlık',
      summary: 'Şube ve kasa bazında risk, problemli fiş ve öne çıkan sorunlar'
    },
    {
      id: 'ciro-ozeti',
      label: 'Ciro Özeti',
      summary: 'Şube, kasa ve kasiyer bazında satış ve ödeme mutabakatı'
    },
    {
      id: 'kasa-ozeti',
      label: 'Kasa Özeti',
      summary: 'Kasa bazında nakit, kart, yemek kartı, hediye ve bilinmeyen ödeme toplamları'
    },
    {
      id: 'fis-mutabakat',
      label: 'Fiş Mutabakat',
      summary: 'Fiş tutarı, ürün satırları ve ödeme toplamı karşılaştırması'
    },
    {
      id: 'anomaliler',
      label: 'Anomaliler',
      summary: 'Mükerrer kayıtlar, bilinmeyen ödemeler ve tutar farkları'
    },
    {
      id: 'promosyon-analizi', label: 'Promosyon Analizi', summary: 'Kampanya ve şubeye göre satışlar'
    },
    {
      id: 'odeme-tipleri',
      label: 'Ödeme Tipleri',
      summary: 'Shopigo ödeme kodları ve ödeme yöntemi eşleşmeleri'
    }
  ];

  protected readonly filterForm = new FormGroup({
    startDate: new FormControl<string>(this.getRelativeDate(0), {
      nonNullable: true,
      validators: [Validators.required]
    }),
    endDate: new FormControl<string>(this.getRelativeDate(0), {
      nonNullable: true,
      validators: [Validators.required]
    }),
    warehouseNo: new FormControl<number | null>(null),
    cashRegisterNo: new FormControl<string>('', { nonNullable: true }),
    promotionId: new FormControl<number | null>(null),
    receiptNumber: new FormControl('', { nonNullable: true }),
    cashierCode: new FormControl<string>('', { nonNullable: true }),
    take: new FormControl<number>(500, {
      nonNullable: true,
      validators: [Validators.min(1), Validators.max(2000)]
    }),
    onlyProblematic: new FormControl<boolean>(false, { nonNullable: true })
  });

  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly kasaIslemleriService = inject(KasaIslemleriService);

  protected readonly activeTab = signal<YeniKasaAnalizTab>('saglik-ozeti');
  protected readonly rowsByTab = signal<RowsByTab>({ ...EMPTY_ROWS_BY_TAB });
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly lastLoadedAt = signal<string | null>(null);
  protected readonly selectedReceiptDetail = signal<YeniKasaFisDetayDto | null>(null);
  protected readonly receiptDetailLoading = signal(false);
  protected readonly receiptDetailError = signal<string | null>(null);
  protected readonly receiptDialogOpen = signal(false);
  protected readonly receiptDetailExporting = signal(false);
  protected readonly excelExportErrorMessage = signal<string | null>(null);

  protected readonly labelOf = labelOf;
  protected readonly applied = signal<YeniKasaAnalizHttpRequest | null>(null);
  private rowsSubscription?: Subscription;
  private receiptSubscription?: Subscription;

  protected readonly activeRows = computed(() => this.rowsByTab()[this.activeTab()]);
  protected readonly canReport = computed(() =>
    (this.authService.currentUser()?.permissions ?? []).includes('kasa-islemleri.yeni-kasa-analizleri.promosyon-analizi') ||
    !!this.authService.getTaskPermissionCodes?.('yeni-kasa-analizleri')?.includes('kasa-islemleri.yeni-kasa-analizleri.promosyon-analizi'));
  protected readonly visibleTabs = computed(() => this.tabs.filter(tab => tab.id !== 'promosyon-analizi' || this.canReport()));
  protected readonly activeColumns = computed<readonly ApiListTableColumn<YeniKasaAnalizRow>[]>(() => {
    switch (this.activeTab()) {
      case 'promosyon-analizi': return PROMOTION_COLUMNS;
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
  protected sumColumn(...keys: string[]): number {
    return this.sortedActiveRows().reduce((sum, row) =>
      sum + Math.round(this.toSafeNumber(this.readFirstRowNumber(row, keys)) * 100), 0) / 100;
  }

  protected readonly totalSale = computed(() => this.sumColumn('saleTotal'));
  protected readonly totalPayment = computed(() => this.sumColumn('collectionAmount', 'paymentTotal'));
  protected readonly excludedAmount = computed(() => this.sumColumn('amount') - this.totalPayment());
  protected readonly totalDifference = computed(() =>
    this.sumColumn('difference', 'differenceTotal', 'salePaymentDifference')
  );
  protected readonly paymentLines = computed(() => this.sumColumn('paymentLineCount'));
  protected readonly problemCount = computed(() =>
    this.sortedActiveRows().filter((row) => this.isProblemRow(row)).length
  );
  protected readonly severityCounts = computed(() => ['High', 'Medium', 'Low'].map(key => ({
    name: labelOf(key), count: this.sortedActiveRows().filter(row => this.readRowText(row, 'severity') === key).length
  })));
  protected readonly criticalCount = computed(
    () => this.sortedActiveRows().filter((row) => this.readRowText(row, 'riskLevel') === 'Critical').length
  );
  protected readonly warningCount = computed(
    () => this.sortedActiveRows().filter((row) => this.readRowText(row, 'riskLevel') === 'Warning').length
  );
  protected readonly healthyCount = computed(
    () => this.sortedActiveRows().filter((row) => this.readRowText(row, 'riskLevel') === 'Healthy').length
  );
  protected readonly problemReceiptCount = computed(() =>
    this.sortedActiveRows().reduce(
      (total, row) => total + this.toSafeNumber(this.readRowNumber(row, 'problemReceiptCount')),
      0
    )
  );
  protected readonly showReceiptAction = computed(
    () => this.activeTab() === 'fis-mutabakat' || this.activeTab() === 'anomaliler'
  );

  // Sıralama ve hızlı filtre sinyalleri
  protected readonly sortField = signal<'difference' | 'sale' | 'payment' | 'problems' | 'date' | 'warehouse'>('difference');
  protected readonly sortDirection = signal<'asc' | 'desc'>('desc');
  protected readonly filterOnlyDifference = signal<boolean>(false);

  protected readonly sortedActiveRows = computed<YeniKasaAnalizRow[]>(() => {
    let list = [...this.activeRows()];

    if (this.filterOnlyDifference()) {
      list = list.filter((row) => {
        const diff = Math.abs(
          this.toSafeNumber(
            this.readFirstRowNumber(row, ['difference', 'differenceTotal', 'salePaymentDifference'])
          )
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
            this.toSafeNumber(
              this.readFirstRowNumber(a, ['difference', 'differenceTotal', 'salePaymentDifference'])
            )
          );
          const diffB = Math.abs(
            this.toSafeNumber(
              this.readFirstRowNumber(b, ['difference', 'differenceTotal', 'salePaymentDifference'])
            )
          );
          return (diffA - diffB) * mult;
        }
        case 'sale': {
          const valA = this.toSafeNumber(this.readRowNumber(a, 'saleTotal'));
          const valB = this.toSafeNumber(this.readRowNumber(b, 'saleTotal'));
          return (valA - valB) * mult;
        }
        case 'payment': {
          const valA = this.toSafeNumber(this.readRowNumber(a, 'paymentTotal'));
          const valB = this.toSafeNumber(this.readRowNumber(b, 'paymentTotal'));
          return (valA - valB) * mult;
        }
        case 'problems': {
          const valA = this.toSafeNumber(
            this.readRowNumber(a, 'problemReceiptCount') ?? (this.isProblemRow(a) ? 1 : 0)
          );
          const valB = this.toSafeNumber(
            this.readRowNumber(b, 'problemReceiptCount') ?? (this.isProblemRow(b) ? 1 : 0)
          );
          return (valA - valB) * mult;
        }
        case 'date': {
          const valA = this.readRowText(a, 'businessDate') || this.readRowText(a, 'lastSaleAt');
          const valB = this.readRowText(b, 'businessDate') || this.readRowText(b, 'lastSaleAt');
          return valA.localeCompare(valB) * mult;
        }
        case 'warehouse': {
          const valA = this.toSafeNumber(this.readRowNumber(a, 'warehouseNo'));
          const valB = this.toSafeNumber(this.readRowNumber(b, 'warehouseNo'));
          return (valA - valB) * mult;
        }
        default:
          return 0;
      }
    });
  });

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
  protected readonly canUseWarehouseScope = computed(() =>
    currentUserCanUseAllWarehouses(this.authService.currentUser(), ALL_WAREHOUSES_PERMISSION)
  );
  protected readonly scopeLabel = computed(() => {
    if (!this.canUseWarehouseScope()) {
      return formatCurrentWarehouseLabel(this.authService.currentUser());
    }

    const warehouseNo = this.applied()?.warehouseNo;

    if (warehouseNo) {
      return `Depo ${warehouseNo}`;
    }

    return 'Tüm Depolar';
  });

  constructor() {
    this.loadRows();
  }

  protected selectTab(tab: YeniKasaAnalizTab): void {
    if (tab === 'promosyon-analizi' && !this.canReport()) return;
    if (this.activeTab() === tab) {
      return;
    }

    this.activeTab.set(tab);
    this.filterOnlyDifference.set(false);
    this.loadRows();
  }

  protected loadRows(): void {
    this.rowsSubscription?.unsubscribe();
    this.lastLoadedAt.set(null);
    this.rowsByTab.set({ ...EMPTY_ROWS_BY_TAB });
    const request = this.buildRequest();

    if (!request) {
      return;
    }

    const activeTab = this.activeTab();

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
          this.errorMessage.set(
            this.getErrorMessage(error, 'Yeni kasa analiz kayıtları getirilemedi.')
          );
        }
      });
  }

  protected openReceiptDetail(row: YeniKasaAnalizRow): void {
    if ('averageBasket' in row) {
      const applied = this.applied();
      if (applied) this.filterForm.patchValue({
        startDate: applied.startDate, endDate: applied.endDate,
        cashRegisterNo: applied.cashRegisterNo ?? '', cashierCode: applied.cashierCode ?? '',
        receiptNumber: applied.receiptNumber ?? '', warehouseNo: row.warehouseNo,
        promotionId: row.promotionId, onlyProblematic: false
      });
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
          this.receiptDetailError.set(
            this.getErrorMessage(error, 'Fiş detayı getirilemedi.')
          );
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
    return this.rowsByTab()[tab].length;
  }

  protected getSearchPlaceholder(): string {
    switch (this.activeTab()) {
      case 'promosyon-analizi':
        return 'Kampanya adı, numarası, tipi veya şube ara';
      case 'odeme-tipleri':
        return 'Ödeme kodu, ad veya kategori ara';
      case 'saglik-ozeti':
        return 'Risk, depo, kasa veya sorun ara';
      case 'anomaliler':
        return 'Seviye, tip, fiş, depo veya açıklama ara';
      case 'fis-mutabakat':
        return 'Fiş no, uuid, sorun, kasa veya kasiyer ara';
      default:
        return 'Tarih, depo, kasa, kasiyer veya tutar ara';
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

  protected exportReceiptDetail(detail: YeniKasaFisDetayDto): Promise<void> {
    const receiptLabel = detail.receiptNumber || detail.uuid || 'Fiş';

    return this.exportDetailWorkbook(`Yeni Kasa Fiş Detay ${receiptLabel}`, [
      {
        sheetName: 'Ozet',
        rows: [detail],
        columns: this.getReceiptSummaryExportColumns()
      },
      {
        sheetName: 'Satış Satırları',
        rows: detail.saleRows ?? [],
        columns: this.getSaleRowExportColumns()
      },
      {
        sheetName: 'Ürün Satırları',
        rows: detail.productLines ?? [],
        columns: this.getProductLineExportColumns()
      },
      {
        sheetName: 'Ödeme Satırları',
        rows: detail.payments ?? [],
        columns: this.getPaymentExportColumns()
      },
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

  private buildRequest(): YeniKasaAnalizHttpRequest | null {
    const formValue = this.filterForm.getRawValue();
    if (formValue.startDate > formValue.endDate) {
      this.errorMessage.set('Başlangıç tarihi bitiş tarihinden sonra olamaz.');
      return null;
    }
    if (!formValue.startDate || !formValue.endDate ||
        (this.showReceiptAction() && this.filterForm.controls.take.invalid)) {
      this.filterForm.markAllAsTouched();
      this.errorMessage.set('Tarihleri seçin ve 1 ile 2000 arasında bir limit girin.');
      return null;
    }

    return {
      startDate: formValue.startDate.trim(),
      endDate: formValue.endDate.trim(),
      warehouseNo: this.canUseWarehouseScope()
        ? this.toOptionalNumber(formValue.warehouseNo)
        : undefined,
      cashRegisterNo: formValue.cashRegisterNo.trim() || null,
      cashierCode: formValue.cashierCode.trim() || null,
      promotionId: formValue.promotionId,
      receiptNumber: formValue.receiptNumber.trim() || null,
      take: this.showReceiptAction() ? this.toOptionalNumber(formValue.take) ?? 500 : undefined,
      onlyProblematic: this.activeTab() === 'fis-mutabakat' && formValue.onlyProblematic
    };
  }

  private fetchRows(
    tab: YeniKasaAnalizTab,
    request: YeniKasaAnalizHttpRequest
  ): Observable<YeniKasaAnalizRow[]> {
    switch (tab) {
      case 'promosyon-analizi': return this.kasaIslemleriService.getYeniKasaPromosyonAnalizi(request);
      case 'saglik-ozeti':
        return this.kasaIslemleriService.getYeniKasaSaglikOzeti(request);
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

    if (uuid) {
      return { uuid };
    }

    const businessDate = this.readRowText(row, 'businessDate').trim();
    const warehouseNo = this.readRowNumber(row, 'warehouseNo');
    const cashRegisterNo = this.readRowText(row, 'cashRegisterNo').trim();
    const receiptNumber = this.readRowText(row, 'receiptNumber').trim();

    if (!businessDate || !warehouseNo || !cashRegisterNo || !receiptNumber) {
      return null;
    }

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

      if (typeof value === 'number') {
        return value;
      }
    }

    return null;
  }

  private toSafeNumber(value: number | null | undefined): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  }

  private toOptionalNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }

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
    if (typeof error !== 'object' || error === null) {
      return fallback;
    }

    const httpError = error as { error?: unknown; message?: unknown };

    if (typeof httpError.error === 'string' && httpError.error.trim()) {
      return httpError.error;
    }

    if (typeof httpError.error === 'object' && httpError.error !== null) {
      const body = httpError.error as Record<string, unknown>;
      const bodyMessage = body['message'] ?? body['title'] ?? body['detail'];

      if (typeof bodyMessage === 'string' && bodyMessage.trim()) {
        return bodyMessage;
      }
    }

    if (typeof httpError.message === 'string' && httpError.message.trim()) {
      return httpError.message;
    }

    return fallback;
  }

  private async exportDetailWorkbook(
    fileName: string,
    sheets: readonly ExcelExportSheet<object>[]
  ): Promise<void> {
    if (this.receiptDetailExporting()) {
      return;
    }

    this.receiptDetailExporting.set(true);
    this.excelExportErrorMessage.set(null);

    try {
      await exportRowsToExcel({
        fileName,
        sheets: sheets.filter((sheet) => sheet.rows.length > 0)
      });
    } catch {
      this.excelExportErrorMessage.set('Excel dosyasi olusturulamadi.');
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
      { label: 'Toplam', value: (row) => (row.isIncludedInTotals ? 'Dahil' : 'Haric') }
    ];
  }
}
