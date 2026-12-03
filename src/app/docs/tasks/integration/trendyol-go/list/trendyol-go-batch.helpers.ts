import type {
  ITrendyolGoBatchWorkflowApiDto,
  ITrendyolGoBranchPosSyncTaskApiDto,
  ITrendyolGoCatalogPreviewItemApiDto,
  ITrendyolGoDirectPriceStockDispatchResultApiDto,
  ITrendyolGoDirectStoreDispatchResultApiDto,
  ITrendyolGoPriceStockPreviewItemApiDto
} from '@interfaces';
import type { TrendyolGoJsonDto } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';

export type JsonRecord = Record<string, unknown>;
export type TrendyolGoLiveTone = 'info' | 'success' | 'warning' | 'danger';
export type ProductBatchAction =
  | 'create'
  | 'update'
  | 'price-and-inventory'
  | 'sale-on'
  | 'sale-off'
  | 'seller-attributes';
export type PackageAction =
  | 'read'
  | 'unsupplied'
  | 'alternative'
  | 'manual-shipped'
  | 'manual-delivered'
  | 'invoice-link';
export type ClaimAction = 'read' | 'accept' | 'reject' | 'objectionable' | 'objections';
export type PriceStockDispatchMode = 'selected' | 'changed' | 'all-existing';
export type DirectTargetScope = 'single' | 'multiple' | 'all';
export type DirectDispatchModalFilter = 'all' | 'active' | 'succeeded' | 'issues';
export type DirectDispatchStoreClientStage = 'queued' | 'sending' | 'dispatched' | 'cancelled' | 'error';
export type ReadyCatalogItem = ITrendyolGoCatalogPreviewItemApiDto & { barcode: string };

export interface ITrendyolGoDirectDispatchStoreProgress {
  storeId: number;
  warehouseNo: number;
  storeName: string;
  stage: DirectDispatchStoreClientStage;
  result: ITrendyolGoDirectStoreDispatchResultApiDto | null;
  clientError: string | null;
  startedAtMs: number | null;
  dispatchedAtMs: number | null;
}

export interface ITrendyolGoDirectDispatchSession {
  id: number;
  startedAtMs: number;
  modeLabel: string;
  scopeDetail: string;
  autoCreateMissingCatalog: boolean;
  isSending: boolean;
  cancelRequested: boolean;
  currentStoreIndex: number;
  stores: ITrendyolGoDirectDispatchStoreProgress[];
}

export interface ITrendyolGoStoreStageBadge {
  label: string;
  detail: string;
  tone: TrendyolGoLiveTone | 'neutral';
  isPending: boolean;
  isConnectionIssue: boolean;
}

export interface ITrendyolGoStoreErrorGroup {
  reason: string;
  count: number;
}

export interface ITrendyolGoStoreBatchSummaryItem {
  batchRequestId: string;
  kindLabel: string;
  statusLabel: string;
  tone: TrendyolGoLiveTone | 'neutral';
  succeededCount: number | null;
  failedCount: number | null;
  alternateBarcodeRecoveredCount: number;
  catalogCreatedCount: number;
  detail: string;
}

export interface ITrendyolGoStoreAggregatedMetrics {
  totalBatchCount: number;
  completedBatchCount: number;
  succeededItemCount: number;
  failedItemCount: number;
  alternateBarcodeRecoveredCount: number;
  catalogCreatedCount: number;
  hasProductCounts: boolean;
  errorGroups: ITrendyolGoStoreErrorGroup[];
  errorDetails: string[];
  batches: ITrendyolGoStoreBatchSummaryItem[];
}

export interface ITrendyolGoModalStoreRowView {
  storeId: number;
  warehouseNo: number;
  storeName: string;
  itemCount: number;
  stage: DirectDispatchStoreClientStage;
  overallTone: TrendyolGoLiveTone | 'neutral';
  overallCategory: 'active' | 'succeeded' | 'issues';
  hasConnectionIssue: boolean;
  trendyol: ITrendyolGoStoreStageBadge;
  branchPos: ITrendyolGoStoreStageBadge;
  batchRequestIds: string[];
  catalogBatchRequestIds: string[];
  metrics: ITrendyolGoStoreAggregatedMetrics;
}

export interface ITrendyolGoModalSessionSummary {
  totalCount: number;
  sentCount: number;
  activeCount: number;
  succeededCount: number;
  issueCount: number;
  connectionIssueCount: number;
  totalItemsDispatched: number;
  totalSucceededItems: number;
  totalFailedItems: number;
  totalAlternateRecoveredItems: number;
  totalCatalogCreatedItems: number;
  hasItemCounts: boolean;
  progressPercent: number;
  isActive: boolean;
  activeStoreLabel: string;
  headline: string;
  subtitle: string;
  tone: TrendyolGoLiveTone;
}

export interface ITrendyolGoBatchSummary {
  status: string;
  statusLabel: string;
  statusTone: 'success' | 'warning' | 'danger';
  batchRequestType: string;
  itemCount: number;
  failedItemCount: number;
  successItemCount: number;
  formattedDate: string;
  rawStatus: string;
}

export interface ITrendyolGoOrderLineView {
  barcode: string;
  stockCode: string;
  name: string;
  quantity: string;
  unitPrice: string;
  totalPrice: string;
  status: string;
}

export interface ITrendyolGoBatchFailedItemView {
  barcode: string;
  reasons: string[];
}

export interface ITrendyolGoInvoiceLimitSummary {
  minAmount: number | null;
  maxAmount: number | null;
  suggestedAmount: number | null;
}

export interface ITrendyolGoDirectStoreLiveStatus {
  label: string;
  tone: TrendyolGoLiveTone;
  isPending: boolean;
  detailText: string;
}

export interface ITrendyolGoDirectDispatchLiveSummary {
  tone: TrendyolGoLiveTone;
  title: string;
  subtitle: string;
  isPending: boolean;
  pendingCount: number;
  succeededCount: number;
  warningCount: number;
  failedCount: number;
}

export interface TrendyolGoBatchSummaryInput {
  status: string;
  statusTone: 'success' | 'warning' | 'danger';
}

export function isTrendyolGoRecord(value: unknown): value is JsonRecord {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function readTrendyolGoPath(record: JsonRecord, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((current, key) => (isTrendyolGoRecord(current) ? current[key] : undefined), record);
}

export function getTrendyolGoTextValue(record: JsonRecord, ...paths: string[]): string {
  for (const path of paths) {
    const value = readTrendyolGoPath(record, path);
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }
  }
  return '';
}

export function getTrendyolGoNumericValue(
  record: JsonRecord | TrendyolGoJsonDto | null | undefined,
  ...paths: string[]
): number | null {
  if (!isTrendyolGoRecord(record)) {
    return null;
  }

  for (const path of paths) {
    const rawValue = readTrendyolGoPath(record, path);
    const value = Number(rawValue);
    if (rawValue !== null && rawValue !== undefined && rawValue !== '' && Number.isFinite(value)) {
      return value;
    }
  }
  return null;
}

export function extractTrendyolGoRows(response: TrendyolGoJsonDto | null): JsonRecord[] {
  if (Array.isArray(response)) {
    return response.filter((item): item is JsonRecord => isTrendyolGoRecord(item));
  }

  if (!isTrendyolGoRecord(response)) {
    return [];
  }

  for (const key of ['content', 'items', 'orders', 'packages', 'results']) {
    const value = response[key];
    if (Array.isArray(value)) {
      return value.filter((item): item is JsonRecord => isTrendyolGoRecord(item));
    }
  }

  const data = response['data'];
  return isTrendyolGoRecord(data) ? extractTrendyolGoRows(data) : [];
}

export function extractTrendyolGoBatchIds(responses: readonly JsonRecord[] | null | undefined): string[] {
  return Array.from(
    new Set(
      (responses ?? []).flatMap((response) => {
        const value =
          readTrendyolGoPath(response, 'batchRequestId') ??
          readTrendyolGoPath(response, 'batchRequestID') ??
          readTrendyolGoPath(response, 'batchId') ??
          readTrendyolGoPath(response, 'response.batchRequestId') ??
          readTrendyolGoPath(response, 'response.batchRequestID');
        return typeof value === 'string' && value.trim()
          ? [value.trim()]
          : typeof value === 'number' && Number.isFinite(value)
            ? [String(value)]
            : [];
      })
    )
  );
}

export function extractTrendyolGoOrderLines(record: JsonRecord): ITrendyolGoOrderLineView[] {
  let rawLines: unknown[] = [];

  for (const key of ['lines', 'items', 'orderLines', 'packageItems']) {
    if (Array.isArray(record[key])) {
      rawLines = record[key] as unknown[];
      break;
    }
  }

  if (!rawLines.length && Array.isArray(record['packages']) && isTrendyolGoRecord(record['packages'][0])) {
    const firstPkg = record['packages'][0] as JsonRecord;
    for (const key of ['lines', 'items', 'packageItems']) {
      if (Array.isArray(firstPkg[key])) {
        rawLines = firstPkg[key] as unknown[];
        break;
      }
    }
  }

  if (!rawLines.length && isTrendyolGoRecord(record['data'])) {
    return extractTrendyolGoOrderLines(record['data'] as JsonRecord);
  }

  return rawLines
    .filter((item): item is JsonRecord => isTrendyolGoRecord(item))
    .map((line) => {
      const product = isTrendyolGoRecord(line['product']) ? (line['product'] as JsonRecord) : {};
      const barcode =
        getTrendyolGoTextValue(line, 'barcode', 'productBarcode') ||
        getTrendyolGoTextValue(product, 'barcode', 'productBarcode') ||
        '-';
      const stockCode =
        getTrendyolGoTextValue(line, 'stockCode', 'merchantSku', 'sku', 'productCode') ||
        getTrendyolGoTextValue(product, 'stockCode', 'merchantSku', 'sku') ||
        '-';
      const name =
        getTrendyolGoTextValue(line, 'productName', 'name', 'title', 'description') ||
        getTrendyolGoTextValue(product, 'productName', 'name', 'title') ||
        '-';
      const qtyNum = getTrendyolGoNumericValue(line, 'quantity', 'amount', 'count');
      const itemsArray = Array.isArray(line['items']) ? line['items'] : null;
      const quantity =
        qtyNum !== null ? String(qtyNum) : itemsArray ? String(itemsArray.length) : '-';
      const priceVal = getTrendyolGoNumericValue(line, 'price', 'unitPrice', 'sellingPrice', 'amount');
      const totalVal = getTrendyolGoNumericValue(line, 'totalPrice', 'totalAmount', 'lineTotal');
      const computedTotal =
        totalVal !== null
          ? totalVal
          : priceVal !== null && qtyNum !== null
            ? priceVal * qtyNum
            : priceVal;
      const status =
        getTrendyolGoTextValue(line, 'status', 'orderLineItemStatusName', 'lineStatus') || '-';

      return {
        barcode,
        stockCode,
        name,
        quantity,
        unitPrice:
          priceVal !== null
            ? `${priceVal.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`
            : '-',
        totalPrice:
          computedTotal !== null
            ? `${computedTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`
            : '-',
        status
      };
    });
}

export function getTrendyolGoOrderNumber(order: JsonRecord): string {
  return getTrendyolGoTextValue(order, 'orderNumber', 'orderNo', 'order.number', 'id');
}

export function getTrendyolGoPackageId(order: JsonRecord): string {
  const direct = getTrendyolGoTextValue(order, 'packageId', 'package.id', 'shipmentPackageId');
  if (direct) {
    return direct;
  }
  const packages = order['packages'];
  return Array.isArray(packages) && isTrendyolGoRecord(packages[0])
    ? getTrendyolGoTextValue(packages[0], 'packageId', 'id')
    : '';
}

export function getTrendyolGoOrderId(order: JsonRecord): string {
  return getTrendyolGoTextValue(order, 'orderId', 'order.id', 'id');
}

export function getTrendyolGoOrderStatus(order: JsonRecord): string {
  return getTrendyolGoTextValue(order, 'status', 'orderStatus', 'package.status') || '-';
}

export function getTrendyolGoOrderStatusLabel(rawStatus: string): string {
  const normalized = rawStatus.trim();
  const map: Record<string, string> = {
    Created: 'Yeni',
    Picking: 'Hazırlanıyor',
    Invoiced: 'Faturalandı',
    Shipped: 'Yolda',
    Delivered: 'Teslim Edildi',
    Cancelled: 'İptal',
    Returned: 'İade',
    UnPacked: 'Paketlenmedi',
    UnSupplied: 'Tedarik Edilemedi'
  };
  return map[normalized] || normalized || '-';
}

export function formatTrendyolGoEnvironmentLabel(env: string | null | undefined): string {
  const normalized = (env || '').trim().toLowerCase();
  if (!normalized) return '';
  if (normalized === 'production' || normalized === 'prod' || normalized === 'live') return 'Canlı';
  if (normalized === 'stage' || normalized === 'staging' || normalized === 'sandbox' || normalized === 'test') return 'Test';
  return env!.trim();
}

export function formatTrendyolGoPreviewItemStatusLabel(status: string | null | undefined): string {
  const normalized = (status || '').trim();
  const map: Record<string, string> = {
    Ready: 'Hazır',
    Skipped: 'Atlandı',
    Unchanged: 'Değişmedi',
    Existing: 'Mevcut',
    MappingRequired: 'Eşleme Gerekli',
    Blocked: 'Engelli',
    Failed: 'Hatalı'
  };
  return map[normalized] || normalized || '-';
}

export function formatTrendyolGoSnapshotStatusLabel(status: string | null | undefined): string {
  const normalized = (status || '').trim();
  const map: Record<string, string> = {
    Preparing: 'Hazırlanıyor',
    Refreshing: 'Yenileniyor',
    Ready: 'Hazır',
    Failed: 'Hata'
  };
  return map[normalized] || normalized || '-';
}

export function formatTrendyolGoSettingSourceLabel(source: string | null | undefined): string {
  const normalized = (source || '').trim().toLowerCase();
  if (normalized === 'database' || normalized === 'db') return 'Veritabanı';
  if (normalized === 'config' || normalized === 'configuration' || normalized === 'appsettings') return 'Sistem Ayarı';
  if (normalized === 'default') return 'Varsayılan';
  return source?.trim() || '-';
}

export function formatTrendyolGoBatchRequestTypeLabel(type: string | null | undefined): string {
  const raw = (type || '').trim();
  if (!raw) return '';
  const lower = raw.toLowerCase();
  if (lower.includes('price') || lower.includes('inventory')) return 'Fiyat ve Stok';
  if (lower.includes('onboard') || lower.includes('create')) return 'Ürün Oluşturma';
  if (lower.includes('update')) return 'Ürün Güncelleme';
  if (lower.includes('sale') || lower.includes('status')) return 'Satış Durumu';
  return raw;
}

export function getTrendyolGoOrderStatusTone(
  rawStatus: string
): 'info' | 'warning' | 'success' | 'danger' | 'neutral' {
  const normalized = rawStatus.trim().toLowerCase();
  if (normalized === 'created' || normalized === 'unpacked') return 'info';
  if (normalized === 'picking' || normalized === 'shipped') return 'warning';
  if (normalized === 'invoiced' || normalized === 'delivered') return 'success';
  if (normalized === 'cancelled' || normalized === 'unsupplied' || normalized === 'returned') return 'danger';
  return 'neutral';
}

export function getTrendyolGoCustomerName(order: JsonRecord): string {
  const fullName = getTrendyolGoTextValue(order, 'customerName', 'customer.name', 'customer.fullName');
  if (fullName) {
    return fullName;
  }
  return (
    [getTrendyolGoTextValue(order, 'customer.firstName'), getTrendyolGoTextValue(order, 'customer.lastName')]
      .filter(Boolean)
      .join(' ') || '-'
  );
}

export function getTrendyolGoOrderDate(order: JsonRecord): string {
  const value =
    readTrendyolGoPath(order, 'orderDate') ??
    readTrendyolGoPath(order, 'createdDate') ??
    readTrendyolGoPath(order, 'createdAt');
  if (value === null || value === undefined || value === '') {
    return '-';
  }
  const date = new Date(
    typeof value === 'number' && value < 10_000_000_000 ? value * 1000 : (value as string | number)
  );
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('tr-TR');
}

export function getTrendyolGoOrderAmount(order: JsonRecord): string {
  const value = getTrendyolGoNumericValue(order, 'totalAmount', 'totalPrice', 'invoiceAmount', 'price');
  return value === null
    ? '-'
    : `${value.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
}

export function parseTrendyolGoBatchFailedItems(batchResult: unknown): ITrendyolGoBatchFailedItemView[] {
  if (!isTrendyolGoRecord(batchResult) || !Array.isArray(batchResult['items'])) {
    return [];
  }

  const failed: ITrendyolGoBatchFailedItemView[] = [];
  for (const rawItem of batchResult['items']) {
    if (!isTrendyolGoRecord(rawItem)) continue;
    const status = typeof rawItem['status'] === 'string' ? rawItem['status'].toUpperCase() : '';
    if (status !== 'FAILED') continue;

    const reasons = Array.isArray(rawItem['failureReasons'])
      ? rawItem['failureReasons'].map((r) => String(r || '').trim()).filter(Boolean)
      : [];
    const reqItem = isTrendyolGoRecord(rawItem['requestItem']) ? rawItem['requestItem'] : {};
    const product = isTrendyolGoRecord(reqItem['product']) ? reqItem['product'] : {};
    const barcode =
      getTrendyolGoTextValue(rawItem, 'barcode') ||
      getTrendyolGoTextValue(product, 'productBarcode', 'barcode') ||
      getTrendyolGoTextValue(reqItem, 'barcode') ||
      '-';

    failed.push({
      barcode,
      reasons: reasons.length ? reasons : ['Bilinmeyen hata']
    });
  }

  return failed;
}

export function parseTrendyolGoMissingCatalogInfo(
  batchResult: unknown,
  fallbackStoreId: number | null
): { storeId: number | null; barcodes: string[] } {
  if (!batchResult || typeof batchResult !== 'object') {
    return { storeId: null, barcodes: [] };
  }

  const res = batchResult as Record<string, unknown>;
  const items = Array.isArray(res['items']) ? (res['items'] as Record<string, unknown>[]) : [];
  const barcodesSet = new Set<string>();
  let detectedStoreId: number | null = null;

  for (const item of items) {
    if (item['status'] !== 'FAILED') continue;

    const reasons = Array.isArray(item['failureReasons'])
      ? (item['failureReasons'] as unknown[]).map((r) => String(r || '').toLowerCase())
      : [];

    const isMissing = reasons.some(
      (r) =>
        r.includes('bulunamadı') ||
        r.includes('bulunamadi') ||
        r.includes('not found') ||
        r.includes('katalog')
    );

    if (!isMissing) continue;

    const reqItem = (item['requestItem'] as Record<string, unknown>) || {};
    const product = (reqItem['product'] as Record<string, unknown>) || {};

    let barcode =
      typeof item['barcode'] === 'string' && item['barcode'].trim()
        ? item['barcode'].trim()
        : typeof product['productBarcode'] === 'string' && product['productBarcode'].trim()
          ? product['productBarcode'].trim()
          : typeof reqItem['barcode'] === 'string' && reqItem['barcode'].trim()
            ? reqItem['barcode'].trim()
            : '';

    if (!barcode && reasons.length > 0) {
      const match = reasons[0]?.match(/(\d{4,18})\s*barkod/i);
      if (match?.[1]) {
        barcode = match[1];
      }
    }

    if (barcode) {
      barcodesSet.add(barcode);
    }

    if (!detectedStoreId) {
      const storeIdVal = product['storeId'] ?? reqItem['storeId'];
      if (typeof storeIdVal === 'number' && storeIdVal > 0) {
        detectedStoreId = storeIdVal;
      } else if (reasons.length > 0) {
        const storeMatch = reasons[0]?.match(/storeid:\s*(\d+)/i);
        if (storeMatch?.[1]) {
          detectedStoreId = Number(storeMatch[1]);
        }
      }
    }
  }

  return {
    storeId: detectedStoreId || fallbackStoreId,
    barcodes: Array.from(barcodesSet)
  };
}

export function parseTrendyolGoBatchSummary(result: unknown): ITrendyolGoBatchSummary | null {
  if (!isTrendyolGoRecord(result)) {
    return null;
  }

  const rawStatus = (typeof result['status'] === 'string' ? result['status'] : '').toUpperCase();
  const batchRequestType = typeof result['batchRequestType'] === 'string' ? result['batchRequestType'] : '';

  let itemCount = typeof result['itemCount'] === 'number' ? result['itemCount'] : 0;
  if (!itemCount && Array.isArray(result['items'])) {
    itemCount = result['items'].length;
  }

  let failedItemCount = typeof result['failedItemCount'] === 'number' ? result['failedItemCount'] : 0;
  if (!failedItemCount && Array.isArray(result['items'])) {
    failedItemCount = result['items'].filter(
      (it) => isTrendyolGoRecord(it) && typeof it['status'] === 'string' && it['status'].toUpperCase() === 'FAILED'
    ).length;
  }

  const successItemCount = Math.max(0, itemCount - failedItemCount);
  let statusLabel = rawStatus;
  let statusTone: 'success' | 'warning' | 'danger' = 'warning';

  if (rawStatus === 'COMPLETED' || rawStatus === 'SUCCESS') {
    if (failedItemCount === 0) {
      statusLabel = 'Tamamlandı';
      statusTone = 'success';
    } else {
      statusLabel = `Kısmi Tamamlandı (${failedItemCount} Hata)`;
      statusTone = 'warning';
    }
  } else if (rawStatus === 'IN_PROGRESS' || rawStatus === 'PROCESSING') {
    statusLabel = 'İşleniyor...';
    statusTone = 'warning';
  } else if (rawStatus === 'FAILED') {
    statusLabel = 'Başarısız';
    statusTone = 'danger';
  } else if (!rawStatus) {
    statusLabel = 'Bilinmiyor';
    statusTone = 'warning';
  }

  let formattedDate = '';
  const creationDate = result['creationDate'] || result['creation_date'] || result['lastModification'];
  if (typeof creationDate === 'number' && creationDate > 0) {
    formattedDate = new Date(creationDate).toLocaleString('tr-TR', {
      dateStyle: 'short',
      timeStyle: 'medium'
    });
  } else if (typeof creationDate === 'string' && creationDate.trim()) {
    const parsed = new Date(creationDate);
    if (!Number.isNaN(parsed.getTime())) {
      formattedDate = parsed.toLocaleString('tr-TR', {
        dateStyle: 'short',
        timeStyle: 'medium'
      });
    }
  }

  return {
    status: rawStatus,
    statusLabel,
    statusTone,
    batchRequestType,
    itemCount,
    failedItemCount,
    successItemCount,
    formattedDate,
    rawStatus
  };
}

export function buildTrendyolGoProductBatchTemplate(action: ProductBatchAction, storeId: number): string {
  const templates: Record<ProductBatchAction, unknown> = {
    'price-and-inventory': {
      items: [{ barcode: '8690000000001', storeId, quantity: 10, sellingPrice: 99.9, originalPrice: 99.9 }]
    },
    create: {
      items: [
        {
          barcode: '8690000000001',
          title: 'Ornek Urun Adi',
          productMainId: 'STK-001',
          brandId: 100,
          categoryId: 200,
          quantity: 10,
          stockCode: 'STK-001',
          dimensionalWeight: 1,
          description: 'Urun aciklamasi',
          currencyType: 'TRY',
          listPrice: 99.9,
          salePrice: 99.9,
          vatRate: 10,
          images: [{ url: 'https://cdn.example.com/product.jpg' }],
          attributes: []
        }
      ]
    },
    update: {
      items: [
        {
          barcode: '8690000000001',
          title: 'Guncel Urun Adi',
          productMainId: 'STK-001',
          brandId: 100,
          categoryId: 200,
          stockCode: 'STK-001',
          dimensionalWeight: 1,
          description: 'Guncel aciklama',
          vatRate: 10
        }
      ]
    },
    'sale-on': { items: [{ barcode: '8690000000001', storeId }] },
    'sale-off': { items: [{ barcode: '8690000000001', storeId }] },
    'seller-attributes': {
      items: [{ barcode: '8690000000001', attributes: [{ attributeId: 1, customAttributeValue: 'Deger' }] }]
    }
  };
  return JSON.stringify(templates[action], null, 2);
}

export function buildTrendyolGoPackageTemplate(action: PackageAction): string | null {
  if (action === 'unsupplied') {
    return JSON.stringify({ lines: [{ lineId: 12345, quantity: 1 }], reasonId: 500 }, null, 2);
  }
  if (action === 'alternative') {
    return JSON.stringify(
      { lines: [{ lineId: 12345, alternativeBarcode: '8690000000002', quantity: 1 }] },
      null,
      2
    );
  }
  if (action === 'invoice-link') {
    return JSON.stringify(
      { invoiceLink: 'https://fatura.example.com/e-arsiv.pdf', shipmentPackageId: 123456 },
      null,
      2
    );
  }
  return null;
}

export function buildTrendyolGoClaimTemplate(action: ClaimAction): string | null {
  if (action === 'accept') {
    return JSON.stringify({ claimLineItemIdList: ['claim-item-id-1'] }, null, 2);
  }
  if (action === 'reject' || action === 'objections') {
    return JSON.stringify(
      {
        claimIssueReasonId: 1,
        claimItemIdList: ['claim-item-id-1'],
        description: 'Itiraz / red aciklamasi'
      },
      null,
      2
    );
  }
  return null;
}

export function formatTrendyolGoBatchWorkflowLabel(item: ITrendyolGoBatchWorkflowApiDto): string {
  if (item.status === 'Succeeded') return 'Tamamlandı';
  if (item.status === 'PartiallySucceeded') return 'Kısmi Hata';
  if (item.status === 'Failed') return 'Hata';
  if (item.kind === 'CatalogThenPriceStock') {
    return item.status === 'Processing' ? 'Katalog Kontrol Ediliyor' : 'Trendyol Kataloğu İşliyor';
  }
  if (item.kind === 'SaleStatus') {
    return item.status === 'Processing' ? 'Kapatma Kontrol Ediliyor' : 'Satış Kapatma İşleniyor';
  }
  return item.status === 'Processing' ? 'Sonuç Kontrol Ediliyor' : 'Trendyol İşliyor';
}

export function formatTrendyolGoBatchWorkflowKindLabel(item: ITrendyolGoBatchWorkflowApiDto): string {
  if (item.kind === 'CatalogThenPriceStock') return 'Katalog → Fiyat/Stok';
  if (item.kind === 'SaleStatus') return 'Satış Kapatma';
  return 'Fiyat ve Stok';
}

export function calculateTrendyolGoPriceDelta(item: ITrendyolGoPriceStockPreviewItemApiDto): number | null {
  if (item.mikroPrice === null || item.trendyolPrice === null) {
    return null;
  }
  const diff = Number((item.mikroPrice - item.trendyolPrice).toFixed(2));
  return Math.abs(diff) < 0.005 ? 0 : diff;
}

export function calculateTrendyolGoStockDelta(item: ITrendyolGoPriceStockPreviewItemApiDto): number | null {
  if (item.mikroQuantity === null || item.trendyolQuantity === null) {
    return null;
  }
  const diff = Number((item.mikroQuantity - item.trendyolQuantity).toFixed(3));
  return Math.abs(diff) < 0.0005 ? 0 : diff;
}

export function splitTrendyolGoIdentifiers(value: string): string[] {
  return Array.from(new Set(value.split(/[\s,;]+/).map((item) => item.trim()).filter(Boolean)));
}

export function toTrendyolGoTimestamp(value: string, endOfDay: boolean): number | null {
  if (!value) {
    return null;
  }
  const date = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}`);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

export function formatTrendyolGoDateIso(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function shortTrendyolGoBatchId(batchId: string): string {
  if (!batchId || batchId.length <= 16) {
    return batchId;
  }

  return `${batchId.slice(0, 8)}...${batchId.slice(-6)}`;
}

export function isTrendyolGoCatalogPending(
  result: ITrendyolGoDirectStoreDispatchResultApiDto
): boolean {
  return result.workflowStatus === 'CatalogAndPriceStockQueued';
}

export function formatTrendyolGoDirectStoreStatusLabel(
  result: ITrendyolGoDirectStoreDispatchResultApiDto
): string {
  if (result.workflowStatus === 'QueuedWithWarnings') {
    return `Kuyrukta (uyarı): ${result.errorMessage || 'Bazı ürünler gönderilmedi'}`;
  }

  if (result.success) {
    if (result.workflowStatus === 'CatalogAndPriceStockQueued') {
      return 'Katalog ve fiyat/stok bekleniyor';
    }
    if (result.workflowStatus === 'SaleOffQueued') {
      return 'Satış kapatma bekleniyor';
    }
    if (result.workflowStatus === 'PriceStockAndSaleOffQueued') {
      return 'Fiyat/stok ve kapatma bekleniyor';
    }
    return 'Trendyol onayı bekleniyor';
  }

  if (isTrendyolGoCatalogPending(result)) {
    return 'Katalog onayı bekleniyor';
  }

  return `Hata: ${result.errorMessage || 'Gönderim tamamlanamadı'}`;
}

export function resolveTrendyolGoBatchChipTone(
  batchId: string,
  workflowByBatchId: ReadonlyMap<string, ITrendyolGoBatchWorkflowApiDto>,
  manualSummary?: TrendyolGoBatchSummaryInput | null
): TrendyolGoLiveTone {
  if (manualSummary) {
    if (manualSummary.statusTone === 'success') return 'success';
    if (manualSummary.statusTone === 'danger') return 'danger';
    if (manualSummary.status === 'COMPLETED' || manualSummary.status === 'SUCCESS') return 'warning';
  }

  const wf = workflowByBatchId.get(batchId);
  if (wf) {
    if (wf.status === 'Succeeded') return 'success';
    if (wf.status === 'PartiallySucceeded') return 'warning';
    if (wf.status === 'Failed') return 'danger';
  }

  return 'info';
}

export function resolveTrendyolGoDirectStoreLiveStatus(
  sr: ITrendyolGoDirectStoreDispatchResultApiDto,
  workflowByBatchId: ReadonlyMap<string, ITrendyolGoBatchWorkflowApiDto>,
  getManualBatchSummary: (batchId: string) => TrendyolGoBatchSummaryInput | null
): ITrendyolGoDirectStoreLiveStatus {
  if (!sr.success && !isTrendyolGoCatalogPending(sr) && sr.workflowStatus !== 'QueuedWithWarnings') {
    return {
      label: 'Hata Oluştu',
      tone: 'danger',
      isPending: false,
      detailText: sr.errorMessage || 'Gönderim tamamlanamadı'
    };
  }

  const allBatchIds = [
    ...(sr.batchRequestIds || []),
    ...(sr.catalogBatchRequestIds || [])
  ];

  if (allBatchIds.length === 0) {
    if (sr.workflowStatus === 'QueuedWithWarnings') {
      return {
        label: 'Uyarı ile Kuyrukta',
        tone: 'warning',
        isPending: false,
        detailText: sr.errorMessage || 'Bazı ürünler gönderilmedi'
      };
    }

    return {
      label: sr.success ? 'Tamamlandı' : formatTrendyolGoDirectStoreStatusLabel(sr),
      tone: sr.success ? 'success' : 'warning',
      isPending: false,
      detailText: sr.errorMessage || ''
    };
  }

  const tones = allBatchIds.map((id) =>
    resolveTrendyolGoBatchChipTone(id, workflowByBatchId, getManualBatchSummary(id))
  );
  const hasPending = tones.some((tone) => tone === 'info');
  const hasDanger = tones.some((tone) => tone === 'danger');
  const hasWarning = tones.some((tone) => tone === 'warning');

  const workflowDetails = allBatchIds
    .map((id) => workflowByBatchId.get(id))
    .filter((wf): wf is ITrendyolGoBatchWorkflowApiDto => !!wf)
    .map((wf) => wf.lastError || wf.resultSummary || '')
    .filter(Boolean);

  if (hasPending) {
    return {
      label: formatTrendyolGoDirectStoreStatusLabel(sr),
      tone: isTrendyolGoCatalogPending(sr) ? 'warning' : 'info',
      isPending: true,
      detailText: workflowDetails[0] || sr.errorMessage || 'Trendyol onayı bekleniyor'
    };
  }

  if (hasDanger) {
    return {
      label: 'Hata Oluştu',
      tone: 'danger',
      isPending: false,
      detailText: workflowDetails[0] || sr.errorMessage || 'Gönderim işleminde hata oluştu'
    };
  }

  if (hasWarning || sr.workflowStatus === 'QueuedWithWarnings') {
    return {
      label: 'Kısmi Hata',
      tone: 'warning',
      isPending: false,
      detailText: workflowDetails[0] || sr.errorMessage || 'Bazı ürünlerde uyarı veya hata var'
    };
  }

  return {
    label: 'Başarıyla Tamamlandı',
    tone: 'success',
    isPending: false,
    detailText: workflowDetails[0] || 'Tüm işlemler başarıyla tamamlandı'
  };
}

export function buildTrendyolGoDirectDispatchSummary(
  res: ITrendyolGoDirectPriceStockDispatchResultApiDto,
  workflowByBatchId: ReadonlyMap<string, ITrendyolGoBatchWorkflowApiDto>,
  getManualBatchSummary: (batchId: string) => TrendyolGoBatchSummaryInput | null
): ITrendyolGoDirectDispatchLiveSummary {
  const statuses = res.storeResults.map((sr) =>
    resolveTrendyolGoDirectStoreLiveStatus(sr, workflowByBatchId, getManualBatchSummary)
  );
  const pendingCount = statuses.filter((s) => s.isPending).length;
  const succeededCount = statuses.filter((s) => !s.isPending && s.tone === 'success').length;
  const warningCount = statuses.filter((s) => !s.isPending && s.tone === 'warning').length;
  const failedCount = statuses.filter((s) => !s.isPending && s.tone === 'danger').length;

  let tone: TrendyolGoLiveTone = 'info';
  let title = 'Gönderim İşleniyor';
  if (pendingCount === 0) {
    if (failedCount > 0 && succeededCount === 0 && warningCount === 0) {
      tone = 'danger';
      title = 'Gönderim Başarısız';
    } else if (failedCount > 0 || warningCount > 0) {
      tone = 'warning';
      title = 'Gönderim Kısmi Hata ile Tamamlandı';
    } else {
      tone = 'success';
      title = 'Trendyol Go Gönderimi Tamamlandı';
    }
  }

  const subtitle = pendingCount > 0
    ? `${res.targetStoresCount} mağaza, ${res.totalItemsDispatched} ürün işleniyor (${succeededCount}/${res.storeResults.length} tamamlandı).`
    : `${res.targetStoresCount} mağaza, ${res.totalItemsDispatched} ürün tamamlandı.`;

  return {
    tone,
    title,
    subtitle,
    isPending: pendingCount > 0,
    pendingCount,
    succeededCount,
    warningCount,
    failedCount
  };
}

export function classifyTrendyolGoBranchConnectionError(error: string | null | undefined): {
  isConnectionIssue: boolean;
  shortMessage: string;
} {
  const raw = (error || '').trim();
  const lower = raw.toLocaleLowerCase('tr-TR');
  if (!raw) {
    return { isConnectionIssue: false, shortMessage: '' };
  }

  if (lower.includes('no configured postgresql host') || lower.includes('host is empty')) {
    return {
      isConnectionIssue: true,
      shortMessage: 'Şube kasa IP adresi tanımlı değil'
    };
  }

  if (
    lower.includes('failed to connect') ||
    lower.includes('connection refused') ||
    lower.includes('timed out') ||
    lower.includes('timeout') ||
    lower.includes('no route') ||
    lower.includes('unreachable') ||
    lower.includes('socket') ||
    lower.includes('host') ||
    lower.includes('network') ||
    lower.includes('baglanti') ||
    lower.includes('bağlantı') ||
    lower.includes('npgsql')
  ) {
    return {
      isConnectionIssue: true,
      shortMessage: 'Şube kasasına bağlantı yok'
    };
  }

  return {
    isConnectionIssue: false,
    shortMessage: raw.length > 90 ? `${raw.slice(0, 87)}...` : raw
  };
}

export function classifyTrendyolGoUpstreamConnectionError(error: string | null | undefined): {
  isConnectionIssue: boolean;
  shortMessage: string;
} {
  const raw = (error || '').trim();
  const lower = raw.toLocaleLowerCase('tr-TR');
  if (!raw) {
    return { isConnectionIssue: false, shortMessage: 'Gönderim tamamlanamadı' };
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('status: 0') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('504') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('zaman asimi') ||
    lower.includes('zaman aşımı') ||
    lower.includes('baglanti') ||
    lower.includes('bağlantı') ||
    lower.includes('network') ||
    lower.includes('ulasilamiyor') ||
    lower.includes('ulaşılamıyor')
  ) {
    return {
      isConnectionIssue: true,
      shortMessage: 'Trendyol Go bağlantısı kurulamadı'
    };
  }

  return {
    isConnectionIssue: false,
    shortMessage: raw.length > 95 ? `${raw.slice(0, 92)}...` : raw
  };
}

function parseUtcTimestampMs(value: string | null | undefined): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export interface ITrendyolGoWorkflowItemCounts {
  succeededCount: number | null;
  failedCount: number | null;
  alternateBarcodeRecoveredCount: number;
  catalogCreatedCount: number;
}

export function parseTrendyolGoWorkflowCounts(
  wf: ITrendyolGoBatchWorkflowApiDto
): ITrendyolGoWorkflowItemCounts {
  const summary = wf.resultSummary || '';
  const error = wf.lastError || '';

  const readMatch = (text: string, regex: RegExp): number | null => {
    const match = text.match(regex);
    if (!match?.[1]) return null;
    const parsed = Number(match[1]);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const succeededCount =
    typeof wf.succeededItemCount === 'number'
      ? wf.succeededItemCount
      : readMatch(summary, /Basarili\s*=\s*(\d+)/i);

  const failedCount =
    typeof wf.failedItemCount === 'number'
      ? wf.failedItemCount
      : readMatch(summary, /Hatali\s*=\s*(\d+)/i) ?? readMatch(error, /Hatali\s*=\s*(\d+)/i);

  const alternateBarcodeRecoveredCount =
    typeof wf.alternateBarcodeRecoveredCount === 'number'
      ? wf.alternateBarcodeRecoveredCount
      : readMatch(summary, /Farkli\s+barkodla\s+kayitli\s+(\d+)\s+urun/i) ?? 0;

  const catalogCreatedCount =
    typeof wf.catalogCreatedCount === 'number'
      ? wf.catalogCreatedCount
      : readMatch(summary, /Katalogda\s+olmayan\s+(\d+)\s+urun/i) ?? 0;

  return {
    succeededCount,
    failedCount,
    alternateBarcodeRecoveredCount,
    catalogCreatedCount
  };
}

function normalizeStoreErrorReason(rawEntry: string): { reason: string; count: number } | null {
  let cleaned = rawEntry
    .replace(/^Trendyol Go batch basarisiz\.\s*/i, '')
    .replace(/^Hatali\s*=\s*\d+\.\s*/i, '')
    .replace(/^Otomatik katalog:\s*/i, 'Otomatik katalog: ')
    .trim();

  if (!cleaned) {
    return null;
  }

  let count = 1;
  const trailingCountMatch = cleaned.match(/\s*\((\d+)\s*(?:urun|ürün|adet)\)\s*$/i);
  if (trailingCountMatch?.[1]) {
    const parsedCount = Number(trailingCountMatch[1]);
    if (Number.isFinite(parsedCount) && parsedCount > 0) {
      count = parsedCount;
      cleaned = cleaned.slice(0, trailingCountMatch.index).trim();
    }
  }

  // Strip specific leading barcode/product prefix when grouping identical errors across batches
  const normalizedCategory = cleaned
    .replace(/^\d{6,18}\s*(?:barkodlu\s*)?/i, '')
    .replace(/\b\d{8,18}\s*barkodlu\b/gi, 'Barkodlu')
    .replace(/\bstoreId\s*:\s*\d+\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    reason: normalizedCategory || cleaned,
    count
  };
}

function aggregateStoreWorkflowMetrics(
  store: ITrendyolGoDirectDispatchStoreProgress,
  initialBatchIds: readonly string[],
  catalogBatchIds: readonly string[],
  workflows: readonly ITrendyolGoBatchWorkflowApiDto[]
): ITrendyolGoStoreAggregatedMetrics {
  const initialIdSet = new Set([...initialBatchIds, ...catalogBatchIds]);
  const itemCount = store.result?.itemCount ?? 0;
  const totalBatchCount = Math.max(initialIdSet.size, workflows.length);

  let completedBatchCount = 0;
  let initialSucceeded = 0;
  let initialFailed = 0;
  let recoverySucceeded = 0;
  let recoveryFailed = 0;
  let alternateBarcodeRecoveredCount = 0;
  let catalogCreatedCount = 0;
  let hasProductCounts = false;

  const groupedErrors = new Map<string, { reason: string; count: number }>();
  const errorDetails: string[] = [];
  const batches: ITrendyolGoStoreBatchSummaryItem[] = [];

  for (const wf of workflows) {
    const isCompleted =
      wf.status === 'Succeeded' ||
      wf.status === 'PartiallySucceeded' ||
      wf.status === 'Failed';
    if (isCompleted) {
      completedBatchCount++;
    }

    const counts = parseTrendyolGoWorkflowCounts(wf);
    const isFollowUpRecovery =
      initialIdSet.size > 0 && !initialIdSet.has(wf.batchRequestId);

    if (counts.succeededCount !== null || counts.failedCount !== null) {
      hasProductCounts = true;
      if (isFollowUpRecovery) {
        recoverySucceeded += counts.succeededCount ?? 0;
        recoveryFailed += counts.failedCount ?? 0;
      } else {
        initialSucceeded += counts.succeededCount ?? 0;
        initialFailed += counts.failedCount ?? 0;
      }
    } else if (wf.status === 'Succeeded' && workflows.length === 1 && itemCount > 0) {
      hasProductCounts = true;
      initialSucceeded += itemCount;
    }

    alternateBarcodeRecoveredCount += counts.alternateBarcodeRecoveredCount;
    catalogCreatedCount += counts.catalogCreatedCount;

    if (wf.status === 'Failed' || wf.status === 'PartiallySucceeded') {
      const rawError = (wf.lastError || '').trim();
      if (rawError) {
        const segments = rawError
          .split(/\s*(?:\||;)\s*/)
          .map((s) => s.trim())
          .filter(Boolean);
        for (const seg of segments) {
          if (!errorDetails.includes(seg)) {
            errorDetails.push(seg);
          }
          const normalized = normalizeStoreErrorReason(seg);
          if (normalized) {
            const key = normalized.reason.toLocaleLowerCase('tr-TR');
            const existing = groupedErrors.get(key);
            if (existing) {
              existing.count += normalized.count;
            } else {
              groupedErrors.set(key, { reason: normalized.reason, count: normalized.count });
            }
          }
        }
      }
    }

    const batchTone: TrendyolGoLiveTone | 'neutral' =
      wf.status === 'Succeeded'
        ? 'success'
        : wf.status === 'PartiallySucceeded'
          ? 'warning'
          : wf.status === 'Failed'
            ? 'danger'
            : 'info';

    batches.push({
      batchRequestId: wf.batchRequestId,
      kindLabel: formatTrendyolGoBatchWorkflowKindLabel(wf),
      statusLabel: formatTrendyolGoBatchWorkflowLabel(wf),
      tone: batchTone,
      succeededCount: counts.succeededCount,
      failedCount: counts.failedCount,
      alternateBarcodeRecoveredCount: counts.alternateBarcodeRecoveredCount,
      catalogCreatedCount: counts.catalogCreatedCount,
      detail: wf.lastError || wf.resultSummary || ''
    });
  }

  if (store.result?.errorMessage && !errorDetails.includes(store.result.errorMessage)) {
    errorDetails.push(store.result.errorMessage);
  }
  if (store.clientError && !errorDetails.includes(store.clientError)) {
    errorDetails.push(store.clientError);
  }

  const rawSucceeded = initialSucceeded + recoverySucceeded;
  const succeededItemCount =
    itemCount > 0 ? Math.min(itemCount, rawSucceeded) : rawSucceeded;
  const failedItemCount = Math.max(
    0,
    initialFailed > 0
      ? Math.max(0, initialFailed - recoverySucceeded)
      : recoveryFailed
  );

  const errorGroups = Array.from(groupedErrors.values()).sort((a, b) => b.count - a.count);

  return {
    totalBatchCount,
    completedBatchCount,
    succeededItemCount,
    failedItemCount,
    alternateBarcodeRecoveredCount,
    catalogCreatedCount,
    hasProductCounts,
    errorGroups,
    errorDetails,
    batches
  };
}

export function buildTrendyolGoModalStoreRows(
  session: ITrendyolGoDirectDispatchSession,
  workflows: readonly ITrendyolGoBatchWorkflowApiDto[],
  branchPosTasks: readonly ITrendyolGoBranchPosSyncTaskApiDto[],
  branchPosSyncEnabled: boolean | null = null
): ITrendyolGoModalStoreRowView[] {
  const workflowByBatchId = new Map<string, ITrendyolGoBatchWorkflowApiDto>();
  for (const wf of workflows) {
    if (wf.batchRequestId) {
      workflowByBatchId.set(wf.batchRequestId, wf);
    }
  }

  const sessionFloorMs = session.startedAtMs - 60_000;

  return session.stores.map((store) => {
    const result = store.result;
    const itemCount = result?.itemCount ?? 0;
    const initialBatchIds = result?.batchRequestIds ?? [];
    const catalogBatchIds = result?.catalogBatchRequestIds ?? [];

    const relatedWorkflows = collectStoreSessionWorkflows(
      store,
      workflows,
      workflowByBatchId,
      sessionFloorMs
    );
    const relatedPosTasks = branchPosTasks.filter((task) => {
      const sameStore = task.storeId === store.storeId || task.warehouseNo === store.warehouseNo;
      if (!sameStore) return false;
      const createdMs = parseUtcTimestampMs(task.createdAtUtc);
      return createdMs === null || createdMs >= sessionFloorMs;
    });

    const metrics = aggregateStoreWorkflowMetrics(
      store,
      initialBatchIds,
      catalogBatchIds,
      relatedWorkflows
    );
    const trendyol = resolveModalTrendyolBadge(store, relatedWorkflows, metrics);
    const branchPos = resolveModalBranchPosBadge(store, trendyol, relatedPosTasks, branchPosSyncEnabled);

    const hasConnectionIssue = trendyol.isConnectionIssue || branchPos.isConnectionIssue;
    const hasDanger = trendyol.tone === 'danger' || branchPos.tone === 'danger';
    const hasWarning = trendyol.tone === 'warning' || branchPos.tone === 'warning';
    const isPending = trendyol.isPending || branchPos.isPending;

    let overallTone: TrendyolGoLiveTone | 'neutral' = 'success';
    let overallCategory: 'active' | 'succeeded' | 'issues' = 'succeeded';

    if (hasDanger) {
      overallTone = 'danger';
      overallCategory = 'issues';
    } else if (isPending) {
      overallTone = hasWarning ? 'warning' : 'info';
      overallCategory = hasConnectionIssue ? 'issues' : 'active';
    } else if (hasWarning) {
      overallTone = 'warning';
      overallCategory = 'issues';
    } else if (store.stage === 'cancelled' || (store.stage === 'dispatched' && itemCount === 0)) {
      overallTone = 'neutral';
      overallCategory = 'succeeded';
    }

    const extraBatchIds = relatedWorkflows
      .map((wf) => wf.batchRequestId)
      .filter((id) => !!id && !initialBatchIds.includes(id) && !catalogBatchIds.includes(id));

    return {
      storeId: store.storeId,
      warehouseNo: store.warehouseNo,
      storeName: store.storeName,
      itemCount,
      stage: store.stage,
      overallTone,
      overallCategory,
      hasConnectionIssue,
      trendyol,
      branchPos,
      batchRequestIds: [...initialBatchIds, ...extraBatchIds],
      catalogBatchRequestIds: [...catalogBatchIds],
      metrics
    };
  });
}

function collectStoreSessionWorkflows(
  store: ITrendyolGoDirectDispatchStoreProgress,
  workflows: readonly ITrendyolGoBatchWorkflowApiDto[],
  workflowByBatchId: ReadonlyMap<string, ITrendyolGoBatchWorkflowApiDto>,
  sessionFloorMs: number
): ITrendyolGoBatchWorkflowApiDto[] {
  const result = store.result;
  if (!result) return [];

  const collected = new Map<string, ITrendyolGoBatchWorkflowApiDto>();
  for (const batchId of [...(result.batchRequestIds || []), ...(result.catalogBatchRequestIds || [])]) {
    const wf = workflowByBatchId.get(batchId);
    if (wf) {
      collected.set(wf.batchRequestId, wf);
    }
  }

  // Also pick up backend-created follow-up tasks (e.g. alternate-barcode recovery or auto-catalog)
  for (const wf of workflows) {
    if (wf.storeId !== store.storeId) continue;
    const createdMs = parseUtcTimestampMs(wf.createdAtUtc);
    if (createdMs !== null && createdMs >= sessionFloorMs && wf.batchRequestId) {
      collected.set(wf.batchRequestId, wf);
    }
  }

  return Array.from(collected.values());
}

function resolveModalTrendyolBadge(
  store: ITrendyolGoDirectDispatchStoreProgress,
  workflows: readonly ITrendyolGoBatchWorkflowApiDto[],
  metrics: ITrendyolGoStoreAggregatedMetrics
): ITrendyolGoStoreStageBadge {
  if (store.stage === 'queued') {
    return {
      label: 'Sırada bekliyor',
      detail: 'Önceki şubeler bitince başlayacak',
      tone: 'neutral',
      isPending: true,
      isConnectionIssue: false
    };
  }

  if (store.stage === 'sending') {
    return {
      label: 'Mikro okunuyor ve gönderiliyor...',
      detail: 'Fiyat ve stoklar Trendyol Go\'ya iletiliyor',
      tone: 'info',
      isPending: true,
      isConnectionIssue: false
    };
  }

  if (store.stage === 'cancelled') {
    return {
      label: 'Durduruldu',
      detail: 'İşlem durdurulduğu için gönderilmedi',
      tone: 'neutral',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (store.stage === 'error') {
    const classified = classifyTrendyolGoUpstreamConnectionError(store.clientError);
    return {
      label: classified.isConnectionIssue ? 'Trendyol bağlantısı yok' : 'Gönderim hatası',
      detail: classified.shortMessage,
      tone: 'danger',
      isPending: false,
      isConnectionIssue: classified.isConnectionIssue
    };
  }

  const result = store.result;
  if (!result) {
    return {
      label: 'Tamamlandı',
      detail: '',
      tone: 'success',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (!result.success && !isTrendyolGoCatalogPending(result) && result.workflowStatus !== 'QueuedWithWarnings') {
    const classified = classifyTrendyolGoUpstreamConnectionError(result.errorMessage);
    return {
      label: classified.isConnectionIssue ? 'Trendyol bağlantısı yok' : 'Trendyol hatası',
      detail: classified.shortMessage,
      tone: 'danger',
      isPending: false,
      isConnectionIssue: classified.isConnectionIssue
    };
  }

  const allInitialBatchIds = [
    ...(result.batchRequestIds || []),
    ...(result.catalogBatchRequestIds || [])
  ];

  if (result.itemCount === 0 && allInitialBatchIds.length === 0) {
    return {
      label: 'Değişen ürün yok',
      detail: 'Bu şube için gönderilecek ürün bulunmadı',
      tone: 'neutral',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (allInitialBatchIds.length > 0 && workflows.length === 0) {
    return {
      label: 'Trendyol onayı bekleniyor...',
      detail: `${result.itemCount} ürün kuyruğa alındı`,
      tone: 'info',
      isPending: true,
      isConnectionIssue: false
    };
  }

  const pendingWorkflows = workflows.filter((wf) => wf.status === 'Pending' || wf.status === 'Processing');
  const failedWorkflows = workflows.filter((wf) => wf.status === 'Failed');
  const partialWorkflows = workflows.filter((wf) => wf.status === 'PartiallySucceeded');
  const succeededWorkflows = workflows.filter((wf) => wf.status === 'Succeeded');

  const hasAltBarcodeRecovery = workflows.some((wf) =>
    (wf.resultSummary || '').toLocaleLowerCase('tr-TR').includes('farkli barkodla kayitli')
  );

  if (pendingWorkflows.length > 0) {
    if (pendingWorkflows.some((wf) => wf.kind === 'CatalogThenPriceStock')) {
      return {
        label: 'Eksik katalog açılıyor...',
        detail: 'Katalog onayından sonra fiyat ve stok gönderilecek',
        tone: 'info',
        isPending: true,
        isConnectionIssue: false
      };
    }

    if (hasAltBarcodeRecovery) {
      return {
        label: 'Alternatif barkodla yenileniyor...',
        detail: 'Farklı barkodlu ürünler Trendyol barkoduyla yeniden gönderiliyor',
        tone: 'info',
        isPending: true,
        isConnectionIssue: false
      };
    }

    if (pendingWorkflows.some((wf) => wf.kind === 'SaleStatus')) {
      return {
        label: 'Satış kapatma bekleniyor...',
        detail: 'Trendyol Go kapatma sonucu bekleniyor',
        tone: 'info',
        isPending: true,
        isConnectionIssue: false
      };
    }

    return {
      label: 'Trendyol onayı bekleniyor...',
      detail: `${result.itemCount} ürün Trendyol tarafında işleniyor`,
      tone: 'info',
      isPending: true,
      isConnectionIssue: false
    };
  }

  if (failedWorkflows.length > 0) {
    const firstError = failedWorkflows[0]?.lastError || result.errorMessage || 'Gönderim işleminde hata oluştu';
    const classified = classifyTrendyolGoUpstreamConnectionError(firstError);
    return {
      label: classified.isConnectionIssue ? 'Trendyol bağlantısı yok' : 'Trendyol hatası',
      detail: classified.shortMessage,
      tone: 'danger',
      isPending: false,
      isConnectionIssue: classified.isConnectionIssue
    };
  }

  if (partialWorkflows.length > 0 || result.workflowStatus === 'QueuedWithWarnings') {
    const allRecoveredViaAlternateBarcode =
      hasAltBarcodeRecovery &&
      succeededWorkflows.length > 0 &&
      partialWorkflows.every((wf) => !(wf.resultSummary || '').toLocaleLowerCase('tr-TR').includes('otomatik katalog acilamadi'));

    if (allRecoveredViaAlternateBarcode && metrics.failedItemCount === 0) {
      return {
        label: 'Trendyol güncel',
        detail: `${metrics.succeededItemCount || result.itemCount} ürün güncel (${metrics.alternateBarcodeRecoveredCount} alt. barkodla düzeltildi)`,
        tone: 'success',
        isPending: false,
        isConnectionIssue: false
      };
    }

    const topReason = metrics.errorGroups[0]
      ? `${metrics.errorGroups[0].reason}${metrics.errorGroups[0].count > 1 ? ` (${metrics.errorGroups[0].count})` : ''}`
      : (partialWorkflows[0]?.lastError || result.errorMessage || 'Bazı ürünlerde hata var');

    const compactDetail = metrics.hasProductCounts
      ? topReason
      : (partialWorkflows[0]?.resultSummary || topReason);

    return {
      label: metrics.hasProductCounts && metrics.failedItemCount > 0
        ? `Kısmi hata (${metrics.failedItemCount})`
        : 'Kısmi hata',
      detail: compactDetail.length > 120 ? `${compactDetail.slice(0, 117)}...` : compactDetail,
      tone: 'warning',
      isPending: false,
      isConnectionIssue: false
    };
  }

  return {
    label: 'Trendyol güncel',
    detail: `${metrics.hasProductCounts ? metrics.succeededItemCount : result.itemCount} ürün başarıyla güncellendi`,
    tone: 'success',
    isPending: false,
    isConnectionIssue: false
  };
}

function resolveModalBranchPosBadge(
  store: ITrendyolGoDirectDispatchStoreProgress,
  trendyol: ITrendyolGoStoreStageBadge,
  posTasks: readonly ITrendyolGoBranchPosSyncTaskApiDto[],
  branchPosSyncEnabled: boolean | null
): ITrendyolGoStoreStageBadge {
  if (store.stage === 'queued' || store.stage === 'sending') {
    return {
      label: 'Bekliyor',
      detail: 'Trendyol onayı sonrası aktarılacak',
      tone: 'neutral',
      isPending: true,
      isConnectionIssue: false
    };
  }

  if (store.stage === 'cancelled' || store.stage === 'error') {
    return {
      label: 'Atlandı',
      detail: '',
      tone: 'neutral',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (store.result && store.result.itemCount === 0) {
    return {
      label: 'Gerekli değil',
      detail: '',
      tone: 'neutral',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (branchPosSyncEnabled === false) {
    return {
      label: 'Kasa aktarımı kapalı',
      detail: 'Yönetim ayarlarından devre dışı',
      tone: 'neutral',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (posTasks.length > 0) {
    const failedTask = posTasks.find((t) => t.status === 'Failed');
    if (failedTask) {
      const classified = classifyTrendyolGoBranchConnectionError(failedTask.lastError);
      return {
        label: classified.isConnectionIssue ? 'Şubeye bağlantı yok' : 'Kasa aktarım hatası',
        detail: `${classified.shortMessage} (${failedTask.attemptCount} deneme)`,
        tone: 'danger',
        isPending: false,
        isConnectionIssue: classified.isConnectionIssue
      };
    }

    const retryingTask = posTasks.find(
      (t) => (t.status === 'Pending' || t.status === 'Processing') && !!t.lastError
    );
    if (retryingTask) {
      const classified = classifyTrendyolGoBranchConnectionError(retryingTask.lastError);
      return {
        label: classified.isConnectionIssue ? 'Şubeye bağlantı yok' : 'Kasa hatası (tekrar denenecek)',
        detail: `${classified.shortMessage} — otomatik tekrar denenecek (${retryingTask.attemptCount}. deneme)`,
        tone: 'danger',
        isPending: true,
        isConnectionIssue: classified.isConnectionIssue
      };
    }

    const pendingTask = posTasks.find((t) => t.status === 'Pending' || t.status === 'Processing');
    if (pendingTask) {
      return {
        label: 'Şube kasasına aktarılıyor...',
        detail: 'Şube kasa veritabanına yazılıyor',
        tone: 'info',
        isPending: true,
        isConnectionIssue: false
      };
    }

    return {
      label: 'Şube kasası güncel',
      detail: 'Fiyatlar şube kasasına yazıldı',
      tone: 'success',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (trendyol.isPending) {
    return {
      label: 'Trendyol onayı bekleniyor',
      detail: '',
      tone: 'neutral',
      isPending: true,
      isConnectionIssue: false
    };
  }

  if (trendyol.tone === 'danger') {
    return {
      label: 'Aktarılmadı',
      detail: '',
      tone: 'neutral',
      isPending: false,
      isConnectionIssue: false
    };
  }

  return {
    label: 'Kasa kuyruğu bekleniyor',
    detail: 'Başarılı ürünler için kasa görevi kontrol ediliyor',
    tone: 'neutral',
    isPending: false,
    isConnectionIssue: false
  };
}

export function buildTrendyolGoModalSessionSummary(
  session: ITrendyolGoDirectDispatchSession,
  rows: readonly ITrendyolGoModalStoreRowView[]
): ITrendyolGoModalSessionSummary {
  const totalCount = rows.length;
  const sentCount = session.stores.filter((s) => s.stage !== 'queued' && s.stage !== 'sending').length;
  const activeCount = rows.filter((r) => r.overallCategory === 'active').length;
  const succeededCount = rows.filter((r) => r.overallCategory === 'succeeded').length;
  const issueCount = rows.filter((r) => r.overallCategory === 'issues').length;
  const connectionIssueCount = rows.filter((r) => r.hasConnectionIssue).length;
  const totalItemsDispatched = rows.reduce((sum, r) => sum + r.itemCount, 0);
  const totalSucceededItems = rows.reduce(
    (sum, r) => sum + (r.metrics.hasProductCounts ? r.metrics.succeededItemCount : (r.trendyol.tone === 'success' ? r.itemCount : 0)),
    0
  );
  const totalFailedItems = rows.reduce((sum, r) => sum + r.metrics.failedItemCount, 0);
  const totalAlternateRecoveredItems = rows.reduce((sum, r) => sum + r.metrics.alternateBarcodeRecoveredCount, 0);
  const totalCatalogCreatedItems = rows.reduce((sum, r) => sum + r.metrics.catalogCreatedCount, 0);
  const hasItemCounts = rows.some((r) => r.metrics.hasProductCounts || (!r.trendyol.isPending && r.itemCount > 0));

  const completedOrFinalCount = rows.filter((r) => !r.trendyol.isPending && !r.branchPos.isPending).length;
  const progressPercent = totalCount === 0
    ? 100
    : Math.min(100, Math.round(((sentCount * 0.4 + completedOrFinalCount * 0.6) / totalCount) * 100));

  const activeStore = session.isSending ? session.stores[session.currentStoreIndex] ?? null : null;
  const activeStoreLabel = activeStore
    ? `${session.currentStoreIndex + 1} / ${totalCount} — ${activeStore.storeName} (Depo ${activeStore.warehouseNo})`
    : '';

  const isActive = session.isSending || activeCount > 0;
  let tone: TrendyolGoLiveTone = 'info';
  let headline = 'Gönderim sürüyor...';
  let subtitle = '';

  if (session.isSending && activeStore) {
    tone = connectionIssueCount > 0 ? 'warning' : 'info';
    headline = `Şu an gönderiliyor: ${activeStore.storeName} (Depo ${activeStore.warehouseNo})`;
    subtitle = `${session.currentStoreIndex + 1} / ${totalCount} şube işleniyor · Toplam ${totalItemsDispatched} ürün gönderildi`;
  } else if (activeCount > 0) {
    tone = connectionIssueCount > 0 ? 'warning' : 'info';
    headline = 'Trendyol onayı ve şube kasa aktarımı izleniyor';
    subtitle = `${succeededCount}/${totalCount} şube tamamlandı · ${activeCount} şube işlemde` +
      (connectionIssueCount > 0 ? ` · ${connectionIssueCount} şubede bağlantı sorunu var` : '');
  } else if (session.cancelRequested) {
    tone = 'warning';
    headline = 'Gönderim durduruldu';
    subtitle = `${sentCount}/${totalCount} şube işlendi · ${succeededCount} başarılı · ${issueCount} sorunlu`;
  } else if (issueCount === 0) {
    tone = 'success';
    headline = 'Tüm şubeler başarıyla güncellendi';
    subtitle = `${totalCount} şube, toplam ${totalItemsDispatched} ürün tamamlandı`;
  } else if (succeededCount === 0) {
    tone = 'danger';
    headline = connectionIssueCount > 0
      ? `${connectionIssueCount} şubede bağlantı sorunu oluştu`
      : 'Gönderimde hatalar oluştu';
    subtitle = `${issueCount}/${totalCount} şubede sorun tespit edildi`;
  } else {
    tone = connectionIssueCount > 0 ? 'danger' : 'warning';
    headline = connectionIssueCount > 0
      ? `Tamamlandı — ${connectionIssueCount} şubede bağlantı yok`
      : `Tamamlandı — ${issueCount} şubede dikkat gerekli`;
    subtitle = `${succeededCount} başarılı · ${issueCount} sorunlu · Toplam ${totalItemsDispatched} ürün`;
  }

  return {
    totalCount,
    sentCount,
    activeCount,
    succeededCount,
    issueCount,
    connectionIssueCount,
    totalItemsDispatched,
    totalSucceededItems,
    totalFailedItems,
    totalAlternateRecoveredItems,
    totalCatalogCreatedItems,
    hasItemCounts,
    progressPercent,
    isActive,
    activeStoreLabel,
    headline,
    subtitle,
    tone
  };
}

export type TrendyolGoWorkflowFilter = 'all' | 'active' | 'issues' | 'succeeded';

export interface ITrendyolGoWorkflowSummaryView {
  headline: string;
  details: string[];
  extraCount: number;
  hasExpandableDetail: boolean;
}

export function parseTrendyolGoWorkflowSummary(
  item: ITrendyolGoBatchWorkflowApiDto
): ITrendyolGoWorkflowSummaryView {
  const raw = (item.resultSummary || item.lastError || '').trim();
  if (!raw) {
    return { headline: '-', details: [], extraCount: 0, hasExpandableDetail: false };
  }

  const parts = raw
    .split(/\s*;\s*/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (parts.length > 1) {
    return {
      headline: parts[0],
      details: parts,
      extraCount: parts.length - 1,
      hasExpandableDetail: true
    };
  }

  return {
    headline: raw,
    details: [raw],
    extraCount: 0,
    hasExpandableDetail: raw.length > 130
  };
}

function normalizeWorkflowSearchText(value: string): string {
  return value
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/İ/gi, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
}

export function filterTrendyolGoWorkflows(
  workflows: readonly ITrendyolGoBatchWorkflowApiDto[],
  filter: TrendyolGoWorkflowFilter,
  searchTerm: string,
  resolveStoreLabel: (warehouseNo: number, storeId?: number) => string
): ITrendyolGoBatchWorkflowApiDto[] {
  const query = normalizeWorkflowSearchText(searchTerm.trim());

  return workflows.filter((item) => {
    if (filter === 'active' && item.status !== 'Pending' && item.status !== 'Processing') {
      return false;
    }
    if (filter === 'issues' && item.status !== 'Failed' && item.status !== 'PartiallySucceeded') {
      return false;
    }
    if (filter === 'succeeded' && item.status !== 'Succeeded') {
      return false;
    }

    if (!query) {
      return true;
    }

    const haystack = normalizeWorkflowSearchText(
      [
        resolveStoreLabel(item.warehouseNo, item.storeId),
        `depo ${item.warehouseNo}`,
        item.batchRequestId ?? '',
        item.resultSummary ?? '',
        item.lastError ?? '',
        formatTrendyolGoBatchWorkflowKindLabel(item),
        formatTrendyolGoBatchWorkflowLabel(item)
      ].join(' ')
    );

    return haystack.includes(query);
  });
}

export interface ITrendyolGoDirectDispatchEligibilityInput {
  canUpdate: boolean;
  scope: DirectTargetScope;
  hasPreview: boolean;
  previewCount: number;
  selectedStoreId: number | null;
  selectedMultiStoreCount: number;
  totalStoreCount: number;
}

export interface ITrendyolGoDirectDispatchLabelInput {
  scope: DirectTargetScope;
  totalStoreCount: number;
  selectedMultiStoreCount: number;
  selectedBarcodeCount: number;
  previewCount: number | null;
}

export function resolveTrendyolGoConnectionLabel(
  status: { isConnected?: boolean | null; enabled?: boolean | null; message?: string | null } | null
): string {
  if (!status) {
    return 'Bilinmiyor';
  }

  if (status.isConnected === true) {
    return 'Bağlı';
  }

  if (status.enabled === false) {
    return 'Kapalı';
  }

  const rawMessage = status.message?.trim() ?? '';
  if (!rawMessage) {
    return 'Kontrol gerekli';
  }

  const normalized = rawMessage.toLowerCase();
  if (normalized === 'configuration loaded.' || normalized === 'configuration loaded') {
    return 'Yapılandırma hazır';
  }
  if (normalized === 'integration is disabled.' || normalized === 'integration is disabled') {
    return 'Entegrasyon kapalı';
  }

  return rawMessage;
}

export function resolveTrendyolGoDirectPreviewStoreId(
  scope: DirectTargetScope,
  selectedStoreId: number | null,
  selectedMultiStoreIds: ReadonlySet<number>,
  stores: readonly { storeId: number }[]
): number | null {
  if (scope === 'multiple') {
    if (selectedMultiStoreIds.size === 0) {
      return null;
    }

    if (selectedStoreId !== null && selectedMultiStoreIds.has(selectedStoreId)) {
      return selectedStoreId;
    }

    const firstSelectedStore = stores.find((store) => selectedMultiStoreIds.has(store.storeId));
    return firstSelectedStore?.storeId ?? Array.from(selectedMultiStoreIds)[0] ?? null;
  }

  if (selectedStoreId !== null && stores.some((store) => store.storeId === selectedStoreId)) {
    return selectedStoreId;
  }

  return stores[0]?.storeId ?? selectedStoreId ?? null;
}

export function canDispatchTrendyolGoDirectPriceStock(
  input: ITrendyolGoDirectDispatchEligibilityInput
): boolean {
  if (!input.canUpdate) {
    return false;
  }

  if (input.scope === 'all') {
    return input.totalStoreCount > 0;
  }

  if (input.scope === 'multiple') {
    return input.selectedMultiStoreCount > 0;
  }

  return input.selectedStoreId !== null && input.hasPreview && input.previewCount > 0;
}

export function buildTrendyolGoDirectDispatchButtonLabel(
  input: ITrendyolGoDirectDispatchLabelInput
): string {
  if (input.scope === 'all') {
    if (input.selectedBarcodeCount > 0) {
      return `Tüm Şubelere Gönder (${input.totalStoreCount} Şube • ${input.selectedBarcodeCount} seçili barkod)`;
    }
    return input.totalStoreCount > 0
      ? `Tüm Şubelere Gönder (${input.totalStoreCount} Şube)`
      : 'Tüm Şubelere Gönder';
  }

  if (input.scope === 'multiple') {
    if (input.selectedBarcodeCount > 0) {
      return `Seçili ${input.selectedMultiStoreCount} Şubeye Gönder (${input.selectedBarcodeCount} seçili barkod)`;
    }
    return input.selectedMultiStoreCount > 0
      ? `Seçili ${input.selectedMultiStoreCount} Şubeye Gönder`
      : 'Seçili Şubelere Gönder';
  }

  if (input.selectedBarcodeCount > 0) {
    return `Gönder (${input.selectedBarcodeCount})`;
  }

  if (input.previewCount !== null && input.previewCount > 0) {
    return `Gönder (${input.previewCount})`;
  }

  return 'Gönder';
}

export function buildTrendyolGoDirectConfirmScopeDetail(
  scope: DirectTargetScope,
  selectedBarcodeCount: number,
  previewCount: number | null
): string {
  if (selectedBarcodeCount > 0) {
    return `Seçili ${selectedBarcodeCount} barkod`;
  }

  if (scope === 'single' && previewCount !== null) {
    return `${previewCount} ürün`;
  }

  return 'Filtreye uyan şube bazlı tüm ürünler';
}
