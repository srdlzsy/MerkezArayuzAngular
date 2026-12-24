import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, finalize, map } from 'rxjs';
import type {
  BankMovementAnalysisItemDto,
  BankPaymentSummaryReportDto,
  BankPaymentSummaryItemDto,
  BranchBankMovementSummaryItemDto,
  DiscountCardDetailItemDto,
  FoodCheckPaymentTypeDto,
  FoodCheckReportDto,
  FoodCheckReportItemDto,
  MerchantPaymentSummaryItemDto,
  MerchantPaymentSummaryReportDto,
  MissingTurnoverBranchItemDto,
  MyoSalesByBranchItemDto,
  MyoSalesReportDto,
  MyoSalesReportItemDto,
  SalesAnalysisDateRangeHttpRequest,
  ValorPaymentSummaryItemDto,
  ValorPaymentSummaryReportDto,
  ZReportBankAnalysisItemDto,
  CategoryYearlyGrowthItemDto,
  CategorySalesDetailedItemDto
} from '@interfaces';

import { RaporIslemleriService } from '../../../../../core/api/module-services/rapor-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import { ApiListTableColumn } from '../../../core/api-list-table/api-list-table.types';
import {
  currentUserCanUseAllWarehouses,
  formatCurrentWarehouseLabel
} from '../../../core/admin-warehouse.helpers';

type SalesAnalysisReportKey =
  | 'bank-movements'
  | 'bank-branch-summary'
  | 'bank-payment-summary'
  | 'merchant-payment-summary'
  | 'valor-payment-summary'
  | 'food-checks'
  | 'marketyo-sales'
  | 'marketyo-branch'
  | 'z-report-bank'
  | 'discount-cards'
  | 'missing-turnovers'
  | 'category-yearly-growth'
  | 'category-sales-detailed';

type SalesAnalysisScope = 'all' | 'current' | 'manual';

interface SalesAnalysisReportDefinition {
  key: SalesAnalysisReportKey;
  group: string;
  label: string;
  description: string;
  endpoint: string;
  columns: readonly ApiListTableColumn[];
}

interface SalesAnalysisMetric {
  label: string;
  value: string;
  icon?: string;
  subLabel?: string;
  sharePercent?: number | null;
  shareLabel?: string | null;
  isPrimary?: boolean;
  isZero?: boolean;
  sortKey?: string;
}

interface SalesAnalysisLoadResult {
  rows: readonly object[];
  metrics: readonly SalesAnalysisMetric[];
  columns?: readonly ApiListTableColumn[];
  note?: string;
}

type DateRangePreset = 'today' | 'last7' | 'last30' | 'thisMonth';

const MONEY_FORMATTER = new Intl.NumberFormat('tr-TR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});
const ALL_WAREHOUSES_PERMISSION = 'rapor-islemleri.satis-analizleri.all-warehouses';

const INTEGER_FORMATTER = new Intl.NumberFormat('tr-TR', {
  maximumFractionDigits: 0
});

const PERCENT_FORMATTER = new Intl.NumberFormat('tr-TR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1
});

function toSafeNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string' && value.trim()) {
    const parsedValue = Number(value.replace(',', '.'));

    if (Number.isFinite(parsedValue)) {
      return parsedValue;
    }
  }

  return 0;
}

function toDateOnly(value: string | null | undefined): string {
  const textValue = value?.trim() ?? '';
  return textValue.includes('T') ? textValue.split('T')[0] ?? textValue : textValue;
}

function formatMoney(value: unknown): string {
  return `${MONEY_FORMATTER.format(toSafeNumber(value))} TL`;
}

function formatInteger(value: unknown): string {
  return INTEGER_FORMATTER.format(toSafeNumber(value));
}

function formatBranch(row: { branchName?: string; branchNo?: number }): string {
  const branchName = row.branchName?.trim() ?? '';

  if (branchName && Number.isFinite(row.branchNo)) {
    return `${branchName} (${row.branchNo})`;
  }

  if (branchName) {
    return branchName;
  }

  return Number.isFinite(row.branchNo) ? `Şube ${row.branchNo}` : '-';
}

function formatDocument(row: {
  documentSerie?: string | null;
  documentOrderNo?: number | null;
  documentNo?: string | null;
}): string {
  const documentNo = row.documentNo?.trim() ?? '';
  const serieOrder = [row.documentSerie, row.documentOrderNo].filter(Boolean).join(' / ');

  if (documentNo && serieOrder && documentNo !== serieOrder) {
    return `${documentNo} (${serieOrder})`;
  }

  return documentNo || serieOrder || '-';
}

function formatDescriptions(row: {
  description1?: string | null;
  description2?: string | null;
}): string {
  return [row.description1?.trim(), row.description2?.trim()]
    .filter((value): value is string => Boolean(value))
    .join(' / ') || '-';
}

function sumBy<Row>(rows: readonly Row[], selector: (row: Row) => unknown): number {
  return rows.reduce((total, row) => total + toSafeNumber(selector(row)), 0);
}

const BANK_MOVEMENT_COLUMNS: readonly ApiListTableColumn<BankMovementAnalysisItemDto>[] = [
  { key: 'date', label: 'Tarih', type: 'date' },
  { key: 'branchName', label: 'Şube', resolveValue: (row) => formatBranch(row) },
  { key: 'zNo', label: 'Z / Rapor No', type: 'text', resolveValue: (row) => row.reportNo ?? row.zNo, allowWrap: true },
  { key: 'cashRegisterNo', label: 'Kasa', tableAlign: 'right', printAlign: 'right' },
  { key: 'bank', label: 'Banka' },
  { key: 'bankAmount', label: 'Tutar', resolveValue: (row) => formatMoney(row.bankAmount), tableAlign: 'right', printAlign: 'right' },
  { key: 'bankingNumber', label: 'Slip', tableAlign: 'right', printAlign: 'right' },
  { key: 'terminalId', label: 'Terminal' }
];

const BANK_BRANCH_COLUMNS: readonly ApiListTableColumn<BranchBankMovementSummaryItemDto>[] = [
  { key: 'branchName', label: 'Şube', resolveValue: (row) => formatBranch(row) },
  { key: 'bank', label: 'Banka' },
  { key: 'bankAmount', label: 'Tutar', resolveValue: (row) => formatMoney(row.bankAmount), tableAlign: 'right', printAlign: 'right' },
  { key: 'bankingNumber', label: 'Slip', tableAlign: 'right', printAlign: 'right' }
];

const BANK_PAYMENT_COLUMNS: readonly ApiListTableColumn<BankPaymentSummaryItemDto>[] = [
  { key: 'bank', label: 'Banka' },
  { key: 'amount', label: 'Tutar', resolveValue: (row) => formatMoney(row.amount), tableAlign: 'right', printAlign: 'right' },
  { key: 'slipNumber', label: 'Slip', tableAlign: 'right', printAlign: 'right' }
];

const MERCHANT_PAYMENT_COLUMNS: readonly ApiListTableColumn<MerchantPaymentSummaryItemDto>[] = [
  { key: 'bank', label: 'Banka' },
  { key: 'merchantNo', label: 'Üye İşyeri' },
  { key: 'amount', label: 'Tutar', resolveValue: (row) => formatMoney(row.amount), tableAlign: 'right', printAlign: 'right' },
  { key: 'slipNumber', label: 'Slip', tableAlign: 'right', printAlign: 'right' }
];

const VALOR_PAYMENT_COLUMNS: readonly ApiListTableColumn<ValorPaymentSummaryItemDto>[] = [
  { key: 'bank', label: 'Banka' },
  { key: 'valorDay', label: 'Valör Günü', tableAlign: 'right', printAlign: 'right' },
  { key: 'amount', label: 'Yatacak Tutar', resolveValue: (row) => formatMoney(row.amount), tableAlign: 'right', printAlign: 'right' },
  { key: 'slipNumber', label: 'Slip', tableAlign: 'right', printAlign: 'right' }
];

const FOOD_CHECK_COLUMNS: readonly ApiListTableColumn<FoodCheckReportItemDto>[] = [
  { key: 'branchName', label: 'Şube', resolveValue: (row) => formatBranch(row) },
  { key: 'sodexoPos', label: 'Sodexo Pos', resolveValue: (row) => formatMoney(row.sodexoPos), tableAlign: 'right', printAlign: 'right' },
  { key: 'sodexoKupon', label: 'Sodexo Kupon', resolveValue: (row) => formatMoney(row.sodexoKupon), tableAlign: 'right', printAlign: 'right' },
  { key: 'ticketPos', label: 'Ticket Pos', resolveValue: (row) => formatMoney(row.ticketPos), tableAlign: 'right', printAlign: 'right' },
  { key: 'ticketKupon', label: 'Ticket Kupon', resolveValue: (row) => formatMoney(row.ticketKupon), tableAlign: 'right', printAlign: 'right' },
  { key: 'multinet', label: 'Multinet', resolveValue: (row) => formatMoney(row.multinet), tableAlign: 'right', printAlign: 'right' },
  { key: 'setcard', label: 'Setcard', resolveValue: (row) => formatMoney(row.setcard), tableAlign: 'right', printAlign: 'right' },
  { key: 'metropol', label: 'Metropol', resolveValue: (row) => formatMoney(row.metropol), tableAlign: 'right', printAlign: 'right' },
  { key: 'tokenFlex', label: 'Token Flex', resolveValue: (row) => formatMoney(row.tokenFlex), tableAlign: 'right', printAlign: 'right' },
  { key: 'paycell', label: 'Paycell', resolveValue: (row) => formatMoney(row.paycell), tableAlign: 'right', printAlign: 'right' },
  { key: 'iWallet', label: 'iWallet', resolveValue: (row) => formatMoney(row.iWallet), tableAlign: 'right', printAlign: 'right' },
  { key: 'paye', label: 'Paye', resolveValue: (row) => formatMoney(row.paye), tableAlign: 'right', printAlign: 'right' },
  { key: 'total', label: 'Toplam', resolveValue: (row) => formatMoney(row.total), tableAlign: 'right', printAlign: 'right' }
];

const MARKETYO_COLUMNS: readonly ApiListTableColumn<MyoSalesReportItemDto>[] = [
  { key: 'documentDate', label: 'Tarih', type: 'date' },
  { key: 'branchName', label: 'Şube', resolveValue: (row) => formatBranch(row) },
  { key: 'documentNo', label: 'Evrak', resolveValue: (row) => formatDocument(row) },
  { key: 'customerCode', label: 'Cari Kod' },
  { key: 'description1', label: 'Açıklama', resolveValue: (row) => formatDescriptions(row) },
  { key: 'paymentDescription', label: 'Ödeme' },
  { key: 'subTotal', label: 'Ara Toplam', resolveValue: (row) => formatMoney(row.subTotal), tableAlign: 'right', printAlign: 'right' },
  { key: 'discountTotal', label: 'İndirim', resolveValue: (row) => formatMoney(row.discountTotal), tableAlign: 'right', printAlign: 'right' },
  { key: 'netAmount', label: 'Net', resolveValue: (row) => formatMoney(row.netAmount), tableAlign: 'right', printAlign: 'right' },
  { key: 'totalTax', label: 'KDV', resolveValue: (row) => formatMoney(row.totalTax), tableAlign: 'right', printAlign: 'right' },
  { key: 'amount', label: 'Tutar', resolveValue: (row) => formatMoney(row.amount), tableAlign: 'right', printAlign: 'right' }
];

const MARKETYO_BRANCH_COLUMNS: readonly ApiListTableColumn<MyoSalesByBranchItemDto>[] = [
  { key: 'documentDate', label: 'Tarih', resolveValue: (row) => toDateOnly(row.documentDate) },
  { key: 'branchName', label: 'Şube', resolveValue: (row) => formatBranch(row) },
  { key: 'amount', label: 'Tutar', resolveValue: (row) => formatMoney(row.amount), tableAlign: 'right', printAlign: 'right' }
];

const Z_REPORT_BANK_COLUMNS: readonly ApiListTableColumn<ZReportBankAnalysisItemDto>[] = [
  { key: 'date', label: 'Tarih', type: 'date' },
  { key: 'branchName', label: 'Şube', resolveValue: (row) => formatBranch(row) },
  { key: 'zNo', label: 'Z No', tableAlign: 'right', printAlign: 'right' },
  { key: 'cashRegisterNo', label: 'Kasa', tableAlign: 'right', printAlign: 'right' },
  { key: 'bank', label: 'Banka' },
  { key: 'bankAmount', label: 'Tutar', resolveValue: (row) => formatMoney(row.bankAmount), tableAlign: 'right', printAlign: 'right' },
  { key: 'bankingNumber', label: 'Slip', tableAlign: 'right', printAlign: 'right' },
  { key: 'terminalId', label: 'Terminal' },
  { key: 'merchantNo', label: 'Üye İşyeri' }
];

const DISCOUNT_CARD_COLUMNS: readonly ApiListTableColumn<DiscountCardDetailItemDto>[] = [
  { key: 'cardNumber', label: 'Kart No' },
  { key: 'branchName', label: 'Şube', resolveValue: (row) => formatBranch(row) },
  { key: 'usageCount', label: 'Kullanım', tableAlign: 'right', printAlign: 'right' },
  { key: 'usageTotal', label: 'Tutar', resolveValue: (row) => formatMoney(row.usageTotal), tableAlign: 'right', printAlign: 'right' }
];

const MISSING_TURNOVER_COLUMNS: readonly ApiListTableColumn<MissingTurnoverBranchItemDto>[] = [
  { key: 'branchName', label: 'Şube', resolveValue: (row) => formatBranch(row) },
  { key: 'region', label: 'Bölge' }
];

const CATEGORY_YEARLY_GROWTH_COLUMNS: readonly ApiListTableColumn<CategoryYearlyGrowthItemDto>[] = [
  { key: 'segmentName', label: 'Segment' },
  { key: 'categoryName', label: 'Kategori' },
  { key: 'subCategoryName', label: 'Alt Kategori' },
  { key: 'subSegmentName', label: 'Alt Segment' },
  { key: 'currentQuantity', label: 'Cari Miktar', resolveValue: (row) => formatInteger(row.currentQuantity), tableAlign: 'right', printAlign: 'right' },
  { key: 'currentAmount', label: 'Cari Tutar', resolveValue: (row) => formatMoney(row.currentAmount), tableAlign: 'right', printAlign: 'right' },
  { key: 'previousQuantity', label: 'Geçen Yıl Miktar', resolveValue: (row) => formatInteger(row.previousQuantity), tableAlign: 'right', printAlign: 'right' },
  { key: 'previousAmount', label: 'Geçen Yıl Tutar', resolveValue: (row) => formatMoney(row.previousAmount), tableAlign: 'right', printAlign: 'right' },
  { key: 'targetAmount', label: 'Hedef Tutar', resolveValue: (row) => formatMoney(row.targetAmount), tableAlign: 'right', printAlign: 'right' },
  { key: 'amountGrowthPercent', label: 'Ciro Büyüme %', resolveValue: (row) => `%${row.amountGrowthPercent?.toFixed(1) ?? '0.0'}`, tableAlign: 'right', printAlign: 'right' }
];

const CATEGORY_SALES_DETAILED_COLUMNS: readonly ApiListTableColumn<CategorySalesDetailedItemDto>[] = [
  { key: 'region', label: 'Bölge' },
  { key: 'branchName', label: 'Şube', resolveValue: (row) => formatBranch(row) },
  { key: 'categoryName', label: 'Kategori' },
  { key: 'productName', label: 'Ürün Adı' },
  { key: 'barcode', label: 'Barkod' },
  { key: 'quantity', label: 'Miktar', resolveValue: (row) => formatInteger(row.quantity), tableAlign: 'right', printAlign: 'right' },
  { key: 'salesTotal', label: 'Satış Tutarı', resolveValue: (row) => formatMoney(row.salesTotal), tableAlign: 'right', printAlign: 'right' },
  { key: 'costTotal', label: 'Maliyet', resolveValue: (row) => formatMoney(row.costTotal), tableAlign: 'right', printAlign: 'right' },
  { key: 'profitTotal', label: 'Kâr Tutarı', resolveValue: (row) => formatMoney(row.profitTotal), tableAlign: 'right', printAlign: 'right' },
  { key: 'profitPercent', label: 'Kâr %', resolveValue: (row) => `%${row.profitPercent?.toFixed(1) ?? '0.0'}`, tableAlign: 'right', printAlign: 'right' }
];

const REPORT_DEFINITIONS: readonly SalesAnalysisReportDefinition[] = [
  {
    key: 'bank-movements',
    group: 'Banka',
    label: 'Banka Hareketleri',
    description: 'Z no, şube, kasa, banka ve terminal bazında banka ödemeleri.',
    endpoint: '/api/rapor-islemleri/satis-analizleri/banka-hareketleri',
    columns: BANK_MOVEMENT_COLUMNS
  },
  {
    key: 'bank-branch-summary',
    group: 'Banka',
    label: 'Şube Banka Özeti',
    description: 'Banka hareketlerini şube ve banka bazında toplar.',
    endpoint: '/api/rapor-islemleri/satis-analizleri/banka-hareketleri/sube',
    columns: BANK_BRANCH_COLUMNS
  },
  {
    key: 'bank-payment-summary',
    group: 'Banka',
    label: 'Banka Ödeme Özeti',
    description: 'Banka adına göre toplam tutar ve slip sayısı.',
    endpoint: '/api/rapor-islemleri/satis-analizleri/banka-odeme-ozetleri/banka',
    columns: BANK_PAYMENT_COLUMNS
  },
  {
    key: 'merchant-payment-summary',
    group: 'Banka',
    label: 'Üye İşyeri Özeti',
    description: 'Banka ve üye işyeri no bazında ödeme toplamlarını verir.',
    endpoint: '/api/rapor-islemleri/satis-analizleri/banka-odeme-ozetleri/merchant',
    columns: MERCHANT_PAYMENT_COLUMNS
  },
  {
    key: 'valor-payment-summary',
    group: 'Banka',
    label: 'Valör Özeti',
    description: 'Banka ve valör günü bazında yatacak tutarları gösterir.',
    endpoint: '/api/rapor-islemleri/satis-analizleri/banka-odeme-ozetleri/valor',
    columns: VALOR_PAYMENT_COLUMNS
  },
  {
    key: 'food-checks',
    group: 'Yemek',
    label: 'Yemek Çekleri',
    description: 'Tüm yemek kartı ve kupon türlerinin şube bazlı toplamları.',
    endpoint: '/api/rapor-islemleri/satis-analizleri/yemek-cekleri',
    columns: FOOD_CHECK_COLUMNS
  },
  {
    key: 'marketyo-sales',
    group: 'MarketYo',
    label: 'MarketYo Satışları',
    description: 'MYO seri evraklarının belge ve ödeme kırılımı.',
    endpoint: '/api/rapor-islemleri/satis-analizleri/marketyo-satislari',
    columns: MARKETYO_COLUMNS
  },
  {
    key: 'marketyo-branch',
    group: 'MarketYo',
    label: 'MarketYo Şube Özeti',
    description: 'MarketYo satışlarını şube ve tarih bazında toplar.',
    endpoint: '/api/rapor-islemleri/satis-analizleri/marketyo-satislari/sube',
    columns: MARKETYO_BRANCH_COLUMNS
  },
  {
    key: 'z-report-bank',
    group: 'Kontrol',
    label: 'Z Rapor Banka Analizi',
    description: 'Z rapor banka detayları ve üye işyeri eşleşmeleri.',
    endpoint: '/api/rapor-islemleri/satis-analizleri/z-rapor-banka-analizi',
    columns: Z_REPORT_BANK_COLUMNS
  },
  {
    key: 'discount-cards',
    group: 'Kontrol',
    label: 'İndirim Kartları',
    description: 'Kart numarası ve şube bazında kullanım adedi/tutarı.',
    endpoint: '/api/rapor-islemleri/satis-analizleri/indirim-kartlari',
    columns: DISCOUNT_CARD_COLUMNS
  },
  {
    key: 'missing-turnovers',
    group: 'Kontrol',
    label: 'Eksik Cirolar',
    description: 'Seçilen tarih aralığında ciro kaydı olmayan aktif şubeler.',
    endpoint: '/api/rapor-islemleri/satis-analizleri/eksik-cirolar',
    columns: MISSING_TURNOVER_COLUMNS
  },
  {
    key: 'category-yearly-growth',
    group: 'Kategori',
    label: 'Yıllık Kategori Büyüme',
    description: 'Cari dönem ile önceki yıl kategori/segment bazlı satış ve hedef gerçekleşme analizi.',
    endpoint: '/api/rapor-islemleri/satis-analizleri/yillik-kategori-buyume',
    columns: CATEGORY_YEARLY_GROWTH_COLUMNS
  },
  {
    key: 'category-sales-detailed',
    group: 'Kategori',
    label: 'Kategori Satışları',
    description: 'Bölge, şube, sektör, reyon ve kategori filtreli detaylı satış ve kârlılık dökümü.',
    endpoint: '/api/rapor-islemleri/satis-analizleri/kategori-satislari',
    columns: CATEGORY_SALES_DETAILED_COLUMNS
  }
];

@Component({
  selector: 'app-satis-analizleri-list',
  standalone: true,
  imports: [CommonModule, ApiListTableComponent],
  templateUrl: './satis-analizleri-list.component.html',
  styleUrl: './satis-analizleri-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SatisAnalizleriListComponent implements OnInit {
  protected readonly page: DocsContentPage = DOCS_PAGES['satis-analizleri'];
  protected readonly reportDefinitions = REPORT_DEFINITIONS;
  protected readonly selectedReport = signal<SalesAnalysisReportKey>('bank-movements');
  protected readonly startDate = signal(this.getRelativeDate(-6));
  protected readonly endDate = signal(this.getToday());
  protected readonly scope = signal<SalesAnalysisScope>('current');
  protected readonly manualWarehouseNo = signal('');
  protected readonly rows = signal<readonly object[]>([]);
  protected readonly sortField = signal<string>('');
  protected readonly sortDirection = signal<'asc' | 'desc'>('desc');

  protected readonly sortedRows = computed<readonly object[]>(() => {
    const list = [...this.rows()];
    const field = this.sortField();
    const dir = this.sortDirection();

    if (!field || list.length === 0) return list;

    const resolveSortValue = (item: object): unknown => {
      const record = item as Record<string, unknown>;
      if (field.startsWith('amount:')) {
        const key = field.slice('amount:'.length);
        const amounts = record['amounts'];
        if (amounts && typeof amounts === 'object') {
          return toSafeNumber((amounts as Record<string, unknown>)[key]);
        }
        return toSafeNumber(record[key]);
      }
      return record[field];
    };

    return list.sort((a, b) => {
      const aVal = resolveSortValue(a);
      const bVal = resolveSortValue(b);

      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return dir === 'asc' ? aVal - bVal : bVal - aVal;
      }

      const strA = aVal !== null && aVal !== undefined ? String(aVal) : '';
      const strB = bVal !== null && bVal !== undefined ? String(bVal) : '';
      return dir === 'asc' ? strA.localeCompare(strB, 'tr') : strB.localeCompare(strA, 'tr');
    });
  });

  protected readonly hasDetailedMetrics = computed(() => this.metrics().length > 4);
  protected readonly primaryMetric = computed(() =>
    this.metrics().find((m) => m.isPrimary) ?? this.metrics()[0] ?? null
  );
  protected readonly breakdownMetrics = computed(() => {
    const primary = this.primaryMetric();
    return this.metrics().filter((m) => m !== primary);
  });

  protected toggleSort(field: string): void {
    if (!field) return;
    if (this.sortField() === field) {
      this.sortDirection.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortField.set(field);
      this.sortDirection.set(field === 'branchName' ? 'asc' : 'desc');
    }
  }

  private readonly preferredDatePreset = signal<DateRangePreset | null>(null);

  protected applyDatePreset(preset: DateRangePreset): void {
    const today = this.getToday();
    this.preferredDatePreset.set(preset);
    if (preset === 'today') {
      this.startDate.set(today);
      this.endDate.set(today);
    } else if (preset === 'last7') {
      this.startDate.set(this.getRelativeDate(-6));
      this.endDate.set(today);
    } else if (preset === 'last30') {
      this.startDate.set(this.getRelativeDate(-29));
      this.endDate.set(today);
    } else {
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      this.startDate.set(this.toLocalIsoDate(firstDay));
      this.endDate.set(today);
    }
    this.loadRows();
  }

  protected isDatePresetActive(preset: DateRangePreset): boolean {
    const today = this.getToday();
    if (this.endDate() !== today) return false;
    const now = new Date();
    const firstOfMonth = this.toLocalIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
    const start = this.startDate();
    const matches = (candidate: DateRangePreset): boolean => {
      if (candidate === 'today') return start === today;
      if (candidate === 'last7') return start === this.getRelativeDate(-6);
      if (candidate === 'last30') return start === this.getRelativeDate(-29);
      return start === firstOfMonth;
    };

    if (!matches(preset)) {
      return false;
    }

    const preferred = this.preferredDatePreset();
    if (preferred && matches(preferred)) {
      return preset === preferred;
    }

    const priority: readonly DateRangePreset[] = ['today', 'last7', 'last30', 'thisMonth'];
    return priority.find((candidate) => matches(candidate)) === preset;
  }

  protected readonly metrics = signal<readonly SalesAnalysisMetric[]>([]);
  protected readonly dynamicColumns = signal<readonly ApiListTableColumn[] | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly lastLoadedAt = signal<string | null>(null);
  protected readonly resultNote = signal<string | null>(null);

  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly raporIslemleriService = inject(RaporIslemleriService);
  private activeRequestId = 0;

  protected readonly selectedDefinition = computed(
    () =>
      this.reportDefinitions.find((report) => report.key === this.selectedReport()) ??
      this.reportDefinitions[0]
  );
  protected readonly tableColumns = computed(
    () => this.dynamicColumns() ?? this.selectedDefinition().columns
  );
  protected readonly totalCount = computed(() => this.rows().length);
  protected readonly selectedDateRangeLabel = computed(
    () => `${this.startDate() || 'YYYY-MM-DD'} - ${this.endDate() || 'YYYY-MM-DD'}`
  );
  protected readonly isAdminUser = computed(() =>
    currentUserCanUseAllWarehouses(this.authService.currentUser(), ALL_WAREHOUSES_PERMISSION)
  );
  protected readonly currentWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.authService.currentUser())
  );
  protected readonly scopeLabel = computed(() => {
    if (!this.isAdminUser()) {
      return this.currentWarehouseLabel();
    }

    switch (this.scope()) {
      case 'current':
        return this.currentWarehouseLabel();
      case 'manual': {
        const warehouseNo = this.getManualWarehouseNo();
        return warehouseNo ? `Şube ${warehouseNo}` : 'Şube no bekleniyor';
      }
      case 'all':
      default:
        return 'Tüm Şubeler';
    }
  });
  protected readonly requestPreview = computed(() => {
    const request = this.buildRequest();
    const query = new URLSearchParams({
      startDate: request.startDate || 'YYYY-MM-DD',
      endDate: request.endDate || 'YYYY-MM-DD'
    });

    if (request.warehouseNo) {
      query.set('warehouseNo', String(request.warehouseNo));
    }

    return `${this.selectedDefinition().endpoint}?${query.toString()}`;
  });

  ngOnInit(): void {
    this.loadRows();
  }

  protected selectReport(reportKey: SalesAnalysisReportKey): void {
    if (this.selectedReport() === reportKey) {
      return;
    }

    this.selectedReport.set(reportKey);
    this.sortField.set('');
    this.sortDirection.set('desc');
    this.rows.set([]);
    this.metrics.set([]);
    this.dynamicColumns.set(null);
    this.resultNote.set(null);
    this.loadRows();
  }

  protected selectScope(scope: SalesAnalysisScope): void {
    if (!this.isAdminUser() && scope !== 'current') {
      this.scope.set('current');
      return;
    }

    if (this.scope() === scope) {
      return;
    }

    this.scope.set(scope);

    if (scope !== 'manual' || this.getManualWarehouseNo()) {
      this.loadRows();
    }
  }

  protected updateStartDate(value: string): void {
    this.preferredDatePreset.set(null);
    this.startDate.set(value);
  }

  protected updateEndDate(value: string): void {
    this.preferredDatePreset.set(null);
    this.endDate.set(value);
  }

  protected updateManualWarehouseNo(value: string): void {
    this.manualWarehouseNo.set(value);
  }

  protected loadRows(): void {
    if (!this.validateRequest()) {
      return;
    }

    const requestId = ++this.activeRequestId;

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.resultNote.set(null);

    this.fetchSelectedReport(this.buildRequest())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.activeRequestId) {
            this.isLoading.set(false);
          }
        })
      )
      .subscribe({
        next: (result: SalesAnalysisLoadResult) => {
          if (requestId !== this.activeRequestId) {
            return;
          }

          this.rows.set(result.rows ?? []);
          this.metrics.set(result.metrics ?? []);
          this.dynamicColumns.set(result.columns ?? null);
          this.resultNote.set(result.note ?? null);
          this.lastLoadedAt.set(new Date().toISOString());
        },
        error: (error: unknown) => {
          if (requestId !== this.activeRequestId) {
            return;
          }

          this.rows.set([]);
          this.metrics.set([]);
          this.dynamicColumns.set(null);
          this.errorMessage.set(
            this.getErrorMessage(error, `${this.selectedDefinition().label} raporu yüklenemedi.`)
          );
        }
      });
  }

  protected formatDate(value: string | null | undefined): string {
    const textValue = value?.trim() ?? '';

    if (!textValue) {
      return '-';
    }

    const date = new Date(textValue);

    if (Number.isNaN(date.getTime())) {
      return textValue;
    }

    return new Intl.DateTimeFormat('tr-TR', {
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(date);
  }

  protected readonly trackByReport = (
    _index: number,
    report: SalesAnalysisReportDefinition
  ): string => report.key;

  protected readonly trackByMetric = (_index: number, metric: SalesAnalysisMetric): string =>
    metric.label;

  private fetchSelectedReport(
    request: SalesAnalysisDateRangeHttpRequest
  ): Observable<SalesAnalysisLoadResult> {
    switch (this.selectedReport()) {
      case 'bank-branch-summary':
        return this.raporIslemleriService
          .getBankaHareketleriSubeOzeti(request)
          .pipe(
            map((rows: BranchBankMovementSummaryItemDto[]) =>
              this.buildBankBranchResult(rows ?? [])
            )
          );
      case 'bank-payment-summary':
        return this.raporIslemleriService
          .getBankaOdemeOzeti(request)
          .pipe(
            map((report: BankPaymentSummaryReportDto) =>
              this.buildPaymentSummaryResult(report?.items ?? [], report?.totalAmount, report?.totalSlipNumber)
            )
          );
      case 'merchant-payment-summary':
        return this.raporIslemleriService
          .getMerchantOdemeOzeti(request)
          .pipe(
            map((report: MerchantPaymentSummaryReportDto) =>
              this.buildPaymentSummaryResult(report?.items ?? [], report?.totalAmount, report?.totalSlipNumber)
            )
          );
      case 'valor-payment-summary':
        return this.raporIslemleriService
          .getValorOdemeOzeti(request)
          .pipe(
            map((report: ValorPaymentSummaryReportDto) =>
              this.buildPaymentSummaryResult(report?.items ?? [], report?.totalAmount, report?.totalSlipNumber)
            )
          );
      case 'food-checks':
        return this.raporIslemleriService
          .getYemekCekleri(request)
          .pipe(map((report: FoodCheckReportDto) => this.buildFoodCheckResult(report)));
      case 'marketyo-sales':
        return this.raporIslemleriService
          .getMarketYoSatislari(request)
          .pipe(map((report: MyoSalesReportDto) => this.buildMarketYoResult(report)));
      case 'marketyo-branch':
        return this.raporIslemleriService
          .getMarketYoSatislariSubeOzeti(request)
          .pipe(
            map((rows: MyoSalesByBranchItemDto[]) =>
              this.buildMarketYoBranchResult(rows ?? [])
            )
          );
      case 'z-report-bank':
        return this.raporIslemleriService
          .getZRaporBankaAnalizi(request)
          .pipe(
            map((rows: ZReportBankAnalysisItemDto[]) =>
              this.buildZReportBankResult(rows ?? [])
            )
          );
      case 'discount-cards':
        return this.raporIslemleriService
          .getIndirimKartlari(request)
          .pipe(
            map((rows: DiscountCardDetailItemDto[]) =>
              this.buildDiscountCardResult(rows ?? [])
            )
          );
      case 'missing-turnovers':
        return this.raporIslemleriService
          .getEksikCirolar(request)
          .pipe(
            map((rows: MissingTurnoverBranchItemDto[]) =>
              this.buildMissingTurnoverResult(rows ?? [])
            )
          );
      case 'category-yearly-growth':
        return this.raporIslemleriService
          .getYillikKategoriBuyume({
            startDate: request.startDate,
            endDate: request.endDate
          })
          .pipe(
            map((rows: CategoryYearlyGrowthItemDto[]) =>
              this.buildCategoryYearlyGrowthResult(rows ?? [])
            )
          );
      case 'category-sales-detailed':
        return this.raporIslemleriService
          .getKategoriSatislari({
            startDate: request.startDate,
            endDate: request.endDate,
            branchNo: request.warehouseNo
          })
          .pipe(
            map((rows: CategorySalesDetailedItemDto[]) =>
              this.buildCategorySalesDetailedResult(rows ?? [])
            )
          );
      case 'bank-movements':
      default:
        return this.raporIslemleriService
          .getBankaHareketleri(request)
          .pipe(
            map((rows: BankMovementAnalysisItemDto[]) =>
              this.buildBankMovementResult(rows ?? [])
            )
          );
    }
  }

  private buildBankMovementResult(rows: readonly BankMovementAnalysisItemDto[]): SalesAnalysisLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Banka Toplamı', value: formatMoney(sumBy(rows, (row) => row.bankAmount)), icon: 'fa-building-columns', isPrimary: true },
        { label: 'Slip Adedi', value: formatInteger(sumBy(rows, (row) => row.bankingNumber)), icon: 'fa-receipt' },
        { label: 'Şube Sayısı', value: formatInteger(new Set(rows.map((row) => row.branchNo)).size), icon: 'fa-store' },
        { label: 'Kayıt Sayısı', value: formatInteger(rows.length), icon: 'fa-list-ol' }
      ]
    };
  }

  private buildBankBranchResult(rows: readonly BranchBankMovementSummaryItemDto[]): SalesAnalysisLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Banka Toplamı', value: formatMoney(sumBy(rows, (row) => row.bankAmount)), icon: 'fa-building-columns', isPrimary: true },
        { label: 'Slip Adedi', value: formatInteger(sumBy(rows, (row) => row.bankingNumber)), icon: 'fa-receipt' },
        { label: 'Banka Sayısı', value: formatInteger(new Set(rows.map((row) => row.bank)).size), icon: 'fa-landmark' },
        { label: 'Şube Sayısı', value: formatInteger(new Set(rows.map((row) => row.branchNo)).size), icon: 'fa-store' }
      ]
    };
  }

  private buildPaymentSummaryResult(
    rows: readonly (BankPaymentSummaryItemDto | MerchantPaymentSummaryItemDto | ValorPaymentSummaryItemDto)[],
    totalAmount: unknown,
    totalSlipNumber: unknown
  ): SalesAnalysisLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Toplam Tutar', value: formatMoney(totalAmount), icon: 'fa-money-bill-wave', isPrimary: true },
        { label: 'Toplam Slip', value: formatInteger(totalSlipNumber), icon: 'fa-receipt' },
        { label: 'Banka Sayısı', value: formatInteger(new Set(rows.map((row) => row.bank)).size), icon: 'fa-building-columns' },
        { label: 'Satır Sayısı', value: formatInteger(rows.length), icon: 'fa-list-ol' }
      ]
    };
  }

  private buildFoodCheckResult(report: FoodCheckReportDto | null | undefined): SalesAnalysisLoadResult {
    const rows = report?.items ?? [];
    const totals = report?.totals;
    const paymentTypes: readonly FoodCheckPaymentTypeDto[] =
      report?.paymentTypes ?? totals?.paymentTypes ?? [];

    const columns: readonly ApiListTableColumn<FoodCheckReportItemDto>[] =
      paymentTypes.length > 0
        ? [
            { key: 'branchName', label: 'Şube', resolveValue: (row) => formatBranch(row) },
            ...paymentTypes.map(
              (paymentType): ApiListTableColumn<FoodCheckReportItemDto> => ({
                key: `paymentType_${paymentType.paymentTypeNo}`,
                label: paymentType.name,
                resolveValue: (row) => formatMoney(row.amounts?.[paymentType.key] ?? 0),
                tableAlign: 'right',
                printAlign: 'right'
              })
            ),
            {
              key: 'total',
              label: 'Toplam',
              resolveValue: (row) => formatMoney(row.total),
              tableAlign: 'right',
              printAlign: 'right'
            }
          ]
        : FOOD_CHECK_COLUMNS;

    const grandTotal =
      toSafeNumber(totals?.total) || sumBy(rows, (row) => row.total);

    const rawPaymentEntries: readonly { label: string; amount: number; sortKey: string }[] =
      paymentTypes.length > 0
        ? paymentTypes.map((paymentType) => ({
            label: paymentType.name,
            amount: toSafeNumber(paymentType.total),
            sortKey: `amount:${paymentType.key}`
          }))
        : [
            { label: 'Sodexo Pos', amount: toSafeNumber(totals?.sodexoPos ?? sumBy(rows, (r) => r.sodexoPos)), sortKey: 'sodexoPos' },
            { label: 'Sodexo Kupon', amount: toSafeNumber(totals?.sodexoKupon ?? sumBy(rows, (r) => r.sodexoKupon)), sortKey: 'sodexoKupon' },
            { label: 'Ticket Pos', amount: toSafeNumber(totals?.ticketPos ?? sumBy(rows, (r) => r.ticketPos)), sortKey: 'ticketPos' },
            { label: 'Ticket Kupon', amount: toSafeNumber(totals?.ticketKupon ?? sumBy(rows, (r) => r.ticketKupon)), sortKey: 'ticketKupon' },
            { label: 'Multinet', amount: toSafeNumber(totals?.multinet ?? sumBy(rows, (r) => r.multinet)), sortKey: 'multinet' },
            { label: 'Setcard', amount: toSafeNumber(totals?.setcard ?? sumBy(rows, (r) => r.setcard)), sortKey: 'setcard' },
            { label: 'Metropol', amount: toSafeNumber(totals?.metropol ?? sumBy(rows, (r) => r.metropol)), sortKey: 'metropol' },
            { label: 'Token Flex', amount: toSafeNumber(totals?.tokenFlex ?? sumBy(rows, (r) => r.tokenFlex)), sortKey: 'tokenFlex' },
            { label: 'Paycell', amount: toSafeNumber(totals?.paycell ?? sumBy(rows, (r) => r.paycell)), sortKey: 'paycell' },
            { label: 'iWallet', amount: toSafeNumber(totals?.iWallet ?? sumBy(rows, (r) => r.iWallet)), sortKey: 'iWallet' },
            { label: 'Paye', amount: toSafeNumber(totals?.paye ?? sumBy(rows, (r) => r.paye)), sortKey: 'paye' }
          ];

    const sortedPaymentMetrics: SalesAnalysisMetric[] = [...rawPaymentEntries]
      .sort((left, right) => right.amount - left.amount || left.label.localeCompare(right.label, 'tr'))
      .map((entry) => {
        const sharePercent = grandTotal > 0 ? (entry.amount / grandTotal) * 100 : 0;
        return {
          label: entry.label,
          value: formatMoney(entry.amount),
          icon: 'fa-utensils',
          sharePercent,
          shareLabel: entry.amount > 0 ? `%${PERCENT_FORMATTER.format(sharePercent)}` : null,
          isZero: entry.amount <= 0,
          sortKey: entry.sortKey
        };
      });

    const activePaymentCount = sortedPaymentMetrics.filter((m) => !m.isZero).length;

    return {
      rows,
      columns,
      metrics: [
        {
          label: 'Genel Toplam',
          value: formatMoney(grandTotal),
          icon: 'fa-wallet',
          subLabel: `${rows.length} şube • ${activePaymentCount}/${sortedPaymentMetrics.length} aktif kart`,
          isPrimary: true,
          sortKey: 'total'
        },
        ...sortedPaymentMetrics
      ]
    };
  }

  private buildMarketYoResult(report: MyoSalesReportDto | null | undefined): SalesAnalysisLoadResult {
    return {
      rows: report?.items ?? [],
      metrics: [
        { label: 'Toplam Tutar', value: formatMoney(report?.amountTotal), icon: 'fa-cart-shopping', isPrimary: true },
        { label: 'Net Tutar', value: formatMoney(report?.netAmountTotal), icon: 'fa-money-bill-wave' },
        { label: 'KDV Toplamı', value: formatMoney(report?.totalTaxTotal), icon: 'fa-percent' },
        { label: 'Kapıda Kredi', value: formatMoney(report?.doorCreditCardTotal), icon: 'fa-credit-card' }
      ]
    };
  }

  private buildMarketYoBranchResult(rows: readonly MyoSalesByBranchItemDto[]): SalesAnalysisLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Toplam Tutar', value: formatMoney(sumBy(rows, (row) => row.amount)), icon: 'fa-cart-shopping', isPrimary: true },
        { label: 'Şube Sayısı', value: formatInteger(new Set(rows.map((row) => row.branchNo)).size), icon: 'fa-store' },
        { label: 'Gün Sayısı', value: formatInteger(new Set(rows.map((row) => toDateOnly(row.documentDate))).size), icon: 'fa-calendar-days' },
        { label: 'Satır Sayısı', value: formatInteger(rows.length), icon: 'fa-list-ol' }
      ]
    };
  }

  private buildZReportBankResult(rows: readonly ZReportBankAnalysisItemDto[]): SalesAnalysisLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Banka Toplamı', value: formatMoney(sumBy(rows, (row) => row.bankAmount)), icon: 'fa-building-columns', isPrimary: true },
        { label: 'Slip Adedi', value: formatInteger(sumBy(rows, (row) => row.bankingNumber)), icon: 'fa-receipt' },
        { label: 'Z Raporu', value: formatInteger(new Set(rows.map((row) => `${row.branchNo}-${row.zNo}`)).size), icon: 'fa-file-invoice' },
        { label: 'Terminal', value: formatInteger(new Set(rows.map((row) => row.terminalId)).size), icon: 'fa-desktop' }
      ]
    };
  }

  private buildDiscountCardResult(rows: readonly DiscountCardDetailItemDto[]): SalesAnalysisLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Kullanım Tutarı', value: formatMoney(sumBy(rows, (row) => row.usageTotal)), icon: 'fa-tags', isPrimary: true },
        { label: 'Kullanım Adedi', value: formatInteger(sumBy(rows, (row) => row.usageCount)), icon: 'fa-receipt' },
        { label: 'Kart Sayısı', value: formatInteger(new Set(rows.map((row) => row.cardNumber)).size), icon: 'fa-id-card' },
        { label: 'Şube Sayısı', value: formatInteger(new Set(rows.map((row) => row.branchNo)).size), icon: 'fa-store' }
      ]
    };
  }

  private buildMissingTurnoverResult(rows: readonly MissingTurnoverBranchItemDto[]): SalesAnalysisLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Eksik Şube', value: formatInteger(rows.length), icon: 'fa-triangle-exclamation', isPrimary: true },
        { label: 'Bölge Sayısı', value: formatInteger(new Set(rows.map((row) => row.region)).size), icon: 'fa-map-location-dot' },
        { label: 'Tarih Aralığı', value: this.selectedDateRangeLabel(), icon: 'fa-calendar-days' },
        { label: 'Kapsam', value: this.scopeLabel(), icon: 'fa-store' }
      ]
    };
  }

  private buildCategoryYearlyGrowthResult(rows: readonly CategoryYearlyGrowthItemDto[]): SalesAnalysisLoadResult {
    const totalCurrentAmount = sumBy(rows, (r) => r.currentAmount);
    const totalPreviousAmount = sumBy(rows, (r) => r.previousAmount);
    const totalTargetAmount = sumBy(rows, (r) => r.targetAmount);

    return {
      rows,
      metrics: [
        { label: 'Cari Tutar', value: formatMoney(totalCurrentAmount), icon: 'fa-money-bill-wave', isPrimary: true },
        { label: 'Geçen Yıl Tutar', value: formatMoney(totalPreviousAmount), icon: 'fa-clock-rotate-left' },
        { label: 'Hedef Tutar', value: formatMoney(totalTargetAmount), icon: 'fa-bullseye' },
        { label: 'Kategori Sayısı', value: formatInteger(rows.length), icon: 'fa-layer-group' }
      ]
    };
  }

  private buildCategorySalesDetailedResult(rows: readonly CategorySalesDetailedItemDto[]): SalesAnalysisLoadResult {
    const totalSales = sumBy(rows, (r) => r.salesTotal);
    const totalCost = sumBy(rows, (r) => r.costTotal);
    const totalProfit = sumBy(rows, (r) => r.profitTotal);

    return {
      rows,
      metrics: [
        { label: 'Toplam Satış', value: formatMoney(totalSales), icon: 'fa-money-bill-wave', isPrimary: true },
        { label: 'Toplam Maliyet', value: formatMoney(totalCost), icon: 'fa-coins' },
        { label: 'Toplam Kâr', value: formatMoney(totalProfit), icon: 'fa-arrow-trend-up' },
        { label: 'Ürün Sayısı', value: formatInteger(rows.length), icon: 'fa-boxes-stacked' }
      ]
    };
  }

  private validateRequest(): boolean {
    const startDate = this.startDate().trim();
    const endDate = this.endDate().trim();

    if (!startDate || !endDate) {
      this.rows.set([]);
      this.metrics.set([]);
      this.errorMessage.set('Rapor için başlangıç ve bitiş tarihi seçin.');
      return false;
    }

    if (startDate > endDate) {
      this.rows.set([]);
      this.metrics.set([]);
      this.errorMessage.set('Başlangıç tarihi bitiş tarihinden büyük olamaz.');
      return false;
    }

    if (this.scope() === 'manual' && !this.getManualWarehouseNo()) {
      this.rows.set([]);
      this.metrics.set([]);
      this.errorMessage.set('Manuel şube kapsamında geçerli bir şube numarası girin.');
      return false;
    }

    return true;
  }

  private buildRequest(): SalesAnalysisDateRangeHttpRequest {
    return {
      startDate: this.startDate().trim(),
      endDate: this.endDate().trim(),
      warehouseNo: this.resolveWarehouseNo()
    };
  }

  private resolveWarehouseNo(): number | undefined {
    if (!this.isAdminUser()) {
      return undefined;
    }

    if (this.scope() === 'current') {
      return this.authService.currentUser()?.depoNo ?? undefined;
    }

    if (this.scope() === 'manual') {
      return this.getManualWarehouseNo() ?? undefined;
    }

    return undefined;
  }

  private getManualWarehouseNo(): number | null {
    const parsedValue = Number(this.manualWarehouseNo());

    return Number.isInteger(parsedValue) && parsedValue > 0 ? parsedValue : null;
  }

  private toLocalIsoDate(date: Date): string {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }

  private getToday(): string {
    return this.toLocalIsoDate(new Date());
  }

  private getRelativeDate(dayOffset: number): string {
    const date = new Date();
    date.setDate(date.getDate() + dayOffset);
    return this.toLocalIsoDate(date);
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
      const bodyMessage = body['detail'] ?? body['message'] ?? body['title'];

      if (typeof bodyMessage === 'string' && bodyMessage.trim()) {
        return bodyMessage;
      }
    }

    if (typeof httpError.message === 'string' && httpError.message.trim()) {
      return httpError.message;
    }

    return fallback;
  }
}
