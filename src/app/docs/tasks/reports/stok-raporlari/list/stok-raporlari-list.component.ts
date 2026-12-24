import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnDestroy,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, finalize, map } from 'rxjs';
import type {
  BranchPriceDifferenceHttpRequest,
  BranchPriceDifferenceItemDto,
  BranchSalesReportItemDto,
  CategorySalesAnalysisHttpRequest,
  CategorySalesAnalysisItemDto,
  CategoryStockOnHandHttpRequest,
  CountingComparisonReportHttpRequest,
  CountingComparisonReportItemDto,
  FilteredDateRangeReportHttpRequest,
  MovementInOutComparisonDto,
  ManufacturerSeasonalSalesHttpRequest,
  ManufacturerSeasonalSalesItemDto,
  NotSoldProductReportHttpRequest,
  NotSoldProductReportItemDto,
  ProducerStockOnHandHttpRequest,
  ProductShipmentDistributionDto,
  ProductShipmentDistributionHttpRequest,
  ProductWarehouseStockDto,
  ProductWarehouseStockByPathHttpRequest,
  ProductLookupItemDto,
  ProfitabilityReportHttpRequest,
  ProfitabilityReportItemDto,
  ReportStockCardDetailHttpRequest,
  ReturnBranchReportHttpRequest,
  ReturnBranchReportItemDto,
  StockCardDetailDto,
  StockCategoryOptionDto,
  StockCategoryOptionHttpRequest,
  StockMovementReportHttpRequest,
  StockMovementReportItemDto,
  StockOnHandReportDto,
  StockOnHandReportHttpRequest,
  StockOnHandReportItemDto,
  SupplierStockOnHandHttpRequest,
  WarehouseMissingStockDto,
  WarehouseMissingStockHttpRequest,
  WarehouseZeroStockDto,
  WarehouseZeroStockHttpRequest,
  YearSalesComparisonItemDto,
  BranchOutageAnalysisItemDto,
  LiveStockAndPriceDto,
  LiveStockAndPriceBranchItemDto
} from '@interfaces';

import { formatDateOnly as formatLocalIsoDate } from '../../../../../core/api/furpa-merkez-api.utils';
import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { RaporIslemleriService } from '../../../../../core/api/module-services/rapor-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import {
  buildAllWarehousesPermissionCode,
  currentUserCanUseAllWarehouses,
  formatCurrentWarehouseLabel,
  getCurrentWarehouseNo,
  toPositiveWarehouseNo
} from '../../../core/admin-warehouse.helpers';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import { ApiListTableColumn } from '../../../core/api-list-table/api-list-table.types';
import { getErrorMessage } from '../../../settings/settings-task.helpers';
import { StockReportPeriodComparison } from './stock-report-period-comparison';

type StockReportKey =
  | 'son-stok'
  | 'tedarikci-son-stok'
  | 'kategori-son-stok'
  | 'uretici-son-stok'
  | 'envanter-degeri'
  | 'urun-depo-durum'
  | 'urun-sevk-dagilimi'
  | 'stok-kartlari'
  | 'depoda-var-subede-yok'
  | 'depo-sifir-stok'
  | 'hareketler'
  | 'giris-cikis-karsilastirma'
  | 'satis-sube-detay'
  | 'satis-yil-karsilastirma'
  | 'iadeler-subeler'
  | 'satmayan-urunler'
  | 'karlilik'
  | 'kategori-satis-analizi'
  | 'sube-fiyat-farklari'
  | 'uretici-sezonsal-satis'
  | 'sayim-karsilastirma'
  | 'sube-zayiat-fire-analizi'
  | 'anlik-fiyat-stok';

type StockReportMode = 'snapshot' | 'date-range' | 'count-date' | 'current' | 'year-comparison';
type StockReportScope = 'all' | 'current' | 'manual';

interface StockReportDefinition {
  key: StockReportKey;
  group: string;
  label: string;
  description: string;
  endpoint: string;
  mode: StockReportMode;
  columns: readonly ApiListTableColumn[];
  requiresWarehouse?: boolean;
  primaryLabel?: string;
  primaryPlaceholder?: string;
}

interface StockReportMetric {
  label: string;
  value: string;
}

interface StockReportLoadResult {
  rows: readonly object[];
  metrics: readonly StockReportMetric[];
  note?: string;
}

interface BranchPriceProductGroup {
  key: string;
  priceScopeLabel: string;
  stockCode: string;
  stockName: string;
  rows: readonly BranchPriceDifferenceItemDto[];
  branchCount: number;
  branchPriceLabel: string;
  mainWarehousePriceLabel: string;
  totalDifference: number;
}

const NUMBER_FORMATTER = new Intl.NumberFormat('tr-TR', {
  maximumFractionDigits: 2
});

const INTEGER_FORMATTER = new Intl.NumberFormat('tr-TR', {
  maximumFractionDigits: 0
});

const MONEY_FORMATTER = new Intl.NumberFormat('tr-TR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const PERCENT_FORMATTER = new Intl.NumberFormat('tr-TR', {
  style: 'percent',
  minimumFractionDigits: 0,
  maximumFractionDigits: 1
});

const FILTER_TYPES = [
  { value: 'stock', label: 'Stok' },
  { value: 'category', label: 'Kategori' },
  { value: 'producer', label: 'Uretici' },
  { value: 'supplier', label: 'Tedarikci' },
  { value: 'product-manager', label: 'Satin Almaci' },
  { value: 'model', label: 'Model' }
] as const;

const PROFIT_SCOPES = [
  { value: 'producer', label: 'Uretici' },
  { value: 'supplier', label: 'Tedarikci' },
  { value: 'product-manager', label: 'Satin Almaci' },
  { value: 'category', label: 'Kategori' },
  { value: 'stock', label: 'Stok' }
] as const;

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

function formatNumber(value: unknown): string {
  return NUMBER_FORMATTER.format(toSafeNumber(value));
}

function formatInteger(value: unknown): string {
  return INTEGER_FORMATTER.format(toSafeNumber(value));
}

function formatMoney(value: unknown): string {
  return `${MONEY_FORMATTER.format(toSafeNumber(value))} TL`;
}

function formatPercent(value: unknown): string {
  return PERCENT_FORMATTER.format(toSafeNumber(value));
}

function formatMoneyRange(values: readonly (number | null | undefined)[]): string {
  const normalizedValues = [...new Set(values.map(toSafeNumber))].sort((left, right) => left - right);

  if (!normalizedValues.length) {
    return formatMoney(0);
  }

  if (normalizedValues.length === 1) {
    return formatMoney(normalizedValues[0]);
  }

  return `${formatMoney(normalizedValues[0])} - ${formatMoney(normalizedValues[normalizedValues.length - 1])}`;
}

function formatDateOnly(value: string | null | undefined): string {
  const textValue = value?.trim() ?? '';
  return textValue.includes('T') ? textValue.split('T')[0] ?? textValue : textValue || '-';
}

function formatWarehouse(row: {
  warehouseName?: string | null;
  warehouseNo?: number | null;
  branchName?: string | null;
  branchNo?: number | null;
}): string {
  const name = row.warehouseName?.trim() || row.branchName?.trim() || '';
  const no = row.warehouseNo ?? row.branchNo;

  if (name && Number.isFinite(no)) {
    return `${name} (${no})`;
  }

  if (name) {
    return name;
  }

  return Number.isFinite(no) ? `Depo ${no}` : '-';
}

function formatStock(row: { stockCode?: string | null; stockName?: string | null; name?: string | null }): string {
  const name = row.stockName?.trim() || row.name?.trim() || '';
  const code = row.stockCode?.trim() || '';

  if (name && code) {
    return `${name} (${code})`;
  }

  return name || code || '-';
}

function formatPair(label: string, value: string | number | null | undefined): string {
  const textValue = `${value ?? ''}`.trim();
  return textValue ? `${label}: ${textValue}` : '';
}

function formatClassification(row: {
  producerName?: string | null;
  producerCode?: string | null;
  productManagerName?: string | null;
  productManagerCode?: string | null;
  modelName?: string | null;
  modelCode?: string | null;
  supplierName?: string | null;
  supplierCode?: string | null;
  categoryName?: string | null;
  categoryCode?: string | null;
}): string {
  const parts = [
    row.producerName || row.producerCode ? `Uretici: ${row.producerName || row.producerCode}` : '',
    row.productManagerName || row.productManagerCode
      ? `Satin: ${row.productManagerName || row.productManagerCode}`
      : '',
    row.modelName || row.modelCode ? `Model: ${row.modelName || row.modelCode}` : '',
    row.supplierName || row.supplierCode ? `Ted: ${row.supplierName || row.supplierCode}` : '',
    row.categoryName || row.categoryCode ? `Kat: ${row.categoryName || row.categoryCode}` : ''
  ].filter((value): value is string => Boolean(value));

  return parts.join(' / ') || '-';
}

function formatDocument(row: {
  documentSerie?: string | null;
  documentOrderNo?: number | null;
  documentNo?: string | null;
}): string {
  const serieOrder = [row.documentSerie, row.documentOrderNo].filter(Boolean).join(' / ');
  const documentNo = row.documentNo?.trim() ?? '';

  if (serieOrder && documentNo && documentNo !== serieOrder) {
    return `${serieOrder} - ${documentNo}`;
  }

  return serieOrder || documentNo || '-';
}

function formatWarehouseFlow(row: {
  inputWarehouseNo?: number | null;
  outputWarehouseNo?: number | null;
}): string {
  const input = formatPair('Giris', row.inputWarehouseNo);
  const output = formatPair('Cikis', row.outputWarehouseNo);

  return [input, output].filter(Boolean).join(' / ') || '-';
}

function formatStockCardUnits(row: StockCardDetailDto): string {
  return [row.unit1Name, row.unit2Name, row.unit3Name, row.unit4Name]
    .map((unit) => unit?.trim())
    .filter((unit): unit is string => Boolean(unit))
    .join(' / ') || '-';
}

function formatStockCardCodes(row: StockCardDetailDto): string {
  return [
    formatPair('Marka', row.brandCode),
    formatPair('Uretici', row.manufacturerCode),
    formatPair('Rayon', row.rayonCode),
    formatPair('Raf', row.shelfCode)
  ].filter(Boolean).join(' / ') || '-';
}

function formatStockCardFlags(row: StockCardDetailDto): string {
  const flags = [
    row.salesStopped ? 'Satis kapali' : '',
    row.orderStopped ? 'Siparis kapali' : '',
    row.receivingStopped ? 'Kabul kapali' : '',
    row.discountDisabled ? 'Iskonto kapali' : ''
  ].filter((value): value is string => Boolean(value));

  return flags.join(' / ') || 'Acik';
}

function formatCategoryOption(option: StockCategoryOptionDto): string {
  const name = option.categoryName?.trim() || '';
  const code = option.categoryCode?.trim() || '';
  const count = Number.isFinite(option.productCount) ? ` - ${formatInteger(option.productCount)} urun` : '';

  if (name && code) {
    return `${name} (${code})${count}`;
  }

  return `${name || code || 'Kategori'}${count}`;
}

function sumBy<Row>(rows: readonly Row[], selector: (row: Row) => unknown): number {
  return rows.reduce((total, row) => total + toSafeNumber(selector(row)), 0);
}

const ON_HAND_COLUMNS: readonly ApiListTableColumn<StockOnHandReportItemDto>[] = [
  { key: 'stockName', label: 'Stok', resolveValue: (row) => formatStock(row) },
  { key: 'barcode', label: 'Barkod' },
  { key: 'warehouseName', label: 'Depo', resolveValue: (row) => formatWarehouse(row) },
  { key: 'unitName', label: 'Birim' },
  { key: 'quantity', label: 'Miktar', tableAlign: 'right', resolveValue: (row) => formatNumber(row.quantity) },
  { key: 'salesPrice', label: 'Satış', tableAlign: 'right', resolveValue: (row) => formatMoney(row.salesPrice) },
  {
    key: 'salesValue',
    label: 'Değer',
    tableAlign: 'right',
    resolveValue: (row) => formatMoney(row.salesValue ?? row.totalSalesValue)
  },
  {
    key: 'supplierName',
    label: 'Tedarikçi',
    resolveValue: (row) => row.supplierName || row.supplierCode || '-'
  },
  {
    key: 'categoryName',
    label: 'Kategori',
    resolveValue: (row) => row.categoryName || row.categoryCode || '-'
  },
  {
    key: 'producerName',
    label: 'Sınıf',
    resolveValue: (row) => formatClassification(row)
  },
  {
    key: 'returnedQuantity',
    label: 'İade',
    tableAlign: 'right',
    resolveValue: (row) =>
      `${formatNumber(row.returnedQuantity)} / ${formatInteger(row.returnedCount)} belge`
  }
];

const PRODUCT_WAREHOUSE_COLUMNS: readonly ApiListTableColumn<ProductWarehouseStockDto>[] = [
  { key: 'warehouseName', label: 'Depo', resolveValue: (row) => formatWarehouse(row) },
  { key: 'stockName', label: 'Stok', resolveValue: (row) => formatStock(row) },
  { key: 'barcode', label: 'Barkod' },
  { key: 'unitName', label: 'Birim' },
  { key: 'quantity', label: 'Miktar', tableAlign: 'right', resolveValue: (row) => formatNumber(row.quantity) },
  { key: 'salesPrice', label: 'Satış', tableAlign: 'right', resolveValue: (row) => formatMoney(row.salesPrice) },
  { key: 'salesValue', label: 'Değer', tableAlign: 'right', resolveValue: (row) => formatMoney(row.salesValue) },
  { key: 'lastMovementDate', label: 'Son Hareket', resolveValue: (row) => formatDateOnly(row.lastMovementDate) }
];

const PRODUCT_SHIPMENT_DISTRIBUTION_COLUMNS: readonly ApiListTableColumn<ProductShipmentDistributionDto>[] = [
  {
    key: 'targetWarehouseName',
    label: 'Hedef Depo',
    resolveValue: (row) =>
      formatWarehouse({
        warehouseName: row.targetWarehouseName || row.warehouseName || row.branchName,
        warehouseNo: row.targetWarehouseNo ?? row.warehouseNo ?? row.branchNo
      })
  },
  {
    key: 'sourceWarehouseName',
    label: 'Kaynak',
    resolveValue: (row) =>
      formatWarehouse({
        warehouseName: row.sourceWarehouseName,
        warehouseNo: row.sourceWarehouseNo
      })
  },
  { key: 'stockName', label: 'Stok', resolveValue: (row) => formatStock(row) },
  { key: 'barcode', label: 'Barkod' },
  { key: 'unitName', label: 'Birim' },
  {
    key: 'shipmentQuantity',
    label: 'Sevk Miktarı',
    tableAlign: 'right',
    resolveValue: (row) =>
      formatNumber(row.shipmentQuantity ?? row.shippedQuantity ?? row.totalQuantity ?? row.quantity)
  },
  { key: 'documentCount', label: 'Belge', tableAlign: 'right', resolveValue: (row) => formatInteger(row.documentCount) },
  { key: 'lineCount', label: 'Satır', tableAlign: 'right', resolveValue: (row) => formatInteger(row.lineCount) },
  { key: 'salesValue', label: 'Değer', tableAlign: 'right', resolveValue: (row) => formatMoney(row.salesValue) },
  { key: 'shipmentDate', label: 'Sevk Tarihi', resolveValue: (row) => formatDateOnly(row.shipmentDate) }
];

const STOCK_CARD_COLUMNS: readonly ApiListTableColumn<StockCardDetailDto>[] = [
  { key: 'stockCode', label: 'Stok Kodu' },
  { key: 'name', label: 'Stok Adı' },
  { key: 'shortName', label: 'Kısa Ad' },
  { key: 'supplierCode', label: 'Tedarikçi' },
  { key: 'categoryCode', label: 'Kategori' },
  { key: 'mainGroupCode', label: 'Ana Grup' },
  { key: 'subGroupCode', label: 'Alt Grup' },
  { key: 'unit1Name', label: 'Birimler', resolveValue: (row) => formatStockCardUnits(row) },
  { key: 'brandCode', label: 'Kodlar', resolveValue: (row) => formatStockCardCodes(row) },
  {
    key: 'retailTaxPointer',
    label: 'Vergi',
    resolveValue: (row) =>
      `${formatPair('Per', row.retailTaxPointer)} / ${formatPair('Top', row.wholesaleTaxPointer)}`
  },
  { key: 'salesStopped', label: 'Kısıt', resolveValue: (row) => formatStockCardFlags(row) },
  { key: 'lastUpdatedAt', label: 'Güncelleme', resolveValue: (row) => formatDateOnly(row.lastUpdatedAt) },
  {
    key: 'isPassive',
    label: 'Durum',
    type: 'status',
    resolveValue: (row) => (row.isPassive ? 'Pasif' : 'Aktif')
  }
];

const MISSING_STOCK_COLUMNS: readonly ApiListTableColumn<WarehouseMissingStockDto>[] = [
  { key: 'stockName', label: 'Stok', resolveValue: (row) => formatStock(row) },
  { key: 'barcode', label: 'Barkod' },
  {
    key: 'sourceWarehouseName',
    label: 'Kaynak',
    resolveValue: (row) =>
      formatWarehouse({ warehouseName: row.sourceWarehouseName, warehouseNo: row.sourceWarehouseNo })
  },
  {
    key: 'targetWarehouseName',
    label: 'Hedef',
    resolveValue: (row) =>
      formatWarehouse({ warehouseName: row.targetWarehouseName, warehouseNo: row.targetWarehouseNo })
  },
  { key: 'sourceQuantity', label: 'Kaynak Miktar', tableAlign: 'right', resolveValue: (row) => formatNumber(row.sourceQuantity) },
  { key: 'targetQuantity', label: 'Hedef Miktar', tableAlign: 'right', resolveValue: (row) => formatNumber(row.targetQuantity) },
  { key: 'salesPrice', label: 'Satış', tableAlign: 'right', resolveValue: (row) => formatMoney(row.salesPrice) },
  { key: 'salesValue', label: 'Değer', tableAlign: 'right', resolveValue: (row) => formatMoney(row.salesValue) },
  { key: 'modelName', label: 'Model', resolveValue: (row) => row.modelName || row.modelCode || '-' }
];

const ZERO_STOCK_COLUMNS: readonly ApiListTableColumn<WarehouseZeroStockDto>[] = [
  { key: 'warehouseName', label: 'Depo', resolveValue: (row) => formatWarehouse(row) },
  { key: 'stockName', label: 'Stok', resolveValue: (row) => formatStock(row) },
  { key: 'barcode', label: 'Barkod' },
  { key: 'unitName', label: 'Birim' },
  { key: 'salesPrice', label: 'Satış', tableAlign: 'right', resolveValue: (row) => formatMoney(row.salesPrice) },
  { key: 'modelName', label: 'Model', resolveValue: (row) => row.modelName || row.modelCode || '-' },
  { key: 'lastMovementDate', label: 'Son Hareket', resolveValue: (row) => formatDateOnly(row.lastMovementDate) }
];

const MOVEMENT_COLUMNS: readonly ApiListTableColumn<StockMovementReportItemDto>[] = [
  { key: 'movementDate', label: 'Hareket', type: 'date' },
  { key: 'documentDate', label: 'Belge', type: 'date' },
  {
    key: 'documentSerie',
    label: 'Evrak',
    resolveValue: (row) => formatDocument(row)
  },
  { key: 'warehouseName', label: 'Depo', resolveValue: (row) => formatWarehouse(row) },
  { key: 'stockName', label: 'Stok', resolveValue: (row) => formatStock(row) },
  { key: 'customerName', label: 'Cari', resolveValue: (row) => row.customerName || row.customerCode || '-' },
  { key: 'inputWarehouseNo', label: 'Depo Akış', resolveValue: (row) => formatWarehouseFlow(row) },
  { key: 'movementName', label: 'Hareket Tipi', resolveValue: (row) => row.movementName || row.movementType || '-' },
  { key: 'quantity', label: 'Miktar', tableAlign: 'right', resolveValue: (row) => formatNumber(row.quantity) },
  { key: 'amount', label: 'Tutar', tableAlign: 'right', resolveValue: (row) => formatMoney(row.amount) }
];

const IN_OUT_COLUMNS: readonly ApiListTableColumn<MovementInOutComparisonDto>[] = [
  { key: 'warehouseName', label: 'Depo', resolveValue: (row) => formatWarehouse(row) },
  { key: 'stockName', label: 'Stok', resolveValue: (row) => formatStock(row) },
  { key: 'inputQuantity', label: 'Giriş', tableAlign: 'right', resolveValue: (row) => formatNumber(row.inputQuantity) },
  { key: 'outputQuantity', label: 'Çıkış', tableAlign: 'right', resolveValue: (row) => formatNumber(row.outputQuantity) },
  { key: 'netQuantity', label: 'Net', tableAlign: 'right', resolveValue: (row) => formatNumber(row.netQuantity) },
  { key: 'inputAmount', label: 'Giriş Tutar', tableAlign: 'right', resolveValue: (row) => formatMoney(row.inputAmount) },
  { key: 'outputAmount', label: 'Çıkış Tutar', tableAlign: 'right', resolveValue: (row) => formatMoney(row.outputAmount) },
  { key: 'netAmount', label: 'Net Tutar', tableAlign: 'right', resolveValue: (row) => formatMoney(row.netAmount) }
];

const BRANCH_SALES_COLUMNS: readonly ApiListTableColumn<BranchSalesReportItemDto>[] = [
  { key: 'warehouseName', label: 'Depo', resolveValue: (row) => formatWarehouse(row) },
  { key: 'stockName', label: 'Stok', resolveValue: (row) => formatStock(row) },
  { key: 'barcode', label: 'Barkod' },
  { key: 'quantity', label: 'Miktar', tableAlign: 'right', resolveValue: (row) => formatNumber(row.quantity) },
  { key: 'netSalesAmount', label: 'Net Satış', tableAlign: 'right', resolveValue: (row) => formatMoney(row.netSalesAmount) },
  { key: 'grossSalesAmount', label: 'Brüt Satış', tableAlign: 'right', resolveValue: (row) => formatMoney(row.grossSalesAmount) },
  { key: 'receiptCount', label: 'Fiş', tableAlign: 'right', resolveValue: (row) => formatInteger(row.receiptCount) }
];

const YEAR_SALES_COLUMNS: readonly ApiListTableColumn<YearSalesComparisonItemDto>[] = [
  { key: 'stockName', label: 'Kırılım', resolveValue: (row) => formatStock(row) },
  { key: 'currentQuantity', label: '1. Dönem Miktar', tableAlign: 'right', resolveValue: (row) => formatNumber(row.currentQuantity) },
  { key: 'previousQuantity', label: '2. Dönem Miktar', tableAlign: 'right', resolveValue: (row) => formatNumber(row.previousQuantity) },
  { key: 'quantityDifference', label: 'Miktar Fark', tableAlign: 'right', resolveValue: (row) => formatNumber(row.quantityDifference) },
  { key: 'currentAmount', label: '1. Dönem', tableAlign: 'right', resolveValue: (row) => formatMoney(row.currentAmount) },
  { key: 'previousAmount', label: '2. Dönem', tableAlign: 'right', resolveValue: (row) => formatMoney(row.previousAmount) },
  { key: 'amountDifference', label: 'Tutar Fark', tableAlign: 'right', resolveValue: (row) => formatMoney(row.amountDifference) },
  { key: 'amountChangePercent', label: 'Değişim', tableAlign: 'right', resolveValue: (row) => `%${formatNumber(row.amountChangePercent)}` }
];

const RETURN_COLUMNS: readonly ApiListTableColumn<ReturnBranchReportItemDto>[] = [
  { key: 'warehouseName', label: 'Depo', resolveValue: (row) => formatWarehouse(row) },
  { key: 'stockName', label: 'Stok', resolveValue: (row) => formatStock(row) },
  { key: 'customerName', label: 'Cari', resolveValue: (row) => row.customerName || row.customerCode || '-' },
  { key: 'quantity', label: 'İade Miktar', tableAlign: 'right', resolveValue: (row) => formatNumber(row.quantity) },
  { key: 'amount', label: 'İade Tutar', tableAlign: 'right', resolveValue: (row) => formatMoney(row.amount) },
  { key: 'documentCount', label: 'Belge', tableAlign: 'right', resolveValue: (row) => formatInteger(row.documentCount) }
];

const NOT_SOLD_COLUMNS: readonly ApiListTableColumn<NotSoldProductReportItemDto>[] = [
  { key: 'warehouseName', label: 'Depo', resolveValue: (row) => formatWarehouse(row) },
  { key: 'stockName', label: 'Stok', resolveValue: (row) => formatStock(row) },
  { key: 'barcode', label: 'Barkod' },
  {
    key: 'productManagerName',
    label: 'Satın Almacı',
    resolveValue: (row) => row.productManagerName || row.productManagerCode || '-'
  },
  { key: 'quantity', label: 'Stok', tableAlign: 'right', resolveValue: (row) => formatNumber(row.currentStock ?? row.quantity) },
  { key: 'salesPrice', label: 'Satış', tableAlign: 'right', resolveValue: (row) => formatMoney(row.salesPrice) },
  { key: 'salesValue', label: 'Değer', tableAlign: 'right', resolveValue: (row) => formatMoney(row.salesValue) },
  { key: 'lastSaleDate', label: 'Son Satış', resolveValue: (row) => formatDateOnly(row.lastSaleDate) }
];

const PROFITABILITY_COLUMNS: readonly ApiListTableColumn<ProfitabilityReportItemDto>[] = [
  { key: 'groupName', label: 'Kirilim', resolveValue: (row) => row.groupName || row.groupCode || '-' },
  { key: 'salesQuantity', label: 'Miktar', tableAlign: 'right', resolveValue: (row) => formatNumber(row.salesQuantity) },
  { key: 'salesAmount', label: 'Net Satis', tableAlign: 'right', resolveValue: (row) => formatMoney(row.salesAmount) },
  { key: 'costAmount', label: 'Maliyet', tableAlign: 'right', resolveValue: (row) => formatMoney(row.costAmount) },
  { key: 'profitAmount', label: 'Kar Tutari', tableAlign: 'right', resolveValue: (row) => formatMoney(row.profitAmount) },
  { key: 'profitPercent', label: 'Kar %', tableAlign: 'right', resolveValue: (row) => formatPercent(row.profitPercent) }
];

const CATEGORY_SALES_COLUMNS: readonly ApiListTableColumn<CategorySalesAnalysisItemDto>[] = [
  { key: 'stockName', label: 'Urun', resolveValue: (row) => formatStock(row) },
  { key: 'categoryName', label: 'Kategori', resolveValue: (row) => row.categoryName || row.categoryCode || '-' },
  { key: 'manufacturerName', label: 'Uretici', resolveValue: (row) => row.manufacturerName || row.manufacturerCode || '-' },
  { key: 'supplierCode', label: 'Tedarikci / Marka' },
  { key: 'quantity', label: 'Miktar', tableAlign: 'right', resolveValue: (row) => formatNumber(row.quantity) },
  { key: 'totalAmount', label: 'Ciro (KDV Dahil)', tableAlign: 'right', resolveValue: (row) => formatMoney(row.totalAmount) }
];

const PRICE_DIFFERENCE_COLUMNS: readonly ApiListTableColumn<BranchPriceDifferenceItemDto>[] = [
  { key: 'warehouseName', label: 'Sube', resolveValue: (row) => formatWarehouse(row) },
  { key: 'stockName', label: 'Urun', resolveValue: (row) => formatStock(row) },
  { key: 'branchPrice', label: 'Sube Fiyati', tableAlign: 'right', resolveValue: (row) => formatMoney(row.branchPrice) },
  { key: 'mainWarehousePrice', label: 'Merkez Fiyati', tableAlign: 'right', resolveValue: (row) => formatMoney(row.mainWarehousePrice) },
  { key: 'differenceAmount', label: 'Fark Tutari', tableAlign: 'right', resolveValue: (row) => formatMoney(row.differenceAmount) },
  { key: 'differencePercent', label: 'Fark %', tableAlign: 'right', resolveValue: (row) => formatPercent(row.differencePercent) }
];

const SEASONAL_SALES_COLUMNS: readonly ApiListTableColumn<ManufacturerSeasonalSalesItemDto>[] = [
  { key: 'stockName', label: 'Urun', resolveValue: (row) => formatStock(row) },
  { key: 'manufacturerName', label: 'Uretici', resolveValue: (row) => row.manufacturerName || row.manufacturerCode || '-' },
  { key: 'monthName', label: 'Ay', tableAlign: 'center' },
  { key: 'pastAmount', label: 'Gecmis Yil', tableAlign: 'right', resolveValue: (row) => formatMoney(row.pastAmount) },
  { key: 'presentAmount', label: 'Guncel Yil', tableAlign: 'right', resolveValue: (row) => formatMoney(row.presentAmount) },
  { key: 'differenceAmount', label: 'Fark Tutari', tableAlign: 'right', resolveValue: (row) => formatMoney(row.differenceAmount) },
  { key: 'changePercent', label: 'Degisim %', tableAlign: 'right', resolveValue: (row) => formatPercent(row.changePercent) }
];

const COUNTING_COLUMNS: readonly ApiListTableColumn<CountingComparisonReportItemDto>[] = [
  { key: 'warehouseName', label: 'Depo / Şube', resolveValue: (row) => formatWarehouse(row) },
  { key: 'documentNo', label: 'Evrak No', resolveValue: (row) => row.documentNo ? `#${row.documentNo}` : '-' },
  { key: 'stockName', label: 'Stok', resolveValue: (row) => formatStock(row) },
  { key: 'barcode', label: 'Barkod', resolveValue: (row) => row.barcode || '-' },
  { key: 'unitName', label: 'Birim', resolveValue: (row) => row.unitName || '-' },
  { key: 'countQuantity', label: 'Sayım', tableAlign: 'right', resolveValue: (row) => formatNumber(row.countQuantity ?? row.countedQuantity) },
  { key: 'systemQuantity', label: 'Sistem', tableAlign: 'right', resolveValue: (row) => formatNumber(row.systemQuantity) },
  { key: 'differenceQuantity', label: 'Fark', tableAlign: 'right', resolveValue: (row) => formatNumber(row.differenceQuantity) },
  { key: 'salesPrice', label: 'Satış Fiyatı', tableAlign: 'right', resolveValue: (row) => formatMoney(row.salesPrice) },
  { key: 'differenceSalesValue', label: 'Fark Tutarı', tableAlign: 'right', resolveValue: (row) => formatMoney(row.differenceSalesValue ?? row.differenceValue) }
];

const BRANCH_OUTAGE_COLUMNS: readonly ApiListTableColumn<BranchOutageAnalysisItemDto>[] = [
  { key: 'regionCode', label: 'Bölge', resolveValue: (row) => row.regionCode || '-' },
  { key: 'branchName', label: 'Şube', resolveValue: (row) => row.branchName || '-' },
  { key: 'outageTotal', label: 'Zayiat Tutarı', tableAlign: 'right', resolveValue: (row) => formatMoney(row.outageTotal) },
  { key: 'giroTotal', label: 'Şube Cirosu', tableAlign: 'right', resolveValue: (row) => formatMoney(row.giroTotal) },
  { key: 'ratioPercent', label: 'Zayiat Oranı %', tableAlign: 'right', resolveValue: (row) => `%${toSafeNumber(row.ratioPercent).toFixed(2)}` },
  { key: 'greenGrocerSaleGiro', label: 'Manav Cirosu', tableAlign: 'right', resolveValue: (row) => formatMoney(row.greenGrocerSaleGiro) },
  { key: 'greenGrocerRatioPercent', label: 'Manav Ciro Oranı %', tableAlign: 'right', resolveValue: (row) => `%${toSafeNumber(row.greenGrocerRatioPercent).toFixed(2)}` }
];

const LIVE_STOCK_PRICE_COLUMNS: readonly ApiListTableColumn<LiveStockAndPriceBranchItemDto>[] = [
  { key: 'branchName', label: 'Sube', resolveValue: (row) => formatWarehouse(row) },
  { key: 'currentQuantity', label: 'Eldeki Stok', tableAlign: 'right', resolveValue: (row) => formatNumber(row.currentQuantity) },
  { key: 'salesPrice', label: 'Satis Fiyati', tableAlign: 'right', resolveValue: (row) => formatMoney(row.salesPrice) },
  { key: 'latestPurchasePrice', label: 'Son Alis Fiyati', tableAlign: 'right', resolveValue: (row) => formatMoney(row.latestPurchasePrice) }
];

const REPORT_DEFINITIONS: readonly StockReportDefinition[] = [
  {
    key: 'son-stok',
    group: 'Stok',
    label: 'Son Stok',
    description: 'Secili depo icin anlik stok miktari ve satis degeri.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/son-stok',
    mode: 'snapshot',
    columns: ON_HAND_COLUMNS,
    requiresWarehouse: true
  },
  {
    key: 'tedarikci-son-stok',
    group: 'Stok',
    label: 'Tedarikci Son Stok',
    description: 'Tedarikci kodu ile filtrelenen depo stok durumu.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/tedarikci-son-stok',
    mode: 'snapshot',
    columns: ON_HAND_COLUMNS,
    requiresWarehouse: true,
    primaryLabel: 'Tedarikci Kodu',
    primaryPlaceholder: '120.01.03106'
  },
  {
    key: 'kategori-son-stok',
    group: 'Stok',
    label: 'Kategori Son Stok',
    description: 'Kategori kodu bazli depo stok durumu.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/kategori-son-stok',
    mode: 'snapshot',
    columns: ON_HAND_COLUMNS,
    requiresWarehouse: true,
    primaryLabel: 'Kategori Kodu',
    primaryPlaceholder: 'Kategori kodu'
  },
  {
    key: 'uretici-son-stok',
    group: 'Stok',
    label: 'Uretici Son Stok',
    description: 'Uretici kodu ile filtrelenen depo stok durumu.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/uretici-son-stok',
    mode: 'snapshot',
    columns: ON_HAND_COLUMNS,
    requiresWarehouse: true,
    primaryLabel: 'Uretici Kodu',
    primaryPlaceholder: 'Uretici kodu'
  },
  {
    key: 'envanter-degeri',
    group: 'Stok',
    label: 'Envanter Degeri',
    description: 'Son stok modelini deger odakli ozetlerle getirir.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/envanter-degeri',
    mode: 'snapshot',
    columns: ON_HAND_COLUMNS,
    requiresWarehouse: true
  },
  {
    key: 'urun-depo-durum',
    group: 'Stok',
    label: 'Urun Depo Durum',
    description: 'Tek urunun depolar/subeler bazindaki miktar ve satis degeri.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/urun-depo-durum',
    mode: 'snapshot',
    columns: PRODUCT_WAREHOUSE_COLUMNS,
    primaryLabel: 'Stok Kodu / Barkod',
    primaryPlaceholder: '015550 veya barkod'
  },
  {
    key: 'urun-sevk-dagilimi',
    group: 'Depo',
    label: 'Urun Sevk Dagilimi',
    description: 'Secili kaynak deponun urun veya hedef depo bazli sevk dagilimi.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/urun-sevk-dagilimi',
    mode: 'snapshot',
    columns: PRODUCT_SHIPMENT_DISTRIBUTION_COLUMNS,
    requiresWarehouse: true,
    primaryLabel: 'Stok Kodu / Barkod (Opsiyonel)',
    primaryPlaceholder: 'Bos birakilirsa tum urunler'
  },
  {
    key: 'stok-kartlari',
    group: 'Kart',
    label: 'Stok Kartlari',
    description: 'Stok kartlarini kod, barkod, ad, tedarikci ve satin almaci ile listeler.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/stok-kartlari',
    mode: 'snapshot',
    columns: STOCK_CARD_COLUMNS,
    primaryLabel: 'Stok Kodu',
    primaryPlaceholder: 'Opsiyonel stok kodu'
  },
  {
    key: 'depoda-var-subede-yok',
    group: 'Depo',
    label: 'Depoda Var Subede Yok',
    description: 'Kaynak depoda mevcut, hedef subede bulunmayan urunleri gosterir.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/depoda-var-subede-yok',
    mode: 'snapshot',
    columns: MISSING_STOCK_COLUMNS,
    primaryLabel: 'Arama',
    primaryPlaceholder: 'Urun adi veya kod'
  },
  {
    key: 'depo-sifir-stok',
    group: 'Depo',
    label: 'Depo Sifir Stok',
    description: 'Secili depoda sistem miktari sifir olan urunler.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/depo-sifir-stok',
    mode: 'snapshot',
    columns: ZERO_STOCK_COLUMNS,
    requiresWarehouse: true
  },
  {
    key: 'hareketler',
    group: 'Hareket',
    label: 'Hareketler',
    description: 'Stok hareketlerini tarih araligi ve stok kodu ile listeler.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/hareketler',
    mode: 'date-range',
    columns: MOVEMENT_COLUMNS,
    primaryLabel: 'Stok Kodu',
    primaryPlaceholder: 'Opsiyonel stok kodu'
  },
  {
    key: 'giris-cikis-karsilastirma',
    group: 'Hareket',
    label: 'Giris Cikis',
    description: 'Giris/cikis miktar ve tutarlarini filtre kirilimiyle karsilastirir.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/giris-cikis-karsilastirma',
    mode: 'date-range',
    columns: IN_OUT_COLUMNS
  },
  {
    key: 'satis-sube-detay',
    group: 'Satis',
    label: 'Sube Satis',
    description: 'Satislari sube, stok ve tutar kirilimlariyla listeler.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/satislar/sube-detay',
    mode: 'date-range',
    columns: BRANCH_SALES_COLUMNS
  },
  {
    key: 'satis-yil-karsilastirma',
    group: 'Satis',
    label: 'Dönem Karşılaştırma',
    description: 'İki dönemin satış ve iadelerini ürün veya kategori kırılımında karşılaştırır.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/satislar/yil-karsilastirma',
    mode: 'date-range',
    columns: YEAR_SALES_COLUMNS
  },
  {
    key: 'iadeler-subeler',
    group: 'Iade',
    label: 'Sube Iadeleri',
    description: 'Zorunlu stok kodu ile sube iade hareketlerini getirir.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/iadeler/subeler',
    mode: 'date-range',
    columns: RETURN_COLUMNS,
    primaryLabel: 'Stok Kodu',
    primaryPlaceholder: 'Zorunlu stok kodu'
  },
  {
    key: 'satmayan-urunler',
    group: 'Satis',
    label: 'Satmayan Urunler',
    description: 'Secili aralikta satisi olmayan urunleri listeler.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/satislar/satmayan-urunler',
    mode: 'date-range',
    columns: NOT_SOLD_COLUMNS,
    primaryLabel: 'Satin Almaci Kodu',
    primaryPlaceholder: 'Opsiyonel kod'
  },
  {
    key: 'kategori-satis-analizi',
    group: 'Satis',
    label: 'Kategori Analizi',
    description: 'Kategori ve alt kategoriler icin iade dusulmus miktar ve KDV dahil net ciro.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/kategori-satis-analizi',
    mode: 'date-range',
    columns: CATEGORY_SALES_COLUMNS
  },
  {
    key: 'sube-fiyat-farklari',
    group: 'Fiyat',
    label: 'Sube Fiyat Farki',
    description: 'Ayni fiyat listesi, birim ve odeme planinda sube ile merkez fiyatini karsilastirir.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/sube-fiyat-farklari',
    mode: 'current',
    columns: PRICE_DIFFERENCE_COLUMNS
  },
  {
    key: 'uretici-sezonsal-satis',
    group: 'Satis',
    label: 'Uretici Sezon',
    description: 'Uretici urunlerini iki yil icin aylik net satis tutariyla karsilastirir.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/uretici-sezonsal-satis',
    mode: 'year-comparison',
    columns: SEASONAL_SALES_COLUMNS,
    primaryLabel: 'Uretici Kodu',
    primaryPlaceholder: 'Uretici kodu (Zorunlu)'
  },
  {
    key: 'karlilik',
    group: 'Satis',
    label: 'Karlilik',
    description: 'Uretici, tedarikci, satin almaci, kategori veya stok bazli karlilik.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/karlilik',
    mode: 'date-range',
    columns: PROFITABILITY_COLUMNS,
    primaryLabel: 'Filtre Degeri',
    primaryPlaceholder: 'Opsiyonel kod/deger'
  },
  {
    key: 'sayim-karsilastirma',
    group: 'Sayim',
    label: 'Sayim Karsilastirma',
    description: 'Sayim gunu icin sistem ve sayim miktari farklarini gosterir.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/sayim-karsilastirma',
    mode: 'count-date',
    columns: COUNTING_COLUMNS,
    requiresWarehouse: true
  },
  {
    key: 'sube-zayiat-fire-analizi',
    group: 'Zayiat & Fire',
    label: 'Şube Fire & Zayiat',
    description: 'Şube ve bölge bazında zayi, bozulma, fire ve masraf çıkış toplamları ile ciroya oranları.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/sube-zayiat-fire-analizi',
    mode: 'date-range',
    columns: BRANCH_OUTAGE_COLUMNS
  },
  {
    key: 'anlik-fiyat-stok',
    group: 'Stok',
    label: 'Anlık Fiyat & Şube Stok',
    description: 'Barkod veya stok kodu ile tüm şubelerdeki güncel miktar, satış ve alış fiyatı.',
    endpoint: '/api/rapor-islemleri/stok-raporlari/anlik-fiyat-stok',
    mode: 'current',
    columns: LIVE_STOCK_PRICE_COLUMNS,
    primaryLabel: 'Barkod / Stok Kodu',
    primaryPlaceholder: 'Barkod veya stok kodu okutun...'
  }
];

@Component({
  selector: 'app-stok-raporlari-list',
  standalone: true,
  imports: [CommonModule, ApiListTableComponent],
  templateUrl: './stok-raporlari-list.component.html',
  styleUrl: './stok-raporlari-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StokRaporlariListComponent implements OnDestroy {
  protected readonly page: DocsContentPage = DOCS_PAGES['stok-raporlari'];
  protected readonly reportDefinitions = REPORT_DEFINITIONS;
  protected readonly filterTypes = FILTER_TYPES;
  protected readonly profitScopes = PROFIT_SCOPES;
  protected readonly selectedReport = signal<StockReportKey>('son-stok');
  protected readonly startDate = signal(this.getRelativeDate(-6));
  protected readonly endDate = signal(this.getToday());
  protected readonly comparison = new StockReportPeriodComparison(() => this.clearLoadedResult());
  protected readonly reportDate = signal(this.getToday());
  protected readonly countDate = signal(this.getToday());
  protected readonly pastYear = signal(new Date().getFullYear() - 1);
  protected readonly presentYear = signal(new Date().getFullYear());
  protected readonly scope = signal<StockReportScope>('current');
  protected readonly manualWarehouseNo = signal('');
  protected readonly sourceWarehouseNo = signal('');
  protected readonly targetWarehouseNo = signal('');
  protected readonly primaryCode = signal('');
  protected readonly categoryCode = signal('');
  protected readonly searchText = signal('');
  protected readonly modelCode = signal('');
  protected readonly filterType = signal<(typeof FILTER_TYPES)[number]['value']>('stock');
  protected readonly profitScope = signal<(typeof PROFIT_SCOPES)[number]['value']>('producer');
  protected readonly onlyWithStock = signal(true);
  protected readonly includeDls = signal(false);
  protected readonly take = signal(250);
  protected readonly rows = signal<readonly object[]>([]);
  protected readonly sortField = signal<string>('');
  protected readonly sortDirection = signal<'asc' | 'desc'>('desc');
  protected readonly priceGroupSortKey = signal<'name' | 'code' | 'difference' | 'branchCount'>('name');
  protected readonly priceGroupSortDir = signal<'asc' | 'desc'>('asc');
  protected readonly sortedRows = computed<readonly object[]>(() => {
    const list = [...this.rows()];
    const field = this.sortField();
    const dir = this.sortDirection();
    if (!field || list.length === 0) return list;
    return list.sort((a, b) => {
      const aVal = (a as Record<string, unknown>)[field];
      const bVal = (b as Record<string, unknown>)[field];
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return dir === 'asc' ? aVal - bVal : bVal - aVal;
      }
      return dir === 'asc' ? String(aVal ?? '').localeCompare(String(bVal ?? ''), 'tr') : String(bVal ?? '').localeCompare(String(aVal ?? ''), 'tr');
    });
  });
  protected setPriceGroupSort(key: 'name' | 'code' | 'difference' | 'branchCount'): void {
    if (this.priceGroupSortKey() === key) {
      this.priceGroupSortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.priceGroupSortKey.set(key);
      this.priceGroupSortDir.set(key === 'name' || key === 'code' ? 'asc' : 'desc');
    }
  }
  protected toggleSort(field: string): void {
    if (this.sortField() === field) {
      this.sortDirection.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortField.set(field);
      this.sortDirection.set(
        field === 'stockName' || field === 'branchName' || field === 'companyName' ? 'asc' : 'desc'
      );
    }
    if (this.selectedReport() === 'sube-fiyat-farklari') {
      if (field === 'stockName') {
        this.setPriceGroupSort('name');
      } else if (field === 'differenceAmount') {
        this.setPriceGroupSort('difference');
      }
    }
  }
  protected readonly metrics = signal<readonly StockReportMetric[]>([]);
  protected readonly expandedPriceProductKey = signal<string | null>(null);
  protected readonly productSearchText = signal('');
  protected readonly productSearchResults = signal<readonly ProductLookupItemDto[]>([]);
  protected readonly isProductSearchLoading = signal(false);
  protected readonly productSearchMessage = signal<string | null>(null);
  protected readonly categoryOptions = signal<readonly StockCategoryOptionDto[]>([]);
  protected readonly isCategoryOptionsLoading = signal(false);
  protected readonly categoryOptionsError = signal<string | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly lastLoadedAt = signal<string | null>(null);
  protected readonly hasLoadedRows = signal(false);
  protected readonly resultNote = signal<string | null>(null);

  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly aramaService = inject(AramaService);
  private readonly raporIslemleriService = inject(RaporIslemleriService);
  private activeRequestId = 0;
  private activeProductSearchRequestId = 0;
  private activeCategoryOptionsRequestId = 0;
  private productSearchTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly selectedDefinition = computed(
    () =>
      this.reportDefinitions.find((report) => report.key === this.selectedReport()) ??
      this.reportDefinitions[0]
  );
  protected readonly tableColumns = computed(() => this.selectedDefinition().columns);
  protected readonly priceDifferenceGroups = computed<readonly BranchPriceProductGroup[]>(() => {
    if (this.selectedReport() !== 'sube-fiyat-farklari') {
      return [];
    }

    const groupedRows = new Map<string, BranchPriceDifferenceItemDto[]>();

    for (const row of this.rows() as readonly BranchPriceDifferenceItemDto[]) {
      const stockCode = row.stockCode?.trim() || '';
      const stockName = row.stockName?.trim() || '';
      const key = `${stockCode}\u0000${stockName}\u0000${row.priceListNo ?? 1}\u0000${row.unitPointer ?? 1}\u0000${row.paymentPlanNo ?? 0}\u0000${row.currencyNo ?? 0}`;
      const existingRows = groupedRows.get(key);

      if (existingRows) {
        existingRows.push(row);
      } else {
        groupedRows.set(key, [row]);
      }
    }

    return [...groupedRows.entries()]
      .map(([key, productRows]): BranchPriceProductGroup => {
        const sortedRows = [...productRows].sort((left, right) => {
          const warehouseDifference = toSafeNumber(left.warehouseNo) - toSafeNumber(right.warehouseNo);
          return warehouseDifference || (left.warehouseName ?? '').localeCompare(right.warehouseName ?? '', 'tr');
        });
        const firstRow = sortedRows[0];

        return {
          key,
          priceScopeLabel: `Liste ${firstRow?.priceListNo ?? 1}, Birim ${firstRow?.unitPointer ?? 1}, Plan ${firstRow?.paymentPlanNo ?? 0}, Döviz ${firstRow?.currencyNo ?? 0}`,
          stockCode: firstRow?.stockCode?.trim() || '-',
          stockName: firstRow?.stockName?.trim() || 'Urun adi bulunamadi',
          rows: sortedRows,
          branchCount: new Set(
            sortedRows.map((row) => row.warehouseNo ?? row.warehouseName?.trim() ?? '-')
          ).size,
          branchPriceLabel: formatMoneyRange(sortedRows.map((row) => row.branchPrice)),
          mainWarehousePriceLabel: formatMoneyRange(sortedRows.map((row) => row.mainWarehousePrice)),
          totalDifference: sumBy(sortedRows, (row) => row.differenceAmount)
        };
      })
      .sort((left, right) => {
        const sortKey = this.priceGroupSortKey();
        const mul = this.priceGroupSortDir() === 'asc' ? 1 : -1;
        if (sortKey === 'difference') {
          const diff = Math.abs(left.totalDifference) - Math.abs(right.totalDifference);
          return diff !== 0 ? diff * mul : left.stockName.localeCompare(right.stockName, 'tr');
        }
        if (sortKey === 'branchCount') {
          const diff = left.branchCount - right.branchCount;
          return diff !== 0 ? diff * mul : left.stockName.localeCompare(right.stockName, 'tr');
        }
        if (sortKey === 'code') {
          return left.stockCode.localeCompare(right.stockCode, 'tr', { numeric: true }) * mul;
        }
        return left.stockName.localeCompare(right.stockName, 'tr') * mul;
      });
  });
  protected readonly isAdminUser = computed(() =>
    currentUserCanUseAllWarehouses(
      this.authService.currentUser(),
      buildAllWarehousesPermissionCode(this.page.id, this.page.baseRouteOrFile)
    )
  );
  protected readonly canSelectAllWarehouses = computed(
    () => this.isAdminUser() && !this.selectedDefinition().requiresWarehouse
  );
  protected readonly usesDateRange = computed(() => this.selectedDefinition().mode === 'date-range');
  protected readonly usesSnapshotDate = computed(() => this.selectedDefinition().mode === 'snapshot');
  protected readonly usesCountDate = computed(() => this.selectedDefinition().mode === 'count-date');
  protected readonly usesYearComparison = computed(() => this.selectedDefinition().mode === 'year-comparison');
  protected readonly usesFilterType = computed(() =>
    [
      'giris-cikis-karsilastirma',
      'satis-sube-detay',
      'satis-yil-karsilastirma'
    ].includes(this.selectedReport())
  );
  protected readonly usesProfitScope = computed(() => this.selectedReport() === 'karlilik');
  protected readonly usesMissingWarehouseFilters = computed(
    () => this.selectedReport() === 'depoda-var-subede-yok'
  );
  protected readonly usesCategoryOptions = computed(() =>
    ['son-stok', 'kategori-son-stok', 'envanter-degeri', 'kategori-satis-analizi'].includes(this.selectedReport()) ||
    (this.selectedReport()==='satis-yil-karsilastirma' && this.filterType()==='category')
  );
  protected readonly usesPrimaryTextInput = computed(
    () => Boolean(this.primaryLabel()) && this.selectedReport() !== 'kategori-son-stok'
  );
  protected readonly usesProductLookup = computed(() =>
    [
      'son-stok',
      'envanter-degeri',
      'urun-depo-durum',
      'urun-sevk-dagilimi',
      'stok-kartlari',
      'depoda-var-subede-yok',
      'hareketler',
      'giris-cikis-karsilastirma',
      'satis-sube-detay',
      'satis-yil-karsilastirma',
      'iadeler-subeler',
      'karlilik'
    ].includes(this.selectedReport())
  );
  protected readonly primaryLabel = computed(() => this.selectedDefinition().primaryLabel ?? '');
  protected readonly primaryPlaceholder = computed(
    () => this.selectedDefinition().primaryPlaceholder ?? 'Kod veya filtre'
  );
  protected readonly productLookupLabel = computed(() =>
    this.selectedReport() === 'urun-sevk-dagilimi' ? 'Urun Ara (Opsiyonel)' : 'Stok Ara'
  );
  protected readonly productLookupPlaceholder = computed(() =>
    this.selectedReport() === 'urun-sevk-dagilimi'
      ? 'Bos birak: tum urunler, yaz: urun ara'
      : 'Barkod, stok kodu veya ad'
  );
  protected readonly selectedDateLabel = computed(() => {
    if (this.usesDateRange()) {
      return `${this.startDate() || 'YYYY-MM-DD'} - ${this.endDate() || 'YYYY-MM-DD'}`;
    }

    if (this.usesCountDate()) {
      return this.countDate() || 'YYYY-MM-DD';
    }

    if (this.usesYearComparison()) {
      return `${this.pastYear()} - ${this.presentYear()}`;
    }

    if (this.selectedDefinition().mode === 'current') {
      return 'Guncel';
    }

    return this.reportDate() || 'YYYY-MM-DD';
  });
  protected readonly currentWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.authService.currentUser())
  );
  protected readonly scopeLabel = computed(() => {
    if (!this.isAdminUser()) {
      return this.currentWarehouseLabel();
    }

    switch (this.scope()) {
      case 'all':
        return 'Tum Depolar';
      case 'manual': {
        const warehouseNo = this.getManualWarehouseNo();
        return warehouseNo ? `Depo ${warehouseNo}` : 'Depo no bekleniyor';
      }
      case 'current':
      default:
        return this.currentWarehouseLabel();
    }
  });
  protected readonly totalCount = computed(() => this.rows().length);
  protected readonly selectedGroup = signal<string>('Tümü');
  protected readonly reportGroups = computed(() => [
    'Tümü',
    ...new Set(this.reportDefinitions.map((r) => r.group))
  ]);
  protected readonly visibleReportDefinitions = computed(() => {
    const group = this.selectedGroup();
    return group === 'Tümü'
      ? this.reportDefinitions
      : this.reportDefinitions.filter((r) => r.group === group);
  });

  ngOnDestroy(): void {
    if (this.productSearchTimer) {
      clearTimeout(this.productSearchTimer);
    }
  }

  protected selectReportGroup(group: string): void {
    this.selectedGroup.set(group);
    if (group !== 'Tümü') {
      const groupReports = this.reportDefinitions.filter((r) => r.group === group);
      if (groupReports.length > 0 && !groupReports.some((r) => r.key === this.selectedReport())) {
        this.selectReport(groupReports[0].key);
      }
    }
  }

  private readonly preferredDatePreset = signal<'today' | 'yesterday' | 'last7' | 'thisMonth' | 'last30' | null>(null);

  protected applyDatePreset(preset: 'today' | 'yesterday' | 'last7' | 'thisMonth' | 'last30'): void {
    const today = this.getToday();
    let start = today;
    if (preset === 'yesterday') {
      start = this.getRelativeDate(-1);
    } else if (preset === 'last7') {
      start = this.getRelativeDate(-6);
    } else if (preset === 'thisMonth') {
      const now = new Date();
      start = formatLocalIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
    } else if (preset === 'last30') {
      start = this.getRelativeDate(-29);
    }
    const end = preset === 'yesterday' ? start : today;
    this.preferredDatePreset.set(preset);

    if (this.usesDateRange()) {
      this.startDate.set(start);
      this.endDate.set(end);
    } else if (this.usesSnapshotDate()) {
      this.reportDate.set(end);
    } else if (this.usesCountDate()) {
      this.countDate.set(end);
    }
    this.clearLoadedResult();
  }

  protected isDatePresetActive(preset: 'today' | 'yesterday' | 'last7' | 'thisMonth' | 'last30'): boolean {
    const today = this.getToday();
    const yesterday = this.getRelativeDate(-1);

    if (!this.usesDateRange()) {
      const activeDate = this.usesSnapshotDate()
        ? this.reportDate().trim()
        : this.usesCountDate()
          ? this.countDate().trim()
          : '';
      if (preset === 'today') return activeDate === today;
      if (preset === 'yesterday') return activeDate === yesterday;
      return false;
    }

    const currentStart = this.startDate().trim();
    const currentEnd = this.endDate().trim();
    const now = new Date();
    const firstOfMonth = formatLocalIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
    const matches = (candidate: 'today' | 'yesterday' | 'last7' | 'thisMonth' | 'last30'): boolean => {
      if (candidate === 'today') return currentStart === today && currentEnd === today;
      if (candidate === 'yesterday') return currentStart === yesterday && currentEnd === yesterday;
      if (candidate === 'last7') return currentStart === this.getRelativeDate(-6) && currentEnd === today;
      if (candidate === 'thisMonth') return currentStart === firstOfMonth && currentEnd === today;
      return currentStart === this.getRelativeDate(-29) && currentEnd === today;
    };

    if (!matches(preset)) {
      return false;
    }

    const preferred = this.preferredDatePreset();
    if (preferred && matches(preferred)) {
      return preset === preferred;
    }

    const priority: ReadonlyArray<'today' | 'yesterday' | 'last7' | 'thisMonth' | 'last30'> = [
      'today',
      'yesterday',
      'last7',
      'thisMonth',
      'last30'
    ];
    return priority.find((candidate) => matches(candidate)) === preset;
  }

  protected resetAllFilters(): void {
    this.comparison.reset();
    this.preferredDatePreset.set(null);
    this.startDate.set(this.getRelativeDate(-6));
    this.endDate.set(this.getToday());
    this.reportDate.set(this.getToday());
    this.countDate.set(this.getToday());
    this.primaryCode.set('');
    this.categoryCode.set('');
    this.searchText.set('');
    this.modelCode.set('');
    this.onlyWithStock.set(true);
    this.includeDls.set(false);
    this.take.set(250);
    this.clearProductSearchState();
    this.clearLoadedResult();
  }

  protected selectReport(reportKey: StockReportKey): void {
    if (this.selectedReport() === reportKey) {
      return;
    }

    this.selectedReport.set(reportKey);

    if (this.selectedDefinition().requiresWarehouse && this.scope() === 'all') {
      this.scope.set('current');
    }

    if (reportKey === 'kategori-son-stok' && !this.primaryCode().trim() && this.categoryCode().trim()) {
      this.primaryCode.set(this.categoryCode().trim());
    }

    this.clearLoadedResult();
    this.clearProductSearchState();
  }

  protected selectScope(scope: StockReportScope): void {
    if (scope === 'all' && !this.canSelectAllWarehouses()) {
      return;
    }

    this.scope.set(scope);
    this.clearLoadedResult();
  }

  protected updateStartDate(value: string): void {
    this.preferredDatePreset.set(null);
    this.startDate.set(value);
    this.clearLoadedResult();
  }

  protected updateEndDate(value: string): void {
    this.preferredDatePreset.set(null);
    this.endDate.set(value);
    this.clearLoadedResult();
  }

  protected updateReportDate(value: string): void {
    this.preferredDatePreset.set(null);
    this.reportDate.set(value);
    this.clearLoadedResult();
  }

  protected updateCountDate(value: string): void {
    this.preferredDatePreset.set(null);
    this.countDate.set(value);
    this.clearLoadedResult();
  }

  protected updatePastYear(value: string): void {
    this.pastYear.set(Number(value));
    this.clearLoadedResult();
  }

  protected updatePresentYear(value: string): void {
    this.presentYear.set(Number(value));
    this.clearLoadedResult();
  }

  protected updateManualWarehouseNo(value: string): void {
    this.manualWarehouseNo.set(value);
    this.clearLoadedResult();
  }

  protected updateSourceWarehouseNo(value: string): void {
    this.sourceWarehouseNo.set(value);
    this.clearLoadedResult();
  }

  protected updateTargetWarehouseNo(value: string): void {
    this.targetWarehouseNo.set(value);
    this.clearLoadedResult();
  }

  protected updatePrimaryCode(value: string): void {
    this.primaryCode.set(value);

    if (this.selectedReport() === 'kategori-son-stok') {
      this.categoryCode.set(value);
    }

    this.clearLoadedResult();
  }

  protected updateCategoryCode(value: string): void {
    this.categoryCode.set(value);

    if (this.selectedReport() === 'kategori-son-stok') {
      this.primaryCode.set(value);
    }

    this.clearLoadedResult();
  }

  protected clearCategoryCode(): void {
    this.categoryCode.set('');

    if (this.selectedReport() === 'kategori-son-stok') {
      this.primaryCode.set('');
    }

    this.clearLoadedResult();
  }

  protected updateSearchText(value: string): void {
    this.searchText.set(value);
    this.clearLoadedResult();
  }

  protected updateProductSearch(value: string): void {
    this.productSearchText.set(value);
    this.productSearchMessage.set(null);

    if (this.productSearchTimer) {
      clearTimeout(this.productSearchTimer);
      this.productSearchTimer = null;
    }

    const query = value.trim();

    if (!query) {
      this.productSearchResults.set([]);
      this.isProductSearchLoading.set(false);
      return;
    }

    if (query.length < 2) {
      this.productSearchResults.set([]);
      this.isProductSearchLoading.set(false);
      this.productSearchMessage.set('Stok aramak icin en az 2 karakter girin.');
      return;
    }

    this.isProductSearchLoading.set(true);
    this.productSearchTimer = setTimeout(() => this.searchProducts(query), 300);
  }

  protected applyFirstProductSearchResult(): void {
    const firstProduct = this.productSearchResults()[0];

    if (firstProduct) {
      this.selectProduct(firstProduct);
      return;
    }

    this.loadProductSearch();
  }

  protected loadProductSearch(): void {
    const query = this.productSearchText().trim();

    if (this.productSearchTimer) {
      clearTimeout(this.productSearchTimer);
      this.productSearchTimer = null;
    }

    if (query.length < 2) {
      this.productSearchResults.set([]);
      this.productSearchMessage.set('Stok aramak icin en az 2 karakter girin.');
      this.isProductSearchLoading.set(false);
      return;
    }

    this.searchProducts(query);
  }

  protected selectProduct(product: ProductLookupItemDto): void {
    const stockCode = product.stockCode?.trim();

    if (!stockCode) {
      this.productSearchMessage.set('Secilen urunde stok kodu bulunamadi.');
      return;
    }

    this.productSearchText.set(this.formatProductLookup(product));
    this.productSearchResults.set([]);
    this.productSearchMessage.set(null);
    this.applyProductToCurrentReport(stockCode);
    this.clearLoadedResult();
  }

  protected clearProductFilter(): void {
    if (this.productSearchTimer) {
      clearTimeout(this.productSearchTimer);
      this.productSearchTimer = null;
    }

    this.clearProductSearchState();

    switch (this.selectedReport()) {
      case 'urun-depo-durum':
      case 'urun-sevk-dagilimi':
      case 'stok-kartlari':
      case 'hareketler':
      case 'iadeler-subeler':
        this.primaryCode.set('');
        break;
      case 'giris-cikis-karsilastirma':
      case 'satis-sube-detay':
      case 'satis-yil-karsilastirma':
      case 'karlilik':
        this.primaryCode.set('');
        this.searchText.set('');
        break;
      case 'depoda-var-subede-yok':
        this.primaryCode.set('');
        this.searchText.set('');
        break;
      case 'son-stok':
      case 'envanter-degeri':
      default:
        this.searchText.set('');
        break;
    }

    this.clearLoadedResult();
  }

  protected updateModelCode(value: string): void {
    this.modelCode.set(value);
    this.clearLoadedResult();
  }

  protected updateFilterType(value: string): void {
    if (FILTER_TYPES.some((option) => option.value === value)) {
      this.filterType.set(value as (typeof FILTER_TYPES)[number]['value']);
      this.clearLoadedResult();
    }
  }

  protected updateProfitScope(value: string): void {
    if (PROFIT_SCOPES.some((option) => option.value === value)) {
      this.profitScope.set(value as (typeof PROFIT_SCOPES)[number]['value']);
      this.clearLoadedResult();
    }
  }

  protected updateOnlyWithStock(value: boolean): void {
    this.onlyWithStock.set(value);
    this.clearLoadedResult();
  }

  protected updateIncludeDls(value: boolean): void {
    this.includeDls.set(value);
    this.clearLoadedResult();
  }

  protected updateTake(value: string | number): void {
    this.take.set(this.toLimitedNumber(value, 1, 1000, 250));
    this.clearLoadedResult();
  }

  protected loadCategoryOptions(): void {
    const requestId = ++this.activeCategoryOptionsRequestId;

    this.isCategoryOptionsLoading.set(true);
    this.categoryOptionsError.set(null);

    this.raporIslemleriService
      .getStockCategoryOptions(this.buildCategoryOptionsRequest())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.activeCategoryOptionsRequestId) {
            this.isCategoryOptionsLoading.set(false);
          }
        })
      )
      .subscribe({
        next: (options: StockCategoryOptionDto[]) => {
          if (requestId !== this.activeCategoryOptionsRequestId) {
            return;
          }

          this.categoryOptions.set(options ?? []);
        },
        error: (error: unknown) => {
          if (requestId !== this.activeCategoryOptionsRequestId) {
            return;
          }

          this.categoryOptions.set([]);
          this.categoryOptionsError.set(getErrorMessage(error, 'Kategori secenekleri yuklenemedi.'));
        }
      });
  }

  protected loadRows(): void {
    if (!this.validateRequest()) {
      return;
    }

    const requestId = ++this.activeRequestId;

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.resultNote.set(null);
    this.hasLoadedRows.set(true);

    this.fetchSelectedReport()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.activeRequestId) {
            this.isLoading.set(false);
          }
        })
      )
      .subscribe({
        next: (result: StockReportLoadResult) => {
          if (requestId !== this.activeRequestId) {
            return;
          }

          this.rows.set(result.rows ?? []);
          this.metrics.set(result.metrics ?? []);
          this.resultNote.set(result.note ?? null);
          this.lastLoadedAt.set(new Date().toISOString());
          this.expandedPriceProductKey.set(this.priceDifferenceGroups()[0]?.key ?? null);
        },
        error: (error: unknown) => {
          if (requestId !== this.activeRequestId) {
            return;
          }

          this.rows.set([]);
          this.metrics.set([]);
          this.resultNote.set(null);
          this.errorMessage.set(getErrorMessage(error, `${this.selectedDefinition().label} raporu yuklenemedi.`));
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
      timeStyle: textValue.includes('T') ? 'short' : undefined
    }).format(date);
  }

  protected readonly trackByReport = (_index: number, report: StockReportDefinition): string =>
    report.key;
  protected readonly trackByMetric = (_index: number, metric: StockReportMetric): string =>
    metric.label;
  protected readonly trackByPriceProduct = (_index: number, group: BranchPriceProductGroup): string =>
    group.key;
  protected readonly trackByPriceBranch = (
    index: number,
    row: BranchPriceDifferenceItemDto
  ): string => `${row.warehouseNo ?? row.warehouseName ?? 'warehouse'}-${index}`;
  protected readonly formatReportMoney = formatMoney;
  protected readonly formatReportPercent = (value: unknown) => `%${formatNumber(value)}`;
  protected readonly formatReportWarehouse = formatWarehouse;
  protected togglePriceProduct(key: string): void {
    this.expandedPriceProductKey.update((currentKey) => (currentKey === key ? null : key));
  }

  protected isPriceProductExpanded(key: string): boolean {
    return this.expandedPriceProductKey() === key;
  }

  protected getPriceDifferenceTone(value: unknown): string {
    const difference = toSafeNumber(value);

    if (difference > 0) {
      return 'is-higher';
    }

    if (difference < 0) {
      return 'is-lower';
    }

    return 'is-even';
  }
  protected readonly trackByCategoryOption = (_index: number, option: StockCategoryOptionDto): string =>
    option.categoryCode ?? option.categoryName ?? String(_index);
  protected readonly trackByProduct = (_index: number, product: ProductLookupItemDto): string =>
    product.stockCode?.trim() || product.barcode?.trim() || String(_index);
  protected readonly formatCategoryOption = formatCategoryOption;
  protected readonly formatProductLookup = (product: ProductLookupItemDto): string => {
    const stockCode = product.stockCode?.trim() || '';
    const stockName = product.stockName?.trim() || '';

    if (stockCode && stockName) {
      return `${stockCode} - ${stockName}`;
    }

    return stockCode || stockName || product.barcode?.trim() || 'Urun';
  };
  protected readonly formatProductLookupMeta = (product: ProductLookupItemDto): string => {
    const parts = [
      product.barcode?.trim() ? `Barkod ${product.barcode.trim()}` : '',
      product.unitName?.trim() || '',
      Number.isFinite(product.price) ? formatMoney(product.price) : ''
    ].filter((value): value is string => Boolean(value));

    return parts.join(' / ') || '-';
  };
  protected readonly trackByFilter = (
    _index: number,
    option: (typeof FILTER_TYPES)[number] | (typeof PROFIT_SCOPES)[number]
  ): string => option.value;

  private fetchSelectedReport(): Observable<StockReportLoadResult> {
    switch (this.selectedReport()) {
      case 'tedarikci-son-stok':
        return this.raporIslemleriService
          .getSupplierStockOnHandReport(this.buildSupplierOnHandRequest())
          .pipe(map((report: StockOnHandReportDto) => this.buildOnHandResult(report)));
      case 'kategori-son-stok':
        return this.raporIslemleriService
          .getCategoryStockOnHandReport(this.buildCategoryOnHandRequest())
          .pipe(map((report: StockOnHandReportDto) => this.buildOnHandResult(report)));
      case 'uretici-son-stok':
        return this.raporIslemleriService
          .getProducerStockOnHandReport(this.buildProducerOnHandRequest())
          .pipe(map((report: StockOnHandReportDto) => this.buildOnHandResult(report)));
      case 'envanter-degeri':
        return this.raporIslemleriService
          .getInventoryValueReport(this.buildOnHandRequest())
          .pipe(
            map((report: StockOnHandReportDto) =>
              this.buildOnHandResult(report, 'Envanter degeri satis fiyatlariyla hesaplanir.')
            )
          );
      case 'urun-depo-durum':
        return this.raporIslemleriService
          .getProductWarehouseStockByPath(
            this.primaryCode().trim(),
            this.buildProductWarehouseByPathRequest()
          )
          .pipe(map((rows: ProductWarehouseStockDto[]) => this.buildProductWarehouseResult(rows ?? [])));
      case 'urun-sevk-dagilimi':
        return this.raporIslemleriService
          .getProductShipmentDistributionReport(this.buildProductShipmentDistributionRequest())
          .pipe(
            map((rows: ProductShipmentDistributionDto[]) =>
              this.buildProductShipmentDistributionResult(rows ?? [])
            )
          );
      case 'stok-kartlari':
        return this.raporIslemleriService
          .searchReportStockCards(this.buildStockCardRequest())
          .pipe(map((rows: StockCardDetailDto[]) => this.buildStockCardResult(rows ?? [])));
      case 'depoda-var-subede-yok':
        return this.raporIslemleriService
          .getWarehouseMissingStockReport(this.buildWarehouseMissingRequest())
          .pipe(map((rows: WarehouseMissingStockDto[]) => this.buildMissingStockResult(rows ?? [])));
      case 'depo-sifir-stok':
        return this.raporIslemleriService
          .getWarehouseZeroStockReport(this.buildWarehouseZeroRequest())
          .pipe(map((rows: WarehouseZeroStockDto[]) => this.buildZeroStockResult(rows ?? [])));
      case 'hareketler':
        return this.raporIslemleriService
          .getStockMovementReport(this.buildMovementRequest())
          .pipe(map((rows: StockMovementReportItemDto[]) => this.buildMovementResult(rows ?? [])));
      case 'giris-cikis-karsilastirma':
        return this.raporIslemleriService
          .getMovementInOutComparisonReport(this.buildFilteredDateRangeRequest())
          .pipe(map((rows: MovementInOutComparisonDto[]) => this.buildInOutResult(rows ?? [])));
      case 'satis-sube-detay':
        return this.raporIslemleriService
          .getBranchSalesReport(this.buildFilteredDateRangeRequest())
          .pipe(map((rows: BranchSalesReportItemDto[]) => this.buildBranchSalesResult(rows ?? [])));
      case 'satis-yil-karsilastirma':
        return this.raporIslemleriService
          .getYearSalesComparisonReport(this.comparison.buildRequest(this.buildFilteredDateRangeRequest(),
            this.resolveCategoryCode(),this.primaryCode(),this.filterType(),this.searchText(),this.modelCode()))
          .pipe(map((rows: YearSalesComparisonItemDto[]) => this.comparison.buildResult(rows ?? [],formatMoney,formatInteger)));
      case 'iadeler-subeler':
        return this.raporIslemleriService
          .getReturnBranchReport(this.buildReturnBranchRequest())
          .pipe(map((rows: ReturnBranchReportItemDto[]) => this.buildReturnResult(rows ?? [])));
      case 'satmayan-urunler':
        return this.raporIslemleriService
          .getNotSoldProductReport(this.buildNotSoldRequest())
          .pipe(map((rows: NotSoldProductReportItemDto[]) => this.buildNotSoldResult(rows ?? [])));
      case 'karlilik':
        return this.raporIslemleriService
          .getProfitabilityReport(this.buildProfitabilityRequest())
          .pipe(map((rows: ProfitabilityReportItemDto[]) => this.buildProfitabilityResult(rows ?? [])));
      case 'kategori-satis-analizi':
        return this.raporIslemleriService
          .getCategorySalesAnalysisReport(this.buildCategorySalesAnalysisRequest())
          .pipe(map((rows: CategorySalesAnalysisItemDto[]) => this.buildCategorySalesResult(rows ?? [])));
      case 'sube-fiyat-farklari':
        return this.raporIslemleriService
          .getBranchPriceDifferenceReport(this.buildBranchPriceDifferenceRequest())
          .pipe(map((rows: BranchPriceDifferenceItemDto[]) => this.buildPriceDifferenceResult(rows ?? [])));
      case 'uretici-sezonsal-satis':
        return this.raporIslemleriService
          .getManufacturerSeasonalSalesReport(this.buildManufacturerSeasonalSalesRequest())
          .pipe(map((rows: ManufacturerSeasonalSalesItemDto[]) => this.buildSeasonalSalesResult(rows ?? [])));
      case 'sayim-karsilastirma':
        return this.raporIslemleriService
          .getCountingComparisonReport(this.buildCountingRequest())
          .pipe(
            map((rows: CountingComparisonReportItemDto[]) =>
              this.buildCountingResult(rows ?? [])
            )
          );
      case 'sube-zayiat-fire-analizi':
        return this.raporIslemleriService
          .getSubeZayiatFireAnalizi({
            warehouseNo: this.resolveWarehouseNo(),
            startDate: this.startDate().trim(),
            endDate: this.endDate().trim()
          })
          .pipe(
            map((rows: BranchOutageAnalysisItemDto[]) =>
              this.buildBranchOutageResult(rows ?? [])
            )
          );
      case 'anlik-fiyat-stok':
        return this.raporIslemleriService
          .getAnlikFiyatStok({
            warehouseNo: this.resolveWarehouseNo(),
            barcode: this.primaryCode().trim() || undefined,
          })
          .pipe(
            map((res: LiveStockAndPriceDto) =>
              this.buildLiveStockPriceResult(res)
            )
          );
      case 'son-stok':
      default:
        return this.raporIslemleriService
          .getStockOnHandReport(this.buildOnHandRequest())
          .pipe(map((report: StockOnHandReportDto) => this.buildOnHandResult(report)));
    }
  }

  private buildOnHandResult(report: StockOnHandReportDto | null | undefined, note?: string): StockReportLoadResult {
    const rows = report?.items ?? [];

    return {
      rows,
      metrics: [
        { label: 'Toplam Miktar', value: formatNumber(report?.totalQuantity ?? sumBy(rows, (row) => row.quantity)) },
        {
          label: 'Satis Degeri',
          value: formatMoney(report?.totalSalesValue ?? sumBy(rows, (row) => row.salesValue ?? row.totalSalesValue))
        },
        { label: 'Iade', value: formatInteger(report?.returnedCount ?? sumBy(rows, (row) => row.returnedCount)) },
        { label: 'Kayit', value: formatInteger(rows.length) }
      ],
      note
    };
  }

  private buildProductWarehouseResult(rows: readonly ProductWarehouseStockDto[]): StockReportLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Depo', value: formatInteger(new Set(rows.map((row) => row.warehouseNo)).size) },
        { label: 'Toplam Miktar', value: formatNumber(sumBy(rows, (row) => row.quantity)) },
        { label: 'Satis Degeri', value: formatMoney(sumBy(rows, (row) => row.salesValue)) },
        { label: 'Kayit', value: formatInteger(rows.length) }
      ]
    };
  }

  private buildProductShipmentDistributionResult(
    rows: readonly ProductShipmentDistributionDto[]
  ): StockReportLoadResult {
    return {
      rows,
      metrics: [
        {
          label: 'Stok',
          value: formatInteger(
            new Set(
              rows
                .map((row) => row.stockCode?.trim())
                .filter((value): value is string => Boolean(value))
            ).size
          )
        },
        {
          label: 'Hedef Depo',
          value: formatInteger(
            new Set(
              rows.map((row) => row.targetWarehouseNo ?? row.warehouseNo ?? row.branchNo)
            ).size
          )
        },
        {
          label: 'Sevk Miktari',
          value: formatNumber(
            sumBy(
              rows,
              (row) => row.shipmentQuantity ?? row.shippedQuantity ?? row.totalQuantity ?? row.quantity
            )
          )
        },
        { label: 'Belge', value: formatInteger(sumBy(rows, (row) => row.documentCount)) },
        { label: 'Satir', value: formatInteger(sumBy(rows, (row) => row.lineCount)) }
      ],
      note: 'Secili kaynak depodan secili tarihte hedef depolara kesilen urun sevk dagilimi.'
    };
  }

  private buildStockCardResult(rows: readonly StockCardDetailDto[]): StockReportLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Stok Karti', value: formatInteger(rows.length) },
        { label: 'Pasif', value: formatInteger(rows.filter((row) => row.isPassive).length) },
        { label: 'Kategori', value: formatInteger(new Set(rows.map((row) => row.categoryCode)).size) },
        { label: 'Tedarikci', value: formatInteger(new Set(rows.map((row) => row.supplierCode)).size) }
      ]
    };
  }

  private buildMissingStockResult(rows: readonly WarehouseMissingStockDto[]): StockReportLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Eksik Urun', value: formatInteger(rows.length) },
        { label: 'Kaynak Miktar', value: formatNumber(sumBy(rows, (row) => row.sourceQuantity)) },
        { label: 'Hedef Miktar', value: formatNumber(sumBy(rows, (row) => row.targetQuantity)) },
        { label: 'Deger', value: formatMoney(sumBy(rows, (row) => row.salesValue)) }
      ]
    };
  }

  private buildZeroStockResult(rows: readonly WarehouseZeroStockDto[]): StockReportLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Sifir Stok', value: formatInteger(rows.length) },
        { label: 'Model', value: formatInteger(new Set(rows.map((row) => row.modelCode)).size) },
        { label: 'Depo', value: this.scopeLabel() },
        { label: 'Tarih', value: this.reportDate() }
      ]
    };
  }

  private buildMovementResult(rows: readonly StockMovementReportItemDto[]): StockReportLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Hareket', value: formatInteger(rows.length) },
        { label: 'Miktar', value: formatNumber(sumBy(rows, (row) => row.quantity)) },
        { label: 'Tutar', value: formatMoney(sumBy(rows, (row) => row.amount)) },
        { label: 'Stok', value: formatInteger(new Set(rows.map((row) => row.stockCode)).size) }
      ]
    };
  }

  private buildInOutResult(rows: readonly MovementInOutComparisonDto[]): StockReportLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Giris', value: formatNumber(sumBy(rows, (row) => row.inputQuantity)) },
        { label: 'Cikis', value: formatNumber(sumBy(rows, (row) => row.outputQuantity)) },
        { label: 'Net', value: formatNumber(sumBy(rows, (row) => row.netQuantity)) },
        { label: 'Net Tutar', value: formatMoney(sumBy(rows, (row) => row.netAmount)) }
      ]
    };
  }

  private buildBranchSalesResult(rows: readonly BranchSalesReportItemDto[]): StockReportLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Net Satis', value: formatMoney(sumBy(rows, (row) => row.netSalesAmount)) },
        { label: 'Brut Satis', value: formatMoney(sumBy(rows, (row) => row.grossSalesAmount)) },
        { label: 'Miktar', value: formatNumber(sumBy(rows, (row) => row.quantity)) },
        { label: 'Fis', value: formatInteger(sumBy(rows, (row) => row.receiptCount)) }
      ]
    };
  }

  private buildReturnResult(rows: readonly ReturnBranchReportItemDto[]): StockReportLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Iade Miktar', value: formatNumber(sumBy(rows, (row) => row.quantity)) },
        { label: 'Iade Tutar', value: formatMoney(sumBy(rows, (row) => row.amount)) },
        { label: 'Belge', value: formatInteger(sumBy(rows, (row) => row.documentCount)) },
        { label: 'Sube', value: formatInteger(new Set(rows.map((row) => row.warehouseNo)).size) }
      ]
    };
  }

  private buildNotSoldResult(rows: readonly NotSoldProductReportItemDto[]): StockReportLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Satmayan Urun', value: formatInteger(rows.length) },
        { label: 'Stok Miktari', value: formatNumber(sumBy(rows, (row) => row.currentStock ?? row.quantity)) },
        { label: 'Stok Degeri', value: formatMoney(sumBy(rows, (row) => row.salesValue)) },
        { label: 'Satin Almaci', value: formatInteger(new Set(rows.map((row) => row.productManagerCode)).size) }
      ]
    };
  }

  private buildProfitabilityResult(rows: readonly ProfitabilityReportItemDto[]): StockReportLoadResult {
    const totalSales = sumBy(rows, (row) => row.salesAmount);
    const totalCost = sumBy(rows, (row) => row.costAmount);
    const totalProfit = sumBy(rows, (row) => row.profitAmount);
    const profitMargin = totalCost > 0 ? totalProfit / totalCost : 0;

    return {
      rows,
      metrics: [
        { label: 'Net Satis', value: formatMoney(totalSales) },
        { label: 'Maliyet', value: formatMoney(totalCost) },
        { label: 'Kar Tutari', value: formatMoney(totalProfit) },
        { label: 'Kar Orani', value: formatPercent(profitMargin) },
        { label: 'Kirilim', value: formatInteger(rows.length) }
      ],
      note: 'Maliyet once gecerlilik tarihindeki SAS net alis fiyatindan, yoksa son alis fatura/irsaliye satirindan hesaplanir.'
    };
  }

  private buildCategorySalesResult(rows: readonly CategorySalesAnalysisItemDto[]): StockReportLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Urun', value: formatInteger(rows.length) },
        { label: 'Miktar', value: formatNumber(sumBy(rows, (row) => row.quantity)) },
        { label: 'Net Ciro', value: formatMoney(sumBy(rows, (row) => row.totalAmount)) },
        { label: 'Uretici', value: formatInteger(new Set(rows.map((row) => row.manufacturerCode)).size) }
      ]
    };
  }

  private buildPriceDifferenceResult(rows: readonly BranchPriceDifferenceItemDto[]): StockReportLoadResult {
    return {
      rows,
      metrics: [
        { label: 'Farkli Satir', value: formatInteger(rows.length) },
        { label: 'Sube Sayisi', value: formatInteger(new Set(rows.map((row) => row.warehouseNo)).size) },
        { label: 'Urun Sayisi', value: formatInteger(new Set(rows.map((row) => row.stockCode)).size) },
        { label: 'Toplam Fark Tutari', value: formatMoney(sumBy(rows, (row) => row.differenceAmount)) }
      ],
      note: 'Yalniz ayni fiyat listesi, birim, odeme plani ve doviz satirlari karsilastirilir.'
    };
  }

  private buildSeasonalSalesResult(rows: readonly ManufacturerSeasonalSalesItemDto[]): StockReportLoadResult {
    const pastTotal = sumBy(rows, (row) => row.pastAmount);
    const presentTotal = sumBy(rows, (row) => row.presentAmount);
    const diffTotal = presentTotal - pastTotal;
    const changePct = pastTotal > 0 ? (presentTotal - pastTotal) / pastTotal : 0;

    return {
      rows,
      metrics: [
        { label: 'Urun Sayisi', value: formatInteger(new Set(rows.map((row) => row.stockCode)).size) },
        { label: `${this.pastYear()} Satis`, value: formatMoney(pastTotal) },
        { label: `${this.presentYear()} Satis`, value: formatMoney(presentTotal) },
        { label: 'Fark Tutari', value: formatMoney(diffTotal) },
        { label: 'Degisim %', value: formatPercent(changePct) }
      ]
    };
  }

  private buildCountingResult(rows: readonly CountingComparisonReportItemDto[]): StockReportLoadResult {
    const totalCount = sumBy(rows, (row) => row.countQuantity ?? row.countedQuantity);
    const totalSystem = sumBy(rows, (row) => row.systemQuantity);
    const totalDiff = sumBy(rows, (row) => row.differenceQuantity);
    const totalDiffVal = sumBy(rows, (row) => row.differenceSalesValue ?? row.differenceValue);
    const diffCount = rows.filter((r) => (r.differenceQuantity ?? 0) !== 0).length;

    return {
      rows,
      metrics: [
        { label: 'Sayım Toplamı', value: formatNumber(totalCount) },
        { label: 'Sistem Toplamı', value: formatNumber(totalSystem) },
        { label: 'Fark Miktarı', value: formatNumber(totalDiff) },
        { label: 'Fark Tutarı', value: formatMoney(totalDiffVal) },
        { label: 'Farklı Kalem', value: formatInteger(diffCount) }
      ]
    };
  }

  private buildBranchOutageResult(rows: readonly BranchOutageAnalysisItemDto[]): StockReportLoadResult {
    const totalOutage = sumBy(rows, (r) => r.outageTotal);
    const totalTurnover = sumBy(rows, (r) => r.giroTotal);
    const totalGreenGrocer = sumBy(rows, (r) => r.greenGrocerSaleGiro);

    return {
      rows,
      metrics: [
        { label: 'Toplam Zayiat', value: formatMoney(totalOutage) },
        { label: 'Toplam Ciro', value: formatMoney(totalTurnover) },
        { label: 'Zayiat Oranı', value: totalTurnover > 0 ? formatPercent(totalOutage / totalTurnover) : '0%' },
        { label: 'Manav Cirosu', value: formatMoney(totalGreenGrocer) },
        { label: 'Şube Sayısı', value: formatInteger(rows.length) }
      ]
    };
  }

  private buildLiveStockPriceResult(report: LiveStockAndPriceDto | null | undefined): StockReportLoadResult {
    const rows = report?.branches ?? [];
    return {
      rows,
      metrics: [
        { label: 'Toplam Stok', value: formatNumber(sumBy(rows,row=>row.currentQuantity)) },
        { label: 'Bulunan Şube', value: formatInteger(rows.filter((r) => (r.currentQuantity ?? 0) > 0).length) },
        { label: 'Ürün Kodu', value: report?.stockCode || '-' },
        { label: 'Barkod', value: report?.barcode || '-' }
      ],
      note: report?.productName ? `${report.stockCode} - ${report.productName}` : undefined
    };
  }

  private searchProducts(query: string): void {
    const requestId = ++this.activeProductSearchRequestId;

    this.isProductSearchLoading.set(true);
    this.productSearchMessage.set(null);

    this.aramaService
      .searchStock(query, 12)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.activeProductSearchRequestId) {
            this.isProductSearchLoading.set(false);
          }
        })
      )
      .subscribe({
        next: (items: ProductLookupItemDto[]) => {
          if (requestId !== this.activeProductSearchRequestId) {
            return;
          }

          this.productSearchResults.set(items ?? []);
          this.productSearchMessage.set(items?.length ? null : 'Stok bulunamadi.');
        },
        error: (error: unknown) => {
          if (requestId !== this.activeProductSearchRequestId) {
            return;
          }

          this.productSearchResults.set([]);
          this.productSearchMessage.set(getErrorMessage(error, 'Stok aramasi yapilamadi.'));
        }
      });
  }

  private applyProductToCurrentReport(stockCode: string): void {
    switch (this.selectedReport()) {
      case 'urun-depo-durum':
      case 'urun-sevk-dagilimi':
      case 'stok-kartlari':
      case 'hareketler':
      case 'iadeler-subeler':
        this.primaryCode.set(stockCode);
        return;
      case 'giris-cikis-karsilastirma':
      case 'satis-sube-detay':
      case 'satis-yil-karsilastirma':
        this.filterType.set('stock');
        this.primaryCode.set(stockCode);
        return;
      case 'karlilik':
        this.profitScope.set('stock');
        this.primaryCode.set(stockCode);
        return;
      case 'depoda-var-subede-yok':
        this.primaryCode.set(stockCode);
        this.searchText.set(stockCode);
        return;
      case 'son-stok':
      case 'envanter-degeri':
      default:
        this.searchText.set(stockCode);
        return;
    }
  }

  private clearProductSearchState(): void {
    this.activeProductSearchRequestId++;

    if (this.productSearchTimer) {
      clearTimeout(this.productSearchTimer);
      this.productSearchTimer = null;
    }

    this.productSearchText.set('');
    this.productSearchResults.set([]);
    this.productSearchMessage.set(null);
    this.isProductSearchLoading.set(false);
  }

  private buildOnHandRequest(): StockOnHandReportHttpRequest {
    const categoryCode = this.usesCategoryOptions() ? this.resolveCategoryCode() : null;

    return {
      warehouseNo: this.resolveWarehouseNo(),
      reportDate: this.reportDate() || null,
      search: this.searchText().trim() || null,
      categoryCode,
      modelCode: this.modelCode().trim() || null,
      onlyWithStock: this.onlyWithStock(),
      take: this.take()
    };
  }

  private buildSupplierOnHandRequest(): SupplierStockOnHandHttpRequest {
    return {
      ...this.buildOnHandRequest(),
      supplierCode: this.primaryCode().trim()
    };
  }

  private buildCategoryOnHandRequest(): CategoryStockOnHandHttpRequest {
    return {
      ...this.buildOnHandRequest(),
      categoryCode: this.resolveCategoryCode()
    };
  }

  private buildProducerOnHandRequest(): ProducerStockOnHandHttpRequest {
    return {
      ...this.buildOnHandRequest(),
      producerCode: this.primaryCode().trim()
    };
  }

  private buildProductWarehouseByPathRequest(): ProductWarehouseStockByPathHttpRequest {
    return {
      warehouseNo: this.resolveWarehouseNo(),
      reportDate: this.reportDate() || null,
      onlyWithStock: this.onlyWithStock(),
      take: this.take()
    };
  }

  private buildProductShipmentDistributionRequest(): ProductShipmentDistributionHttpRequest {
    return {
      warehouseNo: this.resolveWarehouseNo(),
      shipmentDate: this.reportDate(),
      stockCodeOrBarcode: this.primaryCode().trim() || null,
      take: this.take()
    };
  }

  private buildCategoryOptionsRequest(): StockCategoryOptionHttpRequest {
    return {
      search: this.searchText().trim() || this.categoryCode().trim() || null,
      onlyActive: true,
      take: 75
    };
  }

  private buildStockCardRequest(): ReportStockCardDetailHttpRequest {
    return {
      warehouseNo: this.resolveWarehouseNo(),
      stockCode: this.primaryCode().trim() || null,
      stockName: this.searchText().trim() || null,
      supplierCode: this.modelCode().trim() || null,
      take: this.take()
    };
  }

  private buildWarehouseMissingRequest(): WarehouseMissingStockHttpRequest {
    return {
      sourceWarehouseNo: this.getSourceWarehouseNo() as number,
      targetWarehouseNo: this.getTargetWarehouseNo(),
      reportDate: this.reportDate() || null,
      search: this.primaryCode().trim() || this.searchText().trim() || null,
      modelCode: this.modelCode().trim() || null,
      take: this.take()
    };
  }

  private buildWarehouseZeroRequest(): WarehouseZeroStockHttpRequest {
    return {
      warehouseNo: this.resolveWarehouseNo(),
      reportDate: this.reportDate() || null,
      modelCode: this.modelCode().trim() || null,
      take: this.take()
    };
  }

  private buildMovementRequest(): StockMovementReportHttpRequest {
    return {
      warehouseNo: this.resolveWarehouseNo(),
      startDate: this.startDate(),
      endDate: this.endDate(),
      stockCode: this.primaryCode().trim() || null,
      take: this.take()
    };
  }

  private buildFilteredDateRangeRequest(): FilteredDateRangeReportHttpRequest {
    const filterValue = this.primaryCode().trim() || this.searchText().trim() || null;

    return {
      warehouseNo: this.resolveWarehouseNo(),
      startDate: this.startDate(),
      endDate: this.endDate(),
      filterType: filterValue ? this.filterType() : null,
      filterValue,
      take: this.take()
    };
  }

  private buildReturnBranchRequest(): ReturnBranchReportHttpRequest {
    return {
      warehouseNo: this.resolveWarehouseNo(),
      startDate: this.startDate(),
      endDate: this.endDate(),
      stockCode: this.primaryCode().trim(),
      take: this.take()
    };
  }

  private buildNotSoldRequest(): NotSoldProductReportHttpRequest {
    return {
      warehouseNo: this.resolveWarehouseNo(),
      startDate: this.startDate(),
      endDate: this.endDate(),
      productManagerCode: this.primaryCode().trim() || null,
      includeDls: this.includeDls(),
      take: this.take()
    };
  }

  private buildProfitabilityRequest(): ProfitabilityReportHttpRequest {
    return {
      warehouseNo: this.resolveWarehouseNo(),
      startDate: this.startDate(),
      endDate: this.endDate(),
      scope: this.profitScope(),
      filterValue: this.primaryCode().trim() || this.searchText().trim() || null,
      take: this.take()
    };
  }

  private buildCategorySalesAnalysisRequest(): CategorySalesAnalysisHttpRequest {
    return {
      search: this.searchText().trim() || null,
      modelCode: this.modelCode().trim() || null,
      warehouseNo: this.resolveWarehouseNo(),
      startDate: this.startDate(),
      endDate: this.endDate(),
      categoryCode: this.resolveCategoryCode(),
      take: this.take()
    };
  }

  private buildBranchPriceDifferenceRequest(): BranchPriceDifferenceHttpRequest {
    return {
      warehouseNo: this.resolveWarehouseNo(),
      search: this.searchText().trim() || null,
      take: this.take()
    };
  }

  private buildManufacturerSeasonalSalesRequest(): ManufacturerSeasonalSalesHttpRequest {
    return {
      warehouseNo: this.resolveWarehouseNo(),
      pastYear: this.pastYear(),
      presentYear: this.presentYear(),
      manufacturerCode: this.primaryCode().trim() || null,
      take: this.take()
    };
  }

  private buildCountingRequest(): CountingComparisonReportHttpRequest {
    return {
      warehouseNo: this.resolveWarehouseNo(),
      countDate: this.countDate(),
      documentNo: this.primaryCode().trim() || null,
      packageCode: this.modelCode().trim() || null,
      take: this.take()
    };
  }

  private validateRequest(): boolean {
    if (this.selectedReport()==='satis-yil-karsilastirma' && !this.comparison.isValid()) {
      this.failValidation('İkinci dönem için geçerli başlangıç ve bitiş tarihi seçin.');
      return false;
    }
    if (this.usesDateRange()) {
      if (!this.startDate().trim() || !this.endDate().trim()) {
        this.failValidation('Rapor icin baslangic ve bitis tarihi secin.');
        return false;
      }

      if (this.startDate().trim() > this.endDate().trim()) {
        this.failValidation('Baslangic tarihi bitis tarihinden buyuk olamaz.');
        return false;
      }
    }

    if (this.usesSnapshotDate() && !this.reportDate().trim()) {
      this.failValidation('Rapor tarihi secin.');
      return false;
    }

    if (this.usesCountDate() && !this.countDate().trim()) {
      this.failValidation('Sayim tarihi secin.');
      return false;
    }

    if (
      this.usesYearComparison() &&
      (this.pastYear() < 2000 || this.pastYear() > 2100 ||
        this.presentYear() < 2000 || this.presentYear() > 2100 ||
        this.pastYear() === this.presentYear())
    ) {
      this.failValidation('Karsilastirma icin 2000-2100 arasinda iki farkli yil secin.');
      return false;
    }

    if (this.selectedDefinition().requiresWarehouse && this.isAdminUser() && !this.resolveWarehouseNo()) {
      this.failValidation('Bu rapor tek depo ister. Aktif depo veya manuel depo no secin.');
      return false;
    }

    if (this.scope() === 'manual' && !this.resolveWarehouseNo()) {
      this.failValidation('Manuel kapsam icin gecerli bir depo no girin.');
      return false;
    }

    if (
      [
        'tedarikci-son-stok',
        'uretici-son-stok',
        'urun-depo-durum',
        'iadeler-subeler',
        'anlik-fiyat-stok'
      ].includes(this.selectedReport()) &&
      !this.primaryCode().trim()
    ) {
      this.failValidation(`${this.primaryLabel()} zorunludur.`);
      return false;
    }

    if (this.selectedReport() === 'kategori-son-stok' && !this.resolveCategoryCode()) {
      this.failValidation('Kategori Kodu zorunludur.');
      return false;
    }

    if (this.selectedReport() === 'kategori-satis-analizi' && !this.resolveCategoryCode()) {
      this.failValidation('Kategori Kodu zorunludur.');
      return false;
    }

    if (this.selectedReport() === 'uretici-sezonsal-satis' && !this.primaryCode().trim()) {
      this.failValidation('Uretici Kodu zorunludur.');
      return false;
    }

    if (this.usesMissingWarehouseFilters() && !this.getSourceWarehouseNo()) {
      this.failValidation('Kaynak depo no zorunludur.');
      return false;
    }

    return true;
  }

  private failValidation(message: string): void {
    this.rows.set([]);
    this.metrics.set([]);
    this.resultNote.set(null);
    this.lastLoadedAt.set(null);
    this.hasLoadedRows.set(false);
    this.errorMessage.set(message);
  }

  private clearLoadedResult(): void {
    this.activeRequestId++;
    this.rows.set([]);
    this.metrics.set([]);
    this.resultNote.set(null);
    this.errorMessage.set(null);
    this.lastLoadedAt.set(null);
    this.expandedPriceProductKey.set(null);
    this.hasLoadedRows.set(false);
    this.isLoading.set(false);
  }

  private resolveWarehouseNo(): number | undefined {
    if (!this.isAdminUser()) {
      return undefined;
    }

    if (this.scope() === 'all') {
      return undefined;
    }

    if (this.scope() === 'manual') {
      return this.getManualWarehouseNo() ?? undefined;
    }

    return getCurrentWarehouseNo(this.authService.currentUser()) ?? undefined;
  }

  private getManualWarehouseNo(): number | null {
    return toPositiveWarehouseNo(this.manualWarehouseNo());
  }

  private resolveCategoryCode(): string {
    return this.categoryCode().trim() || this.primaryCode().trim();
  }

  private getSourceWarehouseNo(): number | null {
    return toPositiveWarehouseNo(this.sourceWarehouseNo());
  }

  private getTargetWarehouseNo(): number | null {
    return toPositiveWarehouseNo(this.targetWarehouseNo());
  }

  private toLimitedNumber(
    value: string | number,
    minimum: number,
    maximum: number,
    fallback: number
  ): number {
    const numberValue = Number(value);

    if (!Number.isFinite(numberValue)) {
      return fallback;
    }

    return Math.min(maximum, Math.max(minimum, Math.trunc(numberValue)));
  }

  private getToday(): string {
    return formatLocalIsoDate(new Date());
  }

  private getRelativeDate(dayOffset: number): string {
    const date = new Date();
    date.setDate(date.getDate() + dayOffset);
    return formatLocalIsoDate(date);
  }
}
