import type {
  ITrendyolGoBatchWorkflowApiDto,
  ITrendyolGoBranchPosSyncTaskApiDto,
  ITrendyolGoCatalogPreviewItemApiDto,
  ITrendyolGoDirectPriceStockDispatchResultApiDto,
  ITrendyolGoDirectStoreDispatchResultApiDto,
  ITrendyolGoPriceStockPreviewItemApiDto
} from '@interfaces';
import type { TrendyolGoJsonDto } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';
import { errorSourceText, issueSourceLabels, type IssueSource, classifyTrendyolGoError, readTrendyolGoItemErrors, readTrendyolGoRawReasons, trendyolGoErrorLookup, isTrendyolGoSuccessfulStatus, isTrendyolGoTerminalStatus, type TrendyolGoErrorView } from './trendyol-go-reporting';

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
export type DirectDispatchModalFilter = 'all' | 'active' | 'succeeded' | 'issues' | 'warning' | 'failed' | 'connection';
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
  source?: IssueSource;
  productHint?: string | null;
  reason: string;
  count: number;
  category?: string;
  action?: string;
  countIsExact?: boolean;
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
  kind?: string;
  storeId?: number;
  createdAtUtc?: string;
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
  pendingItemCount: number;
  countsUncertain: boolean;
  hasMappingIssues: boolean;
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
  sources: IssueSource[];
  trendyol: ITrendyolGoStoreStageBadge;
  branchPos: ITrendyolGoStoreStageBadge;
  batchRequestIds: string[];
  catalogBatchRequestIds: string[];
  metrics: ITrendyolGoStoreAggregatedMetrics;
  outcome: 'active' | 'succeeded' | 'warning' | 'failed' | 'cancelled';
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
  completedCount: number;
  warningCount: number;
  failedCount: number;
  totalPendingItems: number;
  completedBatchCount: number;
  totalBatchCount: number;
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
  pendingItemCount: number;
  countsUncertain: boolean;
  successCountKnown: boolean;
  failedCountKnown: boolean;
  pendingCountKnown: boolean;
}

export interface ITrendyolGoOrderLineView {
  lineId: string | null;
  activeItemIds: readonly string[];
  barcode: string;
  stockCode: string;
  name: string;
  brandName: string;
  imageUrl: string | null;
  quantity: string;
  quantityNumber: number;
  activeItemCount: number;
  cancelledItemCount: number;
  collectedItemCount: number;
  alternativeItemCount: number;
  weightLabel: string | null;
  vatRate: number | null;
  unitPriceNumber: number | null;
  unitPrice: string;
  discountNumber: number;
  discount: string | null;
  totalPriceNumber: number | null;
  totalPrice: string;
  status: string;
  statusTone: TrendyolGoLiveTone | 'neutral';
}

export interface ITrendyolGoOrderCardView {
  key: string;
  raw: JsonRecord;
  orderNumber: string;
  orderId: string;
  packageId: string;
  storeId: number | null;
  rawStatus: string;
  statusLabel: string;
  statusTone: TrendyolGoLiveTone | 'neutral';
  prevStatusLabel: string | null;
  customerName: string;
  customerNote: string;
  similarProductCode: string;
  similarProductNote: string | null;
  isCourierNearby: boolean;
  deliveryModel: string;
  scheduleTypeLabel: string;
  eta: string;
  estimatedWindow: string | null;
  orderDate: string;
  lastModifiedDate: string | null;
  grossAmount: string | null;
  totalDiscountNumber: number;
  totalDiscount: string | null;
  totalCargo: string | null;
  totalPriceNumber: number | null;
  totalPrice: string;
  sellerInvoiceAmount: string | null;
  receiptLink: string | null;
  addressSummary: string | null;
  hasAlternativeItems: boolean;
  hasCancelledItems: boolean;
  lines: ITrendyolGoOrderLineView[];
  totalItemUnits: number;
}

export interface ITrendyolGoBatchFailedItemView {
  barcode: string;
  reasons: string[];
  stockCode?: string;
  productName?: string;
}

export interface ITrendyolGoBatchItemRowView {
  barcode: string;
  stockCode: string;
  productName: string;
  priceText: string;
  quantityText: string;
  rawStatus: string;
  statusLabel: string;
  tone: 'success' | 'danger' | 'info' | 'neutral';
  isFailed: boolean;
  reasons: string[];
  isSucceeded: boolean;
  isPending: boolean;
  errors: TrendyolGoErrorView[];
}

export interface ITrendyolGoFailedExcelRow {
  warehouseNo: number;
  storeName: string;
  source: string;
  barcode: string;
  stockCode: string;
  productName: string;
  reason: string;
  batchRequestId: string;
  operation?: string;
  currentStatus?: string;
  code?: string;
  title?: string;
  action?: string;
  rawMessage?: string;
  completeness?: string;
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

export function unwrapTrendyolGoOrderRecord(record: JsonRecord): JsonRecord {
  if (Array.isArray(record['content']) && isTrendyolGoRecord(record['content'][0])) {
    return record['content'][0] as JsonRecord;
  }
  if (isTrendyolGoRecord(record['data'])) {
    return unwrapTrendyolGoOrderRecord(record['data'] as JsonRecord);
  }
  if (
    !Array.isArray(record['lines']) &&
    !record['packageStatus'] &&
    Array.isArray(record['packages']) &&
    isTrendyolGoRecord(record['packages'][0])
  ) {
    return record['packages'][0] as JsonRecord;
  }
  return record;
}

function formatTryCurrency(value: number | null): string {
  return value === null || !Number.isFinite(value)
    ? '-'
    : `${value.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
}

function formatTimestampWindow(startVal: unknown, endVal: unknown): string | null {
  const parseMs = (val: unknown): number | null => {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      return val < 10_000_000_000 ? val * 1000 : val;
    }
    if (typeof val === 'string' && val.trim()) {
      const parsed = Date.parse(val);
      return Number.isNaN(parsed) ? null : parsed;
    }
    return null;
  };
  const s = parseMs(startVal);
  const e = parseMs(endVal);
  if (s === null && e === null) return null;
  const fmt = (ms: number) =>
    new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  if (s !== null && e !== null) return `${fmt(s)} - ${fmt(e)}`;
  return fmt((s ?? e)!);
}

export function formatTrendyolGoSimilarProductLabel(code: string | null | undefined): string | null {
  const normalized = (code || '').trim().toUpperCase();
  if (!normalized) return null;
  const map: Record<string, string> = {
    CALL_ME: 'Alternatif veya iptal ürün için müşteriyi ara',
    DO_NOT_CALL: 'Eksik ürün varsa müşteriyi aramadan iptal et',
    CANCEL: 'Eksik ürün varsa iptal et',
    CANCEL_ITEM: 'Eksik ürün varsa iptal et',
    SEND_SIMILAR: 'Eksik ürün yerine benzer ürün gönderilebilir',
    PREFER_SIMILAR: 'Eksik ürün yerine benzer ürün gönderilebilir',
    REPLACE_WITH_SIMILAR: 'Eksik ürün yerine benzer ürün gönderilebilir'
  };
  return map[normalized] || normalized;
}

export function extractTrendyolGoOrderLines(record: JsonRecord): ITrendyolGoOrderLineView[] {
  const source = unwrapTrendyolGoOrderRecord(record);
  let rawLines: unknown[] = [];

  for (const key of ['lines', 'items', 'orderLines', 'packageItems']) {
    if (Array.isArray(source[key])) {
      rawLines = source[key] as unknown[];
      break;
    }
  }

  if (!rawLines.length && Array.isArray(source['packages']) && isTrendyolGoRecord(source['packages'][0])) {
    const firstPkg = source['packages'][0] as JsonRecord;
    for (const key of ['lines', 'items', 'packageItems']) {
      if (Array.isArray(firstPkg[key])) {
        rawLines = firstPkg[key] as unknown[];
        break;
      }
    }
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
        getTrendyolGoTextValue(product, 'productSaleName', 'name', 'productName', 'title') ||
        '-';
      const brandName =
        getTrendyolGoTextValue(product, 'brandName', 'brand') ||
        getTrendyolGoTextValue(line, 'brandName', 'brand') ||
        '-';

      const imageUrls = Array.isArray(product['imageUrls'])
        ? product['imageUrls'].filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
        : [];
      const imageUrl =
        imageUrls[0] ||
        getTrendyolGoTextValue(line, 'imageUrl', 'productImageUrl') ||
        getTrendyolGoTextValue(product, 'imageUrl') ||
        null;

      // Weight / sale unit info (e.g. produce sold by gram / kg)
      const saleUnitVal = getTrendyolGoNumericValue(product, 'saleUnitValue');
      const saleUnitType = getTrendyolGoTextValue(product, 'saleUnitType');
      const rawWeight =
        getTrendyolGoNumericValue(product, 'weight') ??
        getTrendyolGoNumericValue(line, 'weight');
      const rawWeightUnit = getTrendyolGoTextValue(line, 'unit', 'weightUnit') || saleUnitType;
      let weightLabel: string | null = null;
      if (saleUnitVal !== null && saleUnitVal > 0 && saleUnitType) {
        weightLabel = `${saleUnitVal.toLocaleString('tr-TR')} ${saleUnitType}`;
      } else if (rawWeight !== null && rawWeight > 0) {
        weightLabel = rawWeightUnit
          ? `${rawWeight.toLocaleString('tr-TR')} ${rawWeightUnit}`
          : `${rawWeight.toLocaleString('tr-TR')} gr`;
      }

      const vatRate = getTrendyolGoNumericValue(line, 'vatBaseAmount', 'vatRate');

      // IMPORTANT: In Trendyol Go Grocery API, `line.amount` is a monetary price (e.g. 71.45 TL),
      // NOT item quantity! Item quantity comes from explicit `quantity`/`count` or `line.items.length`.
      const itemsArray = Array.isArray(line['items'])
        ? (line['items'].filter((item): item is JsonRecord => isTrendyolGoRecord(item)))
        : [];
      const explicitQty = getTrendyolGoNumericValue(line, 'quantity', 'count');

      let activeItemCount = 0;
      let cancelledItemCount = 0;
      let collectedItemCount = 0;
      let alternativeItemCount = 0;
      let itemsPriceSum = 0;
      let itemsDiscountSum = 0;
      let itemsWithPriceCount = 0;
      const activeItemIds: string[] = [];
      const lineId = getTrendyolGoTextValue(line, 'id', 'lineId', 'orderLineId') || null;

      for (const item of itemsArray) {
        const isCancelled = item['isCancelled'] === true;
        const isCollected = item['isCollected'] === true;
        const isAlternative = item['isAlternative'] === true;
        const itemPrice = getTrendyolGoNumericValue(item, 'price', 'amount');
        const itemDiscount = getTrendyolGoNumericValue(item, 'discount') ?? 0;

        if (isCancelled) {
          cancelledItemCount++;
        } else {
          activeItemCount++;
          const itemId = getTrendyolGoTextValue(item, 'id', 'packageItemId', 'itemId');
          if (itemId) activeItemIds.push(itemId);
          if (itemPrice !== null) {
            itemsPriceSum += itemPrice;
            itemsWithPriceCount++;
          }
          itemsDiscountSum += itemDiscount;
        }
        if (isCollected && !isCancelled) collectedItemCount++;
        if (isAlternative && !isCancelled) alternativeItemCount++;
      }

      const totalInstances = itemsArray.length;
      const quantityNumber =
        explicitQty !== null && explicitQty > 0
          ? explicitQty
          : totalInstances > 0
            ? (activeItemCount > 0 ? activeItemCount : totalInstances)
            : 1;

      const firstItemPrice =
        itemsArray.length > 0
          ? getTrendyolGoNumericValue(itemsArray[0], 'price', 'amount')
          : null;
      const unitPriceNumber =
        getTrendyolGoNumericValue(line, 'price', 'unitSellingPrice', 'unitPrice', 'sellingPrice', 'amount') ??
        firstItemPrice;

      const explicitTotal = getTrendyolGoNumericValue(line, 'totalPrice', 'totalAmount', 'lineTotal');
      const discountNumber =
        itemsArray.length > 0
          ? itemsDiscountSum
          : (getTrendyolGoNumericValue(line, 'discount', 'totalDiscount') ?? 0);

      let totalPriceNumber: number | null;
      if (explicitTotal !== null) {
        totalPriceNumber = explicitTotal;
      } else if (itemsArray.length > 0 && itemsWithPriceCount > 0) {
        totalPriceNumber = Math.max(0, itemsPriceSum - itemsDiscountSum);
      } else if (itemsArray.length > 0 && activeItemCount === 0 && cancelledItemCount > 0) {
        totalPriceNumber = 0;
      } else if (unitPriceNumber !== null) {
        totalPriceNumber = Math.max(0, unitPriceNumber * quantityNumber - discountNumber);
      } else {
        totalPriceNumber = null;
      }

      let status = getTrendyolGoTextValue(line, 'status', 'orderLineItemStatusName', 'lineStatus');
      let statusTone: TrendyolGoLiveTone | 'neutral' = 'neutral';

      if (itemsArray.length > 0 && !status) {
        if (cancelledItemCount === totalInstances) {
          status = 'İptal';
          statusTone = 'danger';
        } else if (cancelledItemCount > 0) {
          status = `Kısmi İptal (${cancelledItemCount})`;
          statusTone = 'warning';
        } else if (alternativeItemCount > 0) {
          status = 'Alternatif Ürün';
          statusTone = 'info';
        } else if (collectedItemCount === activeItemCount && activeItemCount > 0) {
          status = 'Toplandı';
          statusTone = 'success';
        } else if (collectedItemCount > 0) {
          status = `Toplanıyor (${collectedItemCount}/${activeItemCount})`;
          statusTone = 'info';
        } else {
          status = 'Hazırlanacak';
          statusTone = 'warning';
        }
      } else if (status) {
        statusTone = getTrendyolGoOrderStatusTone(status);
        status = getTrendyolGoOrderStatusLabel(status);
      } else {
        status = '-';
      }

      const quantity =
        cancelledItemCount > 0 && activeItemCount > 0
          ? `${activeItemCount} (${cancelledItemCount} iptal)`
          : quantityNumber.toLocaleString('tr-TR', { maximumFractionDigits: 3 });

      return {
        lineId,
        activeItemIds,
        barcode,
        stockCode,
        name,
        brandName,
        imageUrl,
        quantity,
        quantityNumber,
        activeItemCount: totalInstances > 0 ? activeItemCount : quantityNumber,
        cancelledItemCount,
        collectedItemCount,
        alternativeItemCount,
        weightLabel,
        vatRate,
        unitPriceNumber,
        unitPrice: formatTryCurrency(unitPriceNumber),
        discountNumber,
        discount: discountNumber > 0 ? formatTryCurrency(discountNumber) : null,
        totalPriceNumber,
        totalPrice: formatTryCurrency(totalPriceNumber),
        status,
        statusTone
      };
    });
}

export function getTrendyolGoOrderNumber(order: JsonRecord): string {
  const source = unwrapTrendyolGoOrderRecord(order);
  return getTrendyolGoTextValue(source, 'orderNumber', 'orderNo', 'orderCode', 'order.number', 'id');
}

export function getTrendyolGoPackageId(order: JsonRecord): string {
  const source = unwrapTrendyolGoOrderRecord(order);
  const direct = getTrendyolGoTextValue(source, 'packageId', 'package.id', 'shipmentPackageId', 'id');
  if (direct) {
    return direct;
  }
  const packages = source['packages'];
  return Array.isArray(packages) && isTrendyolGoRecord(packages[0])
    ? getTrendyolGoTextValue(packages[0], 'packageId', 'id')
    : '';
}

export function getTrendyolGoOrderId(order: JsonRecord): string {
  const source = unwrapTrendyolGoOrderRecord(order);
  return getTrendyolGoTextValue(source, 'orderId', 'order.id', 'id');
}

export function getTrendyolGoOrderStatus(order: JsonRecord): string {
  const source = unwrapTrendyolGoOrderRecord(order);
  return getTrendyolGoTextValue(source, 'packageStatus', 'status', 'orderStatus', 'package.packageStatus', 'package.status') || '-';
}

export function buildTrendyolGoOrderCardView(
  order: JsonRecord,
  index = 0
): ITrendyolGoOrderCardView {
  const source = unwrapTrendyolGoOrderRecord(order);
  const orderNumber = getTrendyolGoOrderNumber(source);
  const orderId = getTrendyolGoOrderId(source);
  const packageId = getTrendyolGoPackageId(source);
  const storeId = getTrendyolGoNumericValue(source, 'storeId');
  const rawStatus = getTrendyolGoOrderStatus(source);
  const statusLabel = getTrendyolGoOrderStatusLabel(rawStatus);
  const statusTone = getTrendyolGoOrderStatusTone(rawStatus);
  const rawPrevStatus = getTrendyolGoTextValue(source, 'prevStatus');
  const prevStatusLabel = rawPrevStatus ? getTrendyolGoOrderStatusLabel(rawPrevStatus) : null;

  const customerName = getTrendyolGoCustomerName(source);
  const customerNote = getTrendyolGoTextValue(source, 'customer.note', 'customerNote', 'note');
  const similarProductCode = getTrendyolGoTextValue(source, 'similarProduct');
  const similarProductNote = formatTrendyolGoSimilarProductLabel(similarProductCode);
  const isCourierNearby = source['isCourierNearby'] === true;

  const deliveryModel = getTrendyolGoTextValue(source, 'deliveryModel');
  const rawSchedule = getTrendyolGoTextValue(source, 'scheduleType').toUpperCase();
  const scheduleTypeLabel =
    rawSchedule === 'INSTANT'
      ? 'Hemen Teslimat'
      : rawSchedule === 'SCHEDULED' || rawSchedule === 'SLOT'
        ? 'Randevulu Teslimat'
        : rawSchedule || '';
  const eta = getTrendyolGoTextValue(source, 'eta');
  const estimatedWindow = formatTimestampWindow(
    source['estimatedDeliveryStartDate'],
    source['estimatedDeliveryEndDate']
  );

  const orderDate = getTrendyolGoOrderDate(source);
  const lastModifiedRaw = source['lastModifiedDate'];
  const lastModifiedDate =
    typeof lastModifiedRaw === 'number' && lastModifiedRaw > 0
      ? new Date(lastModifiedRaw < 10_000_000_000 ? lastModifiedRaw * 1000 : lastModifiedRaw).toLocaleString('tr-TR')
      : null;

  const grossNumber = getTrendyolGoNumericValue(source, 'grossAmount');
  const totalDiscountNumber = getTrendyolGoNumericValue(source, 'totalDiscount', 'amount.discountTotal') ?? 0;
  const totalCargoNumber = getTrendyolGoNumericValue(source, 'totalCargo');
  const totalPriceNumber = getTrendyolGoNumericValue(
    source,
    'totalPrice',
    'totalAmount',
    'amount.total',
    'invoiceAmount',
    'price'
  );
  const sellerInvoiceNumber = getTrendyolGoNumericValue(source, 'sellerInvoiceAmount');
  const receiptLink = getTrendyolGoTextValue(source, 'receiptLink') || null;

  const addrParts = [
    getTrendyolGoTextValue(source, 'shipmentAddress.neighborhood'),
    getTrendyolGoTextValue(source, 'shipmentAddress.district'),
    getTrendyolGoTextValue(source, 'shipmentAddress.city')
  ]
    .map((p) => p.trim())
    .filter((p) => p && !p.toLocaleLowerCase('tr-TR').includes('tgo hızlı market'));
  const uniqueAddrParts = Array.from(new Set(addrParts));
  const addressSummary = uniqueAddrParts.length ? uniqueAddrParts.join(' / ') : null;

  const lines = extractTrendyolGoOrderLines(source);
  const totalItemUnits = lines.reduce((sum, l) => sum + (l.activeItemCount || l.quantityNumber || 0), 0);
  const hasAlternativeItems = lines.some((l) => l.alternativeItemCount > 0);
  const hasCancelledItems = lines.some((l) => l.cancelledItemCount > 0);

  return {
    key: packageId || orderId || orderNumber || `order-${index}`,
    raw: source,
    orderNumber: orderNumber || '-',
    orderId,
    packageId,
    storeId,
    rawStatus,
    statusLabel,
    statusTone,
    prevStatusLabel,
    customerName,
    customerNote,
    similarProductCode,
    similarProductNote,
    isCourierNearby,
    deliveryModel,
    scheduleTypeLabel,
    eta,
    estimatedWindow,
    orderDate,
    lastModifiedDate,
    grossAmount: grossNumber !== null ? formatTryCurrency(grossNumber) : null,
    totalDiscountNumber,
    totalDiscount: totalDiscountNumber > 0 ? formatTryCurrency(totalDiscountNumber) : null,
    totalCargo: totalCargoNumber !== null && totalCargoNumber > 0 ? formatTryCurrency(totalCargoNumber) : null,
    totalPriceNumber,
    totalPrice: formatTryCurrency(totalPriceNumber),
    sellerInvoiceAmount: sellerInvoiceNumber !== null ? formatTryCurrency(sellerInvoiceNumber) : null,
    receiptLink,
    addressSummary,
    hasAlternativeItems,
    hasCancelledItems,
    lines,
    totalItemUnits
  };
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
  if (lower.includes('price') || lower.includes('inventory') || lower.includes('listingupsert')) return 'Fiyat ve Stok';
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

    const reasons = readTrendyolGoRawReasons(rawItem['failureReasons']);
    const reqItem = isTrendyolGoRecord(rawItem['requestItem']) ? rawItem['requestItem'] : {};
    const product = isTrendyolGoRecord(reqItem['product']) ? reqItem['product'] : {};
    const barcode =
      getTrendyolGoTextValue(rawItem, 'barcode') ||
      getTrendyolGoTextValue(product, 'productBarcode', 'barcode') ||
      getTrendyolGoTextValue(reqItem, 'barcode') ||
      '-';
    const stockCode =
      getTrendyolGoTextValue(rawItem, 'stockCode') ||
      getTrendyolGoTextValue(product, 'stockCode') ||
      getTrendyolGoTextValue(reqItem, 'stockCode') ||
      undefined;
    const productName =
      getTrendyolGoTextValue(rawItem, 'title', 'productName', 'name') ||
      getTrendyolGoTextValue(product, 'title', 'productName', 'name') ||
      getTrendyolGoTextValue(reqItem, 'title', 'productName', 'name') ||
      undefined;

    failed.push({
      barcode,
      reasons: reasons.length ? reasons : ['Bilinmeyen hata'],
      stockCode,
      productName
    });
  }

  return failed;
}

export function parseTrendyolGoBatchItems(batchResult: unknown): ITrendyolGoBatchItemRowView[] {
  if (!isTrendyolGoRecord(batchResult) || !Array.isArray(batchResult['items'])) {
    return [];
  }

  const rows: ITrendyolGoBatchItemRowView[] = [];
  const errorLookup = trendyolGoErrorLookup(batchResult);
  for (const rawItem of batchResult['items']) {
    if (!isTrendyolGoRecord(rawItem)) continue;

    const rawStatus = typeof rawItem['status'] === 'string' ? rawItem['status'].toUpperCase() : '';
    const isFailed = rawStatus === 'FAILED';
    const isSuccess = isTrendyolGoSuccessfulStatus(rawStatus);
    const isPending = !isFailed && !isSuccess;

    const reasons = readTrendyolGoRawReasons(rawItem['failureReasons']);
    const itemErrors = reasons.length ? reasons.map(reason => {
      const classified = classifyTrendyolGoError(reason, errorLookup.get(reason));
      return { ...classified, rawMessage: reason };
    }) : readTrendyolGoItemErrors(rawItem);
    if (isFailed && !itemErrors.length) {
      itemErrors.push(classifyTrendyolGoError('', { code: 'UPSTREAM_REJECTED',
        title: 'Trendyol satırı reddetti. Neden bildirilmedi.',
        recommendedAction: 'Barkod ve paket numarasıyla destek isteyin.' }));
    }

    const reqItem = isTrendyolGoRecord(rawItem['requestItem']) ? rawItem['requestItem'] : {};
    const product = isTrendyolGoRecord(reqItem['product']) ? reqItem['product'] : {};

    const barcode =
      getTrendyolGoTextValue(rawItem, 'barcode') ||
      getTrendyolGoTextValue(product, 'productBarcode', 'barcode') ||
      getTrendyolGoTextValue(reqItem, 'barcode') ||
      '-';
    const stockCode =
      getTrendyolGoTextValue(rawItem, 'stockCode') ||
      getTrendyolGoTextValue(product, 'stockCode') ||
      getTrendyolGoTextValue(reqItem, 'stockCode') ||
      '-';
    const productName =
      getTrendyolGoTextValue(rawItem, 'title', 'productName', 'name') ||
      getTrendyolGoTextValue(product, 'title', 'productName', 'name') ||
      getTrendyolGoTextValue(reqItem, 'title', 'productName', 'name') ||
      '';

    const sellingPrice =
      getTrendyolGoNumericValue(reqItem, 'sellingPrice', 'salePrice', 'listPrice', 'price') ??
      getTrendyolGoNumericValue(product, 'sellingPrice', 'salePrice', 'listPrice') ??
      getTrendyolGoNumericValue(rawItem, 'sellingPrice', 'salePrice', 'price');
    const quantity =
      getTrendyolGoNumericValue(reqItem, 'quantity', 'stock') ??
      getTrendyolGoNumericValue(product, 'quantity') ??
      getTrendyolGoNumericValue(rawItem, 'quantity');

    const priceText =
      sellingPrice !== null
        ? `${sellingPrice.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`
        : '-';
    const quantityText = quantity !== null ? quantity.toLocaleString('tr-TR') : '-';

    rows.push({
      barcode,
      stockCode,
      productName,
      priceText,
      quantityText,
      rawStatus: rawStatus || '-',
      statusLabel: isFailed ? 'Hatalı' : isSuccess ? 'Başarılı' : isPending ? 'İşleniyor' : rawStatus || '-',
      tone: isFailed ? 'danger' : isSuccess ? 'success' : isPending ? 'info' : 'neutral',
      isFailed,
      reasons,
      isSucceeded: isSuccess,
      isPending,
      errors: itemErrors
    });
  }

  return rows;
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

    const reasons = readTrendyolGoRawReasons(item['failureReasons']).map(r => r.toLowerCase());

    const isMissing = readTrendyolGoItemErrors(item).some(error => error.category === 'missing_catalog');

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

  let itemCount = getTrendyolGoNumericValue(result, 'reporting.itemCount', 'itemCount') ?? 0;
  if (!itemCount && Array.isArray(result['items'])) {
    itemCount = result['items'].length;
  }

  const reporting = isTrendyolGoRecord(result['reporting']) ? result['reporting'] : null;
  const explicitFailed = reporting ? getTrendyolGoNumericValue(reporting, 'failedItemCount') : getTrendyolGoNumericValue(result, 'failedItemCount');
  let failedItemCount = explicitFailed ?? 0;
  if (!failedItemCount && Array.isArray(result['items'])) {
    failedItemCount = result['items'].filter(
      (it) => isTrendyolGoRecord(it) && typeof it['status'] === 'string' && it['status'].toUpperCase() === 'FAILED'
    ).length;
  }

  const rows = parseTrendyolGoBatchItems(result);
  const explicitSuccess = reporting ? getTrendyolGoNumericValue(reporting, 'succeededItemCount') : getTrendyolGoNumericValue(result, 'succeededItemCount', 'successItemCount');
  const successCountKnown = reporting ? explicitSuccess !== null : explicitSuccess !== null || rows.length > 0 || isTrendyolGoSuccessfulStatus(rawStatus) && explicitFailed !== null;
  const failedCountKnown = reporting ? explicitFailed !== null : explicitFailed !== null || rows.length > 0;
  const pendingCountKnown = !reporting || getTrendyolGoNumericValue(reporting, 'pendingItemCount') !== null;
  const countsUncertain = !successCountKnown || !failedCountKnown || !pendingCountKnown;
  const successItemCount = Math.max(0, explicitSuccess ?? (reporting ? 0 : rows.length
    ? rows.filter(row => row.isSucceeded).length
    : isTrendyolGoSuccessfulStatus(rawStatus) && explicitFailed !== null ? itemCount - failedItemCount : 0));
  const pendingItemCount = Math.max(0, getTrendyolGoNumericValue(result, 'reporting.pendingItemCount') ?? itemCount - successItemCount - failedItemCount);
  let statusLabel = rawStatus;
  let statusTone: 'success' | 'warning' | 'danger' = 'warning';

  if (isTrendyolGoSuccessfulStatus(rawStatus)) {
    if (countsUncertain) {
      statusLabel = 'Sonuç doğrulanamadı';
    } else if (pendingItemCount > 0) {
      statusLabel = 'Sonuçlanmayan satırlar var';
    } else if (failedItemCount === itemCount && itemCount > 0) {
      statusLabel = 'Başarısız';
      statusTone = 'danger';
    } else if (failedItemCount === 0) {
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
    pendingItemCount,
    countsUncertain, successCountKnown, failedCountKnown, pendingCountKnown,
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
  if (isTrendyolGoTerminalStatus(item.status) && (item.reporting?.pendingItemCount ?? 0) > 0) return 'Sonuçlar eksik';
  if (item.status === 'Succeeded') return 'Trendyol tamamlandı';
  if (item.status === 'PartiallySucceeded') return 'Kısmi Hata';
  if (item.status === 'Failed') return 'Hata';
  if (item.kind === 'CatalogThenPriceStock' || item.kind === 'CatalogThenStockOnly') {
    return item.status === 'Processing' ? 'Katalog Kontrol Ediliyor' : 'Trendyol Kataloğu İşliyor';
  }
  if (item.kind === 'SaleStatus') {
    return item.status === 'Processing' ? 'Kapatma Kontrol Ediliyor' : 'Satış Kapatma İşleniyor';
  }
  if (item.kind === 'StockOnly') {
    return item.status === 'Processing' ? 'Stok Kontrol Ediliyor' : 'Stok Senkronu İşleniyor';
  }
  return item.status === 'Processing' ? 'Sonuç Kontrol Ediliyor' : 'Trendyol İşliyor';
}

export function formatTrendyolGoBatchWorkflowKindLabel(item: ITrendyolGoBatchWorkflowApiDto): string {
  if (item.kind === 'CatalogThenPriceStock') return 'Katalog → Fiyat/Stok';
  if (item.kind === 'CatalogThenStockOnly') return 'Katalog → Sadece Stok';
  if (item.kind === 'SaleStatus') return 'Satış Kapatma';
  if (item.kind === 'StockOnly') return 'Sadece Stok';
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
  if (result.directOutcome) return result.success ? 'Doğrudan tamamlandı' : 'Kontrol gerekli';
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
    if (result.workflowStatus === 'StockOnlyQueued') {
      return 'Stok senkronu bekleniyor';
    }
    if (result.workflowStatus === 'PriceStockAndStockSyncQueued') {
      return 'Fiyat/stok ve stok senkronu bekleniyor';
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
  if (sr.directOutcome) {
    const outcome = sr.directOutcome;
    return {
      label: formatTrendyolGoDirectStoreStatusLabel(sr), tone: sr.success ? 'success' : 'warning', isPending: false,
      detailText: sr.errorMessage || `${outcome.confirmedCount} onaylandı, ${outcome.posWrittenCount} kasaya yazıldı`
    };
  }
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

  const totalItems = res.totalItemsDispatched || res.totalStockSyncItems || 0;
  const subtitle = pendingCount > 0
    ? `${res.targetStoresCount} mağaza, ${totalItems} ürün işleniyor (${succeededCount}/${res.storeResults.length} tamamlandı).`
    : `${res.targetStoresCount} mağaza, ${totalItems} ürün tamamlandı.`;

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

  if (lower.includes('pg_hba.conf') || lower.includes('28000')) {
    return { isConnectionIssue: true, shortMessage: 'PostgreSQL erişimi reddetti; merkez sunucuya bağlantı izni gerekli' };
  }
  if (lower.includes('28p01') || lower.includes('password authentication')) {
    return { isConnectionIssue: true, shortMessage: 'PostgreSQL kullanıcı adı veya şifreyi kabul etmedi' };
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
    lower.includes('network') ||
    lower.includes('baglanti') ||
    lower.includes('bağlantı')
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

export function formatTrendyolGoBranchErrorSummary(error: string | null | undefined): string {
  const raw = (error || '').trim();
  if (!raw) {
    return '';
  }

  const classified = classifyTrendyolGoBranchConnectionError(raw);
  if (!classified.isConnectionIssue) {
    return classified.shortMessage;
  }

  const targetMatch = raw.match(/POS hedefi\s+([^;\s]+)/i);
  if (targetMatch) return `${classified.shortMessage} (${targetMatch[1]})`;
  // pg_hba names the calling API server, not the target branch.
  if (/pg_hba\.conf|28000|28P01|password authentication/i.test(raw)) return classified.shortMessage;
  const endpointMatch = raw.match(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d{1,5})?\b/);
  return endpointMatch ? `${classified.shortMessage} (${endpointMatch[0]})` : classified.shortMessage;
}

export function formatTrendyolGoBranchPosStatus(task: Pick<ITrendyolGoBranchPosSyncTaskApiDto, 'status' | 'lastError'>): string {
  if (task.status === 'Succeeded') return 'Şubeye yazıldı';
  if (task.status === 'Superseded') return 'Yeni pakete devredildi';
  if (task.status === 'Processing') return 'Şubeye yazılıyor';
  if (task.status === 'Failed') return 'Aktarım durduruldu';
  return task.lastError ? 'Tekrar denenecek' : 'Sıra bekliyor';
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
    /(?:^|\bhttp\s*|\bstatus[: ]+)(?:502|503|504)\b/.test(lower) ||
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
      shortMessage: 'Bağlantı kesildi. Tekrar göndermeden önce sonucu kontrol edin.'
    };
  }

  return {
    isConnectionIssue: false,
    shortMessage: raw.length > 95 ? `${raw.slice(0, 92)}...` : raw
  };
}

function parseUtcTimestampMs(value: string | null | undefined): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized =
    /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(trimmed) && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(trimmed)
      ? `${trimmed.replace(' ', 'T')}Z`
      : trimmed;
  const parsed = Date.parse(normalized);
  return Number.isNaN(parsed) ? null : parsed;
}

function formatTimeTr(timestampMs: number | null): string {
  if (timestampMs === null) return '';
  const date = new Date(timestampMs);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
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

  const succeededCount = wf.reporting ? wf.reporting.succeededItemCount : (
    typeof wf.succeededItemCount === 'number'
      ? wf.succeededItemCount
      : readMatch(summary, /Basarili\s*=\s*(\d+)/i));

  const failedCount = wf.reporting ? wf.reporting.failedItemCount : (
    typeof wf.failedItemCount === 'number'
      ? wf.failedItemCount
      : readMatch(summary, /Hatali\s*=\s*(\d+)/i) ?? readMatch(error, /Hatali\s*=\s*(\d+)/i));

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

  // Strip specific leading barcode/product prefix (both numeric and alphanumeric like FURPA2900751)
  const normalizedCategory = cleaned
    .replace(/^[A-Za-z0-9._-]{5,24}\s+barkodlu\b/gi, 'Barkodlu')
    .replace(/^\d{6,18}\s*(?:barkodlu\s*)?/i, '')
    .replace(/\b[A-Za-z0-9._-]{5,24}\s*barkodlu\b/gi, 'Barkodlu')
    .replace(/\bstoreId\s*:\s*\d+\b/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/Barkodlu\s+Ürün\s+bulunamadı\.?/gi, 'Barkodlu Ürün bulunamadı')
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
  const direct = store.result?.directOutcome;
  if (direct) {
    const errors = [...new Set(direct.packages.flatMap(p => p.error ? [p.error] : []))];
    if (!errors.length && direct.unconfirmedCount) errors.push('Paket sonucu doğrulanamadı');
    if (!errors.length && direct.rejectedCount) errors.push('Trendyol işlemi reddetti');
    return {
      totalBatchCount: direct.packages.length,
      completedBatchCount: direct.packages.filter(p => !p.unconfirmedCount).length,
      succeededItemCount: direct.confirmedCount, failedItemCount: direct.rejectedCount,
      alternateBarcodeRecoveredCount: 0, catalogCreatedCount: 0, hasProductCounts: true,
      pendingItemCount: direct.unconfirmedCount, countsUncertain: direct.unconfirmedCount > 0, hasMappingIssues: false,
      errorGroups: errors.map(message => {
        const error = classifyTrendyolGoError(message);
        return { source: error.source === 'unknown' && !direct.unconfirmedCount && direct.rejectedCount ? 'trendyol' : error.source,
          reason: error.category === 'unknown' && !direct.unconfirmedCount && direct.rejectedCount ? 'Trendyol işlemi reddetti' : error.title,
          action: error.action, count: 0, countIsExact: false };
      }), errorDetails: errors,
      batches: direct.packages.map(p => ({
        batchRequestId: p.batchRequestId, kind: p.kind,
        kindLabel: p.kind === 'SaleStatus' ? 'Satış kapatma' : p.kind === 'StockOnly' ? 'Sadece stok' : 'Fiyat ve stok',
        statusLabel: p.unconfirmedCount ? 'Doğrulanamadı' : p.rejectedCount ? 'Hatalı ürün var' : 'Tamamlandı',
        tone: p.error ? 'warning' : 'success', succeededCount: p.confirmedCount, failedCount: p.rejectedCount,
        alternateBarcodeRecoveredCount: 0, catalogCreatedCount: 0, detail: p.error || ''
      }))
    };
  }
  const initialIdSet = new Set([...initialBatchIds, ...catalogBatchIds]);
  const totalBatchCount = new Set([...initialIdSet, ...workflows.map(wf => wf.batchRequestId)]).size;

  let completedBatchCount = 0;
  let initialSucceeded = 0;
  let initialFailed = 0;
  let recoverySucceeded = 0;
  let recoveryFailed = 0;
  let alternateBarcodeRecoveredCount = 0;
  let catalogCreatedCount = 0;
  let hasProductCounts = false;
  let pendingItemCount = 0;
  let countsUncertain = false;

  const groupedErrors = new Map<string, ITrendyolGoStoreErrorGroup>();
  const errorDetails: string[] = [];
  const batches: ITrendyolGoStoreBatchSummaryItem[] = [];

  for (const wf of workflows) {
    const isCompleted = isTrendyolGoTerminalStatus(wf.status);
    if (isCompleted) {
      completedBatchCount++;
    }

    const counts = parseTrendyolGoWorkflowCounts(wf);
    if (!wf.reporting || counts.succeededCount === null || counts.failedCount === null || wf.reporting.pendingItemCount === null) countsUncertain = true;
    pendingItemCount += wf.reporting?.pendingItemCount ?? 0;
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
    }

    alternateBarcodeRecoveredCount += counts.alternateBarcodeRecoveredCount;
    catalogCreatedCount += counts.catalogCreatedCount;

    const issues = wf.reporting?.groups?.length ? wf.reporting.groups : wf.issues;
    if (issues?.length) {
      for (const issue of issues) {
        if (issue.countIsExact === false) countsUncertain = true;
        const classified = classifyTrendyolGoError(issue.rawMessage || issue.cause || wf.lastError || '', issue);
        const key = classified.code;
        const existing = groupedErrors.get(key);
        if (existing) { existing.count += issue.affectedItemCount; existing.countIsExact = existing.countIsExact !== false && issue.countIsExact !== false; }
        else groupedErrors.set(key, { source: classified.source, productHint: issue.productHint, reason: classified.title, count: issue.affectedItemCount, category: classified.category, action: classified.action, countIsExact: issue.countIsExact ?? false });
      }
    }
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
          const normalized = issues?.length ? null : normalizeStoreErrorReason(seg);
          if (normalized) {
            const key = normalized.reason.toLocaleLowerCase('tr-TR');
            const existing = groupedErrors.get(key);
            if (existing) {
              existing.count += normalized.count;
            } else {
              const error = classifyTrendyolGoError(seg);
              groupedErrors.set(key, { source: error.source, action: error.action, reason: normalized.reason, count: normalized.count, countIsExact: false });
            }
          }
        }
      }
    }

    const batchTone: TrendyolGoLiveTone | 'neutral' =
      wf.status === 'Succeeded' && !(wf.reporting?.pendingItemCount)
        ? 'success'
        : wf.status === 'PartiallySucceeded'
          ? 'warning'
          : wf.status === 'Failed'
            ? 'danger'
          : wf.reporting?.pendingItemCount ? 'warning' : 'info';

    batches.push({
      batchRequestId: wf.batchRequestId,
      kindLabel: formatTrendyolGoBatchWorkflowKindLabel(wf),
      statusLabel: formatTrendyolGoBatchWorkflowLabel(wf),
      tone: batchTone,
      succeededCount: counts.succeededCount,
      failedCount: counts.failedCount,
      alternateBarcodeRecoveredCount: counts.alternateBarcodeRecoveredCount,
      catalogCreatedCount: counts.catalogCreatedCount,
      detail: wf.lastError || wf.resultSummary || '',
      kind: wf.kind, storeId: wf.storeId, createdAtUtc: wf.createdAtUtc
    });
  }

  if (store.result?.errorMessage && !store.result.success && !errorDetails.includes(store.result.errorMessage)) {
    errorDetails.push(store.result.errorMessage);
  }
  if (store.clientError && !errorDetails.includes(store.clientError)) {
    errorDetails.push(store.clientError);
  }

  if (!groupedErrors.size && errorDetails.length) {
    const error = classifyTrendyolGoError(errorDetails[0]);
    groupedErrors.set(error.code, { source: error.source, action: error.action, reason: error.title, count: 0, countIsExact: false });
  }

  // These are operation rows, including separate catalog/recovery stages, never unique products.
  const succeededItemCount = initialSucceeded + recoverySucceeded;
  const failedItemCount = initialFailed + recoveryFailed;
  if (totalBatchCount > workflows.length) countsUncertain = true;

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
    batches,
    pendingItemCount,
    countsUncertain,
    hasMappingIssues: workflows.some(wf => (wf.reporting?.groups ?? wf.issues ?? []).some(issue => /^(BRAND_MAPPING_REQUIRED|CATEGORY_MAPPING_REQUIRED|CATALOG_PRODUCT_NOT_FOUND|BARCODE_MISMATCH)$/.test(issue.code)) || (!wf.reporting && classifyTrendyolGoError(wf.lastError || '').category === 'missing_catalog'))
  };
}

export function buildTrendyolGoModalStoreRows(
  session: ITrendyolGoDirectDispatchSession,
  workflows: readonly ITrendyolGoBatchWorkflowApiDto[],
  branchPosTasks: readonly ITrendyolGoBranchPosSyncTaskApiDto[],
  branchPosSyncEnabled: boolean | null = null,
  nowMs = Date.now()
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
    // Backend itemCount already includes stockSyncItemCount; only fall back if itemCount is 0.
    const itemCount = (result?.itemCount ?? 0) > 0 ? (result?.itemCount ?? 0) : (result?.stockSyncItemCount ?? 0);
    const initialBatchIds = result?.batchRequestIds ?? [];
    const catalogBatchIds = result?.catalogBatchRequestIds ?? [];

    const relatedWorkflows = collectStoreSessionWorkflows(
      store,
      workflows,
      workflowByBatchId,
      sessionFloorMs
    );
    // StageForBatchAsync uses the source task ID as the POS primary key.
    // Old responses without task IDs retain the store/time fallback.
    const posIds = result?.followUpTaskIds?.length
      ? new Set([...result.followUpTaskIds, ...relatedWorkflows.map(workflow => workflow.id)]) : null;
    const relatedPosTasks = branchPosTasks.filter((task) => {
      if (!result) return false;
      const sameStore = task.storeId && store.storeId ? task.storeId === store.storeId : task.warehouseNo === store.warehouseNo;
      if (!sameStore) return false;
      if (posIds) return posIds.has(task.id);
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
    const branchPos = resolveModalBranchPosBadge(
      store,
      trendyol,
      relatedPosTasks,
      branchPosSyncEnabled,
      relatedWorkflows,
      metrics,
      session.startedAtMs,
      nowMs
    );

    const sources = new Set<IssueSource>();
    if (trendyol.tone !== 'success') {
      for (const group of metrics.errorGroups) sources.add(group.source ?? 'unknown');
      if (!sources.size && !trendyol.isConnectionIssue && (trendyol.tone === 'danger' || trendyol.tone === 'warning')) sources.add('unknown');
    }
    if (branchPos.tone === 'danger' || branchPos.tone === 'warning') sources.add('pos');
    if (trendyol.isConnectionIssue || branchPos.isConnectionIssue) sources.add('connection');
    const hasConnectionIssue = sources.has('connection');
    const hasDanger = trendyol.tone === 'danger' || branchPos.tone === 'danger';
    const hasWarning = trendyol.tone === 'warning' || branchPos.tone === 'warning';
    const isPending = trendyol.isPending || branchPos.isPending;

    let overallTone: TrendyolGoLiveTone | 'neutral' = 'success';
    let overallCategory: 'active' | 'succeeded' | 'issues' = 'succeeded';

    const outcome = isPending ? 'active' : store.stage === 'cancelled' ? 'cancelled' : hasDanger ? 'failed' : hasWarning ? 'warning' : 'succeeded';
    if (isPending) {
      overallTone = hasDanger ? 'danger' : hasWarning ? 'warning' : 'info';
      overallCategory = 'active';
    } else if (hasDanger) {
      overallTone = 'danger';
      overallCategory = 'issues';
    } else if (hasWarning) {
      overallTone = 'warning';
      overallCategory = 'issues';
    } else if (store.stage === 'cancelled' || (store.stage === 'dispatched' && itemCount === 0)) {
      overallTone = 'neutral';
      overallCategory = store.stage === 'cancelled' ? 'issues' : 'succeeded';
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
      sources: [...sources],
      hasConnectionIssue,
      trendyol,
      branchPos,
      batchRequestIds: [...initialBatchIds, ...extraBatchIds],
      catalogBatchRequestIds: [...catalogBatchIds],
      metrics,
      outcome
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

  // Only the recovery path can add new package IDs to a tracked submission.
  if (result.followUpTaskIds?.length) {
    const parents = [...collected.values()].filter(wf => wf.kind.startsWith('CatalogThen') ||
      !!wf.alternateBarcodeRecoveredCount || !!wf.catalogCreatedCount);
    if (!parents.length) return [...collected.values()];
    sessionFloorMs = Math.max(sessionFloorMs, Math.min(...parents.map(wf => parseUtcTimestampMs(wf.createdAtUtc) ?? sessionFloorMs)));
  }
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
      label: classified.isConnectionIssue ? 'Bağlantı sorunu' : 'Gönderim hatası',
      detail: classified.shortMessage,
      tone: 'danger',
      isPending: false,
      isConnectionIssue: classified.isConnectionIssue
    };
  }

  const result = store.result;
  if (!result) {
    return {
      label: 'Sonuç alınamadı',
      detail: 'Gönderim sonucu doğrulanamadı',
      tone: 'warning',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (result.directOutcome) {
    const { unconfirmedCount, rejectedCount, confirmedCount, posError, packages } = result.directOutcome;
    const issue = unconfirmedCount || rejectedCount || (!result.success && !posError);
    return {
      label: unconfirmedCount ? `${unconfirmedCount} doğrulanamadı` : rejectedCount ? `${rejectedCount} reddedildi`
        : issue ? 'Kontrol gerekli' : 'Trendyol onayladı',
      detail: packages.find(p => p.error)?.error || (issue ? result.errorMessage : null) || `${confirmedCount} ürün onaylandı`,
      tone: issue ? 'warning' : 'success', isPending: false, isConnectionIssue: false
    };
  }
  if (!result.success && !isTrendyolGoCatalogPending(result) && result.workflowStatus !== 'QueuedWithWarnings') {
    const classified = classifyTrendyolGoUpstreamConnectionError(result.errorMessage);
    const waiting = !!result.followUpTaskIds?.length && metrics.completedBatchCount < metrics.totalBatchCount;
    return {
      label: waiting ? 'Kısmi gönderim' : classified.isConnectionIssue ? 'Bağlantı sorunu' : 'Gönderim hatası',
      detail: waiting ? 'İletilen paketler izleniyor. Tekrar göndermeyin.' : classified.shortMessage,
      tone: waiting ? 'warning' : 'danger',
      isPending: waiting,
      isConnectionIssue: classified.isConnectionIssue
    };
  }

  const effectiveItemCount = (result.itemCount || 0) > 0 ? result.itemCount : (result.stockSyncItemCount || 0);
  const allInitialBatchIds = [
    ...(result.batchRequestIds || []),
    ...(result.catalogBatchRequestIds || [])
  ];

  if (effectiveItemCount === 0 && allInitialBatchIds.length === 0) {
    return {
      label: 'Değişen ürün yok',
      detail: 'Bu şube için gönderilecek ürün bulunmadı',
      tone: 'neutral',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (allInitialBatchIds.some(id => !workflows.some(wf => wf.batchRequestId === id))) {
    return {
      label: result.workflowStatus === 'StockOnlyQueued' ? 'Stok senkronu bekleniyor...' : 'Trendyol onayı bekleniyor...',
      detail: `${effectiveItemCount} ürün kuyruğa alındı`,
      tone: 'info',
      isPending: true,
      isConnectionIssue: false
    };
  }

  const pendingWorkflows = workflows.filter((wf) => !isTrendyolGoTerminalStatus(wf.status));
  const failedWorkflows = workflows.filter((wf) => wf.status === 'Failed');
  const partialWorkflows = workflows.filter((wf) => wf.status === 'PartiallySucceeded');
  const succeededWorkflows = workflows.filter((wf) => wf.status === 'Succeeded');

  const hasAltBarcodeRecovery = workflows.some((wf) =>
    (wf.resultSummary || '').toLocaleLowerCase('tr-TR').includes('farkli barkodla kayitli')
  );

  if (pendingWorkflows.length > 0) {
    if (pendingWorkflows.some((wf) => wf.kind === 'CatalogThenPriceStock' || wf.kind === 'CatalogThenStockOnly')) {
      const stockOnlyCatalog = pendingWorkflows.every((wf) => wf.kind === 'CatalogThenStockOnly');
      return {
        label: 'Eksik katalog açılıyor...',
        detail: stockOnlyCatalog
          ? 'Katalog onayından sonra stok gönderilecek'
          : 'Katalog onayından sonra fiyat ve stok gönderilecek',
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

    if (pendingWorkflows.every((wf) => wf.kind === 'StockOnly')) {
      return {
        label: 'Stok senkronu bekleniyor...',
        detail: 'Webe açık ürün stokları Trendyol Go tarafında işleniyor',
        tone: 'info',
        isPending: true,
        isConnectionIssue: false
      };
    }

    return {
      label: 'Trendyol onayı bekleniyor...',
      detail: `${effectiveItemCount} ürün Trendyol tarafında işleniyor`,
      tone: 'info',
      isPending: true,
      isConnectionIssue: false
    };
  }

  if (failedWorkflows.length > 0) {
    const firstError = failedWorkflows[0]?.lastError || result.errorMessage || 'Gönderim işleminde hata oluştu';
    const classified = classifyTrendyolGoUpstreamConnectionError(firstError);
    const issue = metrics.errorGroups.find(group => group.source === 'furpa') ?? metrics.errorGroups[0];
    const partial = metrics.succeededItemCount > 0;
    return {
      label: partial ? 'Kısmi hata' : classified.isConnectionIssue ? 'Bağlantı sorunu' : 'İşlem tamamlanamadı',
      detail: issue?.reason || classified.shortMessage,
      tone: partial ? 'warning' : 'danger',
      isPending: false,
      isConnectionIssue: classified.isConnectionIssue
    };
  }

  if (metrics.pendingItemCount > 0 || metrics.countsUncertain && workflows.length > 0 && (!metrics.hasProductCounts || workflows.some(wf => wf.reporting && (wf.reporting.succeededItemCount === null || wf.reporting.failedItemCount === null || wf.reporting.pendingItemCount === null)))) {
    return { label: 'Sonuçlar eksik', detail: `${metrics.pendingItemCount} satır sonucu doğrulanmadı; paket ayrıntısını yenileyin.`, tone: 'warning', isPending: false, isConnectionIssue: false };
  }

  if (partialWorkflows.length > 0 || metrics.failedItemCount > 0 || result.workflowStatus === 'QueuedWithWarnings') {
    const allRecoveredViaAlternateBarcode =
      hasAltBarcodeRecovery &&
      succeededWorkflows.length > 0 &&
      partialWorkflows.every((wf) => !(wf.resultSummary || '').toLocaleLowerCase('tr-TR').includes('otomatik katalog acilamadi'));

    if (allRecoveredViaAlternateBarcode && metrics.failedItemCount === 0 && !metrics.countsUncertain) {
      return {
        label: 'Trendyol güncel',
        detail: `${metrics.succeededItemCount || effectiveItemCount} ürün güncel (${metrics.alternateBarcodeRecoveredCount} alt. barkodla düzeltildi)`,
        tone: 'success',
        isPending: false,
        isConnectionIssue: false
      };
    }

    const topReason = metrics.errorGroups.find(group => group.source === 'furpa') ?? metrics.errorGroups[0];
    const compactDetail = topReason?.reason || partialWorkflows[0]?.lastError || result.errorMessage || 'Bazı ürünlerde hata var';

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
    detail: `${metrics.hasProductCounts ? metrics.succeededItemCount : effectiveItemCount} ürün başarıyla güncellendi`,
    tone: 'success',
    isPending: false,
    isConnectionIssue: false
  };
}

const BRANCH_POS_ENQUEUE_GRACE_MS = 20_000;

function resolveModalBranchPosBadge(
  store: ITrendyolGoDirectDispatchStoreProgress,
  trendyol: ITrendyolGoStoreStageBadge,
  posTasks: readonly ITrendyolGoBranchPosSyncTaskApiDto[],
  branchPosSyncEnabled: boolean | null,
  relatedWorkflows: readonly ITrendyolGoBatchWorkflowApiDto[],
  metrics: ITrendyolGoStoreAggregatedMetrics,
  sessionStartedAtMs: number,
  nowMs: number
): ITrendyolGoStoreStageBadge {
  if (store.result?.workflowStatus === 'DirectUnknown' || store.result?.workflowStatus === 'Unconfirmed') {
    return { label: 'Kasa sonucu bilinmiyor', detail: 'Şube kasasını kontrol edin.', tone: 'warning', isPending: false, isConnectionIssue: false };
  }
  const direct = store.result?.directOutcome;
  if (direct) {
    return {
      label: direct.posError ? 'Kasa kontrolü gerekli' : direct.posWrittenCount ? 'Şubeye yazıldı' : 'Kasa aktarımı yok',
      detail: formatTrendyolGoBranchErrorSummary(direct.posError) || (direct.posWrittenCount ? `${direct.posWrittenCount} ürün kasaya yazıldı` : 'Kasaya yazılacak onaylı fiyat veya satış durumu yok.'),
      tone: direct.posError ? 'danger' : direct.posWrittenCount ? 'success' : 'neutral',
      isPending: false, isConnectionIssue: classifyTrendyolGoBranchConnectionError(direct.posError).isConnectionIssue
    };
  }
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
      label: 'Şubeye yazılmadı',
      detail: store.stage === 'cancelled' ? 'Gönderim durduruldu' : 'Gönderim hatası nedeniyle atlandı',
      tone: 'neutral',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (store.result && store.result.itemCount === 0) {
    const hasStockSyncOnly =
      (store.result.stockSyncItemCount || 0) > 0 || store.result.workflowStatus === 'StockOnlyQueued';
    return {
      label: 'Gerekli değil',
      detail: hasStockSyncOnly
        ? 'Yalnızca Trendyol Go stokları güncellendi (şube kasasına fiyat yazılmaz)'
        : 'Değişen ürün yok',
      tone: 'neutral',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (branchPosSyncEnabled === false) {
    return {
      label: 'Kasa aktarımı kapalı',
      detail: 'Şubeye yazılmaz (yönetim ayarlarında kapalı)',
      tone: 'neutral',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (posTasks.length > 0) {
    const deliveries = posTasks.filter(t => t.status !== 'Superseded');
    const totalPosItems = deliveries.reduce((sum, t) => sum + (t.itemCount || 0), 0);
    const totalBlockedItems = deliveries.reduce((sum, t) => sum + (t.blockedItemCount || 0), 0);

    const failedTask = posTasks.find((t) => t.status === 'Failed');
    if (failedTask) {
      const classified = classifyTrendyolGoBranchConnectionError(failedTask.lastError);
      return {
        label: 'Şubeye yazılamadı',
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
        label: formatTrendyolGoBranchPosStatus(retryingTask),
        detail: [classified.shortMessage, retryingTask.status === 'Pending' && retryingTask.nextAttemptAtUtc
          ? 'Sonraki deneme ' + formatTimeTr(parseUtcTimestampMs(retryingTask.nextAttemptAtUtc)) : 'Tekrar deneniyor'].join(' · '),
        tone: 'danger',
        isPending: true,
        isConnectionIssue: classified.isConnectionIssue
      };
    }

    const pendingTask = deliveries.find(t => t.status === 'Processing') ?? deliveries.find(t => t.status === 'Pending');
    if (pendingTask) {
      const elapsed = Math.floor((nowMs - (parseUtcTimestampMs(pendingTask.createdAtUtc) ?? nowMs)) / 60000);
      return {
        label: formatTrendyolGoBranchPosStatus(pendingTask),
        detail: `${pendingTask.itemCount} ürün` + (elapsed > 0 ? ` · ${elapsed} dk önce sıraya alındı` : ''),
        tone: 'info',
        isPending: true,
        isConnectionIssue: false
      };
    }

    const unverified = relatedWorkflows.filter(wf => /pos kuyru[gğ]una yaz[iı]ld[iı]/i.test(wf.resultSummary || '') &&
      !posTasks.some(task => task.id === wf.id));
    if (store.result?.followUpTaskIds?.length && unverified.length) {
      const waiting = unverified.some(wf => nowMs - (parseUtcTimestampMs(wf.completedAtUtc) ?? sessionStartedAtMs) < BRANCH_POS_ENQUEUE_GRACE_MS);
      return { label: waiting ? 'Kasa görevi bekleniyor' : 'Kasa sonucu eksik',
        detail: `${unverified.length} paketin kasa sonucu henüz doğrulanmadı.`,
        tone: waiting ? 'info' : 'warning', isPending: waiting, isConnectionIssue: false };
    }

    if (deliveries.length !== posTasks.length) {
      return {
        label: 'Yeni pakete devredildi',
        detail: 'Aynı ürünleri içeren daha güncel kasa görevini takip edin.',
        tone: 'neutral',
        isPending: false,
        isConnectionIssue: false
      };
    }

    const latestCompletedMs = deliveries.reduce<number | null>((latest, task) => {
      const ms = parseUtcTimestampMs(task.completedAtUtc);
      if (ms === null) return latest;
      return latest === null || ms > latest ? ms : latest;
    }, null);
    const completedTime = formatTimeTr(latestCompletedMs);
    const detailParts = [
      totalPosItems > 0 ? `${totalPosItems} ürün şube kasasına yazıldı` : 'Fiyatlar şube kasasına yazıldı'
    ];
    if (totalBlockedItems > 0) {
      detailParts.push(`${totalBlockedItems} engelli`);
    }
    if (completedTime) {
      detailParts.push(completedTime);
    }

    return {
      label: 'Şubeye yazıldı',
      detail: detailParts.join(' · '),
      tone: 'success',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (trendyol.isPending) {
    return {
      label: 'Trendyol onayı bekleniyor',
      detail: 'Onay sonrası şube kasasına aktarılacak',
      tone: 'neutral',
      isPending: true,
      isConnectionIssue: false
    };
  }

  if (metrics.hasProductCounts && metrics.succeededItemCount === 0 && !metrics.countsUncertain) {
    return {
      label: 'Şubeye yazılmadı',
      detail: 'Başarılı ürün olmadığı için kasa aktarımı yapılmadı',
      tone: 'neutral',
      isPending: false,
      isConnectionIssue: false
    };
  }

  if (relatedWorkflows.length && relatedWorkflows.every(wf => wf.kind === 'StockOnly')) {
    return { label: 'Gerekli değil', detail: 'Stok güncellemesi kasaya yazılmaz.', tone: 'neutral', isPending: false, isConnectionIssue: false };
  }

  const latestWorkflowCompletedMs = relatedWorkflows.reduce<number | null>((latest, wf) => {
    const ms = parseUtcTimestampMs(wf.completedAtUtc) ?? parseUtcTimestampMs(wf.createdAtUtc);
    if (ms === null) return latest;
    return latest === null || ms > latest ? ms : latest;
  }, null);
  const referenceMs = latestWorkflowCompletedMs ?? store.dispatchedAtMs ?? sessionStartedAtMs;
  const elapsedMs = nowMs - referenceMs;

  if (elapsedMs >= 0 && elapsedMs < BRANCH_POS_ENQUEUE_GRACE_MS) {
    return {
      label: 'Kasa görevi bekleniyor...',
      detail: 'Şube kasa aktarımı otomatik kontrol ediliyor',
      tone: 'info',
      isPending: true,
      isConnectionIssue: false
    };
  }

  const expected = relatedWorkflows.some(wf => /(?:pos|kasa) kuyru[gğ]una yaz[iı]ld[iı]/i.test(wf.resultSummary || ''));
  return {
    label: expected ? 'Kasa sonucu doğrulanamadı' : 'Kasa görevi görünmüyor',
    detail: expected ? 'Kasa kuyruğunu kontrol edin. Paketi yeniden göndermeyin.' : 'Bu gönderim için eşleşen kasa kaydı bulunamadı.',
    tone: expected ? 'warning' : 'neutral',
    isPending: false,
    isConnectionIssue: false
  };
}

export interface TrendyolGoRecoveryBatchMetadata { batchRequestId: string; storeId?: number; kind?: string; createdAtUtc?: string; }

function recoveryOperation(kind: string, result: unknown): string {
  const type = isTrendyolGoRecord(result) ? getTrendyolGoTextValue(result, 'batchRequestType').toLowerCase() : '';
  if (/create|onboard|catalog/.test(type) || /^CatalogThen/.test(kind)) return 'catalog';
  if (kind === 'StockOnly') return 'stock';
  if (kind === 'SaleStatus') return 'sale';
  if (kind === 'PriceStock') return 'price-stock';
  return '';
}

export function buildTrendyolGoRecoveryLookup(
  batchResults: Readonly<Record<string, TrendyolGoJsonDto>>,
  metadata: readonly TrendyolGoRecoveryBatchMetadata[]
): (batchId: string, storeId: number, barcode: string) => string {
  const known = new Map<string, { storeId: number; operation: string; time: number }>();
  const successes = new Map<string, number>();
  const conflictingStores = new Set<string>();
  for (const batch of metadata) {
    if (!batch.storeId) continue;
    const result = batchResults[batch.batchRequestId];
    const operation = recoveryOperation(batch.kind || '', result);
    const rawDate = isTrendyolGoRecord(result) ? result['creationDate'] : null;
    const time = typeof rawDate === 'number' && rawDate > 0 ? (rawDate < 1e12 ? rawDate * 1000 : rawDate)
      : parseUtcTimestampMs(typeof rawDate === 'string' ? rawDate : batch.createdAtUtc);
    if (!operation || time === null) continue;
    if (isTrendyolGoRecord(result)) {
      const rawStoreId = getTrendyolGoNumericValue(result, 'storeId');
      if (rawStoreId !== null && rawStoreId !== batch.storeId) continue;
    }
    known.set(batch.batchRequestId, { storeId: batch.storeId, operation, time });
    const rawItems = isTrendyolGoRecord(result) && Array.isArray(result['items']) ? result['items'] : [];
    for (const raw of rawItems) {
      if (!isTrendyolGoRecord(raw)) continue;
      const storeId = getTrendyolGoNumericValue(raw, 'storeId', 'requestItem.storeId', 'requestItem.product.storeId');
      if (storeId !== null && storeId !== batch.storeId) conflictingStores.add(`${batch.batchRequestId}|${getTrendyolGoTextValue(raw, 'barcode', 'requestItem.barcode', 'requestItem.product.productBarcode', 'requestItem.product.barcode')}`);
    }
    for (const item of parseTrendyolGoBatchItems(result)) {
      if (!item.isSucceeded || !item.barcode || item.barcode === '-') continue;
      if (conflictingStores.has(`${batch.batchRequestId}|${item.barcode}`)) continue;
      const key = `${batch.storeId}|${operation}|${item.barcode}`;
      successes.set(key, Math.max(successes.get(key) ?? 0, time));
    }
  }
  return (batchId, storeId, barcode) => {
    const original = known.get(batchId);
    return original?.storeId === storeId && !conflictingStores.has(`${batchId}|${barcode}`) && (successes.get(`${storeId}|${original.operation}|${barcode}`) ?? 0) > original.time
      ? 'Düzeltildi: sonraki aynı işlem başarılı'
      : 'Bu işlemde başarısız; sonraki aynı işlem sonucu doğrulanmadı';
  };
}

export function trendyolGoRecoveryBatchIds(rows: readonly ITrendyolGoModalStoreRowView[]): string[] {
  return rows.flatMap(row => row.metrics.batches.filter(candidate => (candidate.succeededCount ?? 0) > 0 && row.metrics.batches.some(failed =>
    (failed.failedCount ?? 0) > 0 && failed.kind && candidate.kind === failed.kind && candidate.storeId === failed.storeId &&
    (parseUtcTimestampMs(candidate.createdAtUtc) ?? 0) > (parseUtcTimestampMs(failed.createdAtUtc) ?? Infinity)
  )).map(batch => batch.batchRequestId));
}

export function buildTrendyolGoFailedExcelRows(
  rows: readonly ITrendyolGoModalStoreRowView[],
  batchResults: Readonly<Record<string, TrendyolGoJsonDto>>,
  productLookup: ReadonlyMap<string, { stockCode: string; productName: string }>,
  fetchErrors: Readonly<Record<string, string>> = {}
): ITrendyolGoFailedExcelRow[] {
  const output: ITrendyolGoFailedExcelRow[] = [];
  const seenKeys = new Set<string>();
  const recoveryStatus = buildTrendyolGoRecoveryLookup(batchResults, rows.flatMap(row => row.metrics.batches));

  const pushUnique = (entry: ITrendyolGoFailedExcelRow) => {
    const key = `${entry.warehouseNo}|${entry.source}|${entry.barcode}|${entry.batchRequestId}|${entry.reason}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    const classified = classifyTrendyolGoError(entry.reason);
    output.push({ operation: 'Bilinmiyor', currentStatus: 'Geçmiş hata; güncel ürün sonucu doğrulanmadı',
      code: classified.code, title: classified.title, action: classified.action, rawMessage: entry.reason,
      completeness: 'Alınan işlem satırları', ...entry });
  };

  for (const row of rows) {
    let addedBatchItemErrors = 0;

    const candidateBatchIds = Array.from(
      new Set([
        ...row.metrics.batches.map((b) => b.batchRequestId),
        ...row.batchRequestIds,
        ...row.catalogBatchRequestIds
      ])
    ).filter(Boolean);

    for (const batchId of candidateBatchIds) {
      const batchResult = batchResults[batchId];
      const batch = row.metrics.batches.find(b => b.batchRequestId === batchId);
      if (fetchErrors[batchId]) {
        pushUnique({ warehouseNo: row.warehouseNo, storeName: row.storeName, source: 'Rapor', barcode: '-', stockCode: '', productName: '',
          reason: fetchErrors[batchId], batchRequestId: batchId, operation: batch?.kindLabel || 'Bilinmiyor',
          currentStatus: 'Sonuç alınamadı', completeness: 'Eksik rapor: paket ayrıntısı alınamadı' });
      }
      if (!batchResult) continue;
      const failedItems = parseTrendyolGoBatchItems(batchResult).filter(item => item.isFailed);
      const summary = parseTrendyolGoBatchSummary(batchResult);
      if (summary && (summary.countsUncertain || summary.pendingItemCount > 0 || summary.itemCount > parseTrendyolGoBatchItems(batchResult).length)) {
        pushUnique({ warehouseNo: row.warehouseNo, storeName: row.storeName, source: 'Rapor', barcode: '-', stockCode: '', productName: '',
          reason: 'Paketin bekleyen veya ayrıntısı dönmeyen satırları var.', batchRequestId: batchId,
          operation: batch?.kindLabel || formatTrendyolGoBatchRequestTypeLabel(summary.batchRequestType),
          currentStatus: summary.statusLabel, completeness: 'Eksik rapor: sonuçlar kesinleşmedi veya satırlar eksik' });
      }
      for (const item of failedItems) {
        const lookup = productLookup.get(item.barcode);
        const classified = item.errors[0] ?? classifyTrendyolGoError(item.reasons.join(' | '));
        pushUnique({
          warehouseNo: row.warehouseNo,
          storeName: row.storeName,
          source: errorSourceText(item.errors.length ? item.errors : [classified]),
          barcode: item.barcode,
          stockCode: (item.stockCode !== '-' ? item.stockCode : '') || lookup?.stockCode || '',
          productName: item.productName || lookup?.productName || '',
          reason: item.reasons.join(' | '),
          batchRequestId: batchId,
          operation: batch?.kindLabel || formatTrendyolGoBatchRequestTypeLabel(summary?.batchRequestType),
          currentStatus: recoveryStatus(batchId, row.storeId, item.barcode),
          code: item.errors.map(error => error.code).join(' | ') || classified.code,
          title: item.errors.map(error => error.title).join(' | ') || classified.title,
          action: item.errors.map(error => error.action).join(' | ') || classified.action,
          rawMessage: item.reasons.join(' | ') || classified.rawMessage
        });
        addedBatchItemErrors++;
      }
    }

    const hasTrendyolFailure =
      row.stage === 'error' ||
      row.trendyol.tone === 'danger' ||
      row.trendyol.tone === 'warning' ||
      row.metrics.failedItemCount > 0;

    if (hasTrendyolFailure && addedBatchItemErrors === 0) {
      const details = row.metrics.errorDetails.length > 0
        ? row.metrics.errorDetails
        : [row.trendyol.detail || row.trendyol.label || 'Gönderim hatası'];

      for (const detail of details) {
        const parsedDetail = parseWorkflowErrorDetailLine(detail);
        const lookup = parsedDetail.barcode ? productLookup.get(parsedDetail.barcode) : undefined;
        pushUnique({
          warehouseNo: row.warehouseNo,
          storeName: row.storeName,
          source: issueSourceLabels[classifyTrendyolGoError(detail).source],
          barcode: parsedDetail.barcode || '-',
          stockCode: lookup?.stockCode || '',
          productName: parsedDetail.productName || lookup?.productName || '',
          reason: parsedDetail.reason,
          batchRequestId: candidateBatchIds[0] || '-'
        });
      }
    }

    if (row.branchPos.tone === 'danger') {
      pushUnique({
        warehouseNo: row.warehouseNo,
        storeName: row.storeName,
        source: 'Şube Kasa',
        barcode: '-',
        stockCode: '',
        productName: '',
        reason: `${row.branchPos.label}${row.branchPos.detail ? ': ' + row.branchPos.detail : ''}`,
        batchRequestId: '-'
      });
    }
  }

  return output;
}

function parseWorkflowErrorDetailLine(raw: string): {
  barcode: string;
  productName: string;
  reason: string;
} {
  const trimmed = raw.trim();
  const match = trimmed.match(/^([A-Za-z0-9._-]{5,30})\s*\(([^)]+)\)\s*:\s*(.+)$/);
  if (match) {
    return {
      barcode: match[1].trim(),
      productName: match[2].trim(),
      reason: match[3].trim()
    };
  }
  return {
    barcode: '',
    productName: '',
    reason: trimmed || 'Bilinmeyen hata'
  };
}

export function buildTrendyolGoModalSessionSummary(
  session: ITrendyolGoDirectDispatchSession,
  rows: readonly ITrendyolGoModalStoreRowView[]
): ITrendyolGoModalSessionSummary {
  const totalCount = rows.length;
  const sentCount = session.stores.filter(s => s.stage === 'dispatched' && (!!s.result?.batchRequestIds?.length ||
    !!s.result?.catalogBatchRequestIds?.length || !!s.result?.directOutcome?.packages.length)).length;
  const activeCount = rows.filter((r) => r.overallCategory === 'active').length;
  const succeededCount = rows.filter((r) => r.outcome === 'succeeded').length;
  const issueCount = rows.filter((r) => r.overallCategory === 'issues').length;
  const hardFailureCount = rows.filter((r) => r.overallTone === 'danger').length;
  const connectionIssueCount = rows.filter((r) => r.hasConnectionIssue).length;
  const warningCount = rows.filter(r => r.outcome === 'warning' || r.outcome === 'cancelled').length;
  const failedCount = rows.filter(r => r.outcome === 'failed').length;
  const completedCount = rows.filter(r => r.outcome !== 'active').length;
  const totalPendingItems = rows.reduce((sum, row) => sum + row.metrics.pendingItemCount, 0);
  const completedBatchCount = rows.reduce((sum, row) => sum + row.metrics.completedBatchCount, 0);
  const totalBatchCount = rows.reduce((sum, row) => sum + row.metrics.totalBatchCount, 0);
  const totalItemsDispatched = rows.reduce((sum, r) => sum + r.itemCount, 0);
  const totalSucceededItems = rows.reduce(
    (sum, r) => sum + r.metrics.succeededItemCount,
    0
  );
  const totalFailedItems = rows.reduce((sum, r) => sum + r.metrics.failedItemCount, 0);
  const totalAlternateRecoveredItems = rows.reduce((sum, r) => sum + r.metrics.alternateBarcodeRecoveredCount, 0);
  const totalCatalogCreatedItems = rows.reduce((sum, r) => sum + r.metrics.catalogCreatedCount, 0);
  const hasItemCounts = rows.some((r) => r.metrics.hasProductCounts);

  const progressPercent = totalBatchCount === 0
    ? (totalCount === 0 ? 0 : Math.round(completedCount / totalCount * 100))
    : Math.round(completedBatchCount / totalBatchCount * 100);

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
    subtitle = `${completedCount}/${totalCount} şube sonuçlandı · ${activeCount} şube işlemde` +
      (connectionIssueCount > 0 ? ` · ${connectionIssueCount} şubede bağlantı sorunu var` : '');
  } else if (session.cancelRequested) {
    tone = 'warning';
    headline = 'Gönderim durduruldu';
    subtitle = `${sentCount}/${totalCount} şube işlendi · ${succeededCount} başarılı · ${issueCount} sorunlu`;
  } else if (issueCount === 0) {
    tone = 'success';
    headline = 'Tüm şubeler başarıyla güncellendi';
    subtitle = `${totalCount} şube, toplam ${totalItemsDispatched} ürün tamamlandı`;
  } else if (succeededCount === 0 && hardFailureCount === 0 && connectionIssueCount === 0) {
    tone = 'warning';
    headline = 'Gönderim kısmi hata ile tamamlandı';
    subtitle = hasItemCounts && totalSucceededItems > 0
      ? `${issueCount}/${totalCount} şubede kısmi hata (${totalSucceededItems.toLocaleString('tr-TR')} başarılı, ${totalFailedItems.toLocaleString('tr-TR')} hatalı)`
      : `${issueCount}/${totalCount} şubede kısmi hata tespit edildi`;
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
    tone,
    completedCount, warningCount, failedCount, totalPendingItems, completedBatchCount, totalBatchCount
  };
}

export type TrendyolGoWorkflowFilter = 'all' | 'active' | 'issues' | 'succeeded';

export interface ITrendyolGoWorkflowSummaryView {
  counts: string;
  sources: IssueSource[];
  headline: string;
  issues: NonNullable<ITrendyolGoBatchWorkflowApiDto['issues']>;
  details: string[];
  extraCount: number;
  hasExpandableDetail: boolean;
}

function workflowIssues(item: ITrendyolGoBatchWorkflowApiDto) {
  return item.reporting?.groups?.length ? item.reporting.groups : item.issues ?? [];
}

export function parseTrendyolGoWorkflowSummary(
  item: ITrendyolGoBatchWorkflowApiDto
): ITrendyolGoWorkflowSummaryView {
  const issues = workflowIssues(item);
  const sources = new Set(issues.map(issue => classifyTrendyolGoError(issue.cause, issue).source));
  if (!sources.size && isWorkflowIssue(item)) sources.add(classifyTrendyolGoError(item.lastError || '').source);
  const messages = [item.resultSummary, item.lastError].map(text => text?.trim() || '').filter(Boolean);
  const details = [...new Set(issues.length
    ? [...messages, ...issues.flatMap(issue => [...(issue.rawMessages ?? []), issue.rawMessage || ''])].filter(Boolean)
    : messages.flatMap(text => text.split(/\s*;\s*/)).filter(Boolean))];
  const first = issues[0];
  const raw = details[0] || '';
  const { succeededCount, failedCount } = parseTrendyolGoWorkflowCounts(item);
  const counts = [
    succeededCount != null ? `${succeededCount} başarılı` : '',
    failedCount != null ? `${failedCount} hatalı` : '',
    item.reporting?.pendingItemCount ? `${item.reporting.pendingItemCount} bekliyor` : ''
  ].filter(Boolean).join(' · ');
  const preview = raw.length > 100 ? raw.slice(0, 100).trimEnd() + '…' : raw;
  const headline = first?.title || first?.cause || (succeededCount != null && failedCount != null ? counts : preview || counts) || '—';
  return {
    headline, counts, sources: [...sources],
    issues,
    details,
    extraCount: Math.max(0, (issues.length || details.length) - 1),
    hasExpandableDetail: !!first || details.length > 1 || (!!raw && headline !== raw)
  };
}

export function normalizeWorkflowSearchText(value: string): string {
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

export function isWorkflowIssue(item: Pick<ITrendyolGoBatchWorkflowApiDto, 'status' | 'lastError'>): boolean {
  return item.status === 'Failed' || item.status === 'PartiallySucceeded' ||
    (item.status === 'Pending' || item.status === 'Processing') && !!item.lastError;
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
    if (filter === 'issues' && !isWorkflowIssue(item)) {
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
        ...workflowIssues(item).flatMap(issue => [issue.code, issue.title, issue.productHint, issue.cause, issue.impact, issue.recommendedAction || issue.action]),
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
  syncWebProductStocks?: boolean;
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

  return rawMessage.replace(/\.+$/, '');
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

  if (input.selectedStoreId === null) {
    return false;
  }

  return input.syncWebProductStocks === true || (input.hasPreview && input.previewCount > 0);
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

export interface ITrendyolGoClaimItemView {
  claimLineItemId: string;
  productName: string;
  barcode: string;
  price: string;
  priceNumber: number | null;
  status: string;
  statusLabel: string;
  statusTone: TrendyolGoLiveTone | 'neutral';
  reasonName: string;
  customerNote: string | null;
  raw: JsonRecord;
}

export interface ITrendyolGoClaimCardView {
  claimId: string;
  orderNumber: string;
  customerName: string;
  storeName: string;
  claimDate: string;
  statusLabel: string;
  statusTone: TrendyolGoLiveTone | 'neutral';
  items: readonly ITrendyolGoClaimItemView[];
  totalAmount: string;
  raw: JsonRecord;
}

export interface ITrendyolGoClaimsPage {
  items: readonly ITrendyolGoClaimCardView[];
  totalElements: number;
  totalPages: number;
}

export interface ITrendyolGoStoreProductView {
  barcode: string;
  stockCode: string;
  title: string;
  brandName: string;
  brandId: number | null;
  categoryName: string;
  categoryId: number | null;
  imageUrl: string | null;
  sellingPrice: number | null;
  originalPrice: number | null;
  stock: number | null;
  vatRate: number | null;
  onSale: boolean;
  approved: boolean;
  locked: boolean;
  rejected: boolean;
  rejectReason: string | null;
  statusLabel: string;
  statusTone: TrendyolGoLiveTone | 'neutral';
  raw: JsonRecord;
}

export interface ITrendyolGoStoreProductsPage {
  items: readonly ITrendyolGoStoreProductView[];
  totalElements: number;
  totalPages: number;
}

export function getTrendyolGoClaimStatusMeta(rawStatus: string): { label: string; tone: TrendyolGoLiveTone | 'neutral' } {
  const normalized = rawStatus.trim().toLowerCase();
  if (!normalized) return { label: 'Bilinmiyor', tone: 'neutral' };
  if (normalized.includes('waiting') || normalized.includes('created') || normalized.includes('pending') || normalized.includes('action')) {
    return { label: 'Onay Bekliyor', tone: 'warning' };
  }
  if (normalized.includes('accept') || normalized.includes('approv') || normalized.includes('refund')) {
    return { label: 'Kabul Edildi', tone: 'success' };
  }
  if (normalized.includes('reject')) {
    return { label: 'Reddedildi', tone: 'danger' };
  }
  if (normalized.includes('cancel')) {
    return { label: 'İptal', tone: 'neutral' };
  }
  if (normalized.includes('unresolve') || normalized.includes('objection') || normalized.includes('dispute')) {
    return { label: 'İtirazda', tone: 'info' };
  }
  return { label: rawStatus, tone: 'neutral' };
}

export function parseTrendyolGoClaimsResponse(response: unknown): ITrendyolGoClaimsPage {
  const content: unknown[] = Array.isArray(response)
    ? response
    : isTrendyolGoRecord(response) && Array.isArray(response['content'])
      ? response['content']
      : isTrendyolGoRecord(response) && Array.isArray(response['claims'])
        ? response['claims']
        : [];
  const totalElements = isTrendyolGoRecord(response)
    ? (getTrendyolGoNumericValue(response, 'totalElements', 'totalCount') ?? content.length)
    : content.length;
  const totalPages = isTrendyolGoRecord(response)
    ? (getTrendyolGoNumericValue(response, 'totalPages') ?? 1)
    : 1;

  const claims: ITrendyolGoClaimCardView[] = [];
  for (const entry of content) {
    if (!isTrendyolGoRecord(entry)) continue;
    const claimId = getTrendyolGoTextValue(entry, 'id', 'claimId');
    if (!claimId) continue;

    const orderNumber = getTrendyolGoTextValue(entry, 'orderNumber', 'orderNo') || '-';
    const firstName = getTrendyolGoTextValue(entry, 'customerFirstName', 'customer.firstName');
    const lastName = getTrendyolGoTextValue(entry, 'customerLastName', 'customer.lastName');
    const customerName = `${firstName} ${lastName}`.trim()
      || getTrendyolGoTextValue(entry, 'customerName', 'customer.fullName')
      || 'Müşteri';
    const storeName = getTrendyolGoTextValue(entry, 'storeName', 'store.name') || '';
    const rawDate = entry['claimDate'] ?? entry['createdDate'] ?? entry['lastModifiedDate'];
    const claimDate = formatTrendyolGoEpochOrIsoDate(rawDate);

    const rawGroups = Array.isArray(entry['items']) ? entry['items'] : [];
    const parsedItems: ITrendyolGoClaimItemView[] = [];
    let amountSum = 0;

    for (const group of rawGroups) {
      if (!isTrendyolGoRecord(group)) continue;
      const orderLine = isTrendyolGoRecord(group['orderLine']) ? group['orderLine'] : group;
      const claimItems = Array.isArray(group['claimItems']) ? group['claimItems'] : [group];
      const productName = getTrendyolGoTextValue(orderLine, 'productName', 'name', 'title') || 'Ürün';
      const barcode = getTrendyolGoTextValue(orderLine, 'barcode', 'merchantSku', 'sku') || '-';
      const priceNumber = getTrendyolGoNumericValue(orderLine, 'price', 'amount', 'unitPrice');

      for (const ci of claimItems) {
        if (!isTrendyolGoRecord(ci)) continue;
        const itemId = getTrendyolGoTextValue(ci, 'id', 'claimLineItemId', 'claimItemId');
        const rawStatus = getTrendyolGoTextValue(ci, 'claimItemStatus.name', 'claimItemStatus', 'status');
        const statusMeta = getTrendyolGoClaimStatusMeta(rawStatus);
        const reasonName = getTrendyolGoTextValue(
          ci,
          'customerClaimItemReason.name',
          'trendyolClaimItemReason.name',
          'reasonName',
          'reason'
        ) || '-';
        const customerNote = getTrendyolGoTextValue(ci, 'customerNote', 'note', 'description') || null;
        const itemPrice = getTrendyolGoNumericValue(ci, 'price', 'amount') ?? priceNumber;
        if (itemPrice !== null) amountSum += itemPrice;

        parsedItems.push({
          claimLineItemId: itemId,
          productName,
          barcode,
          price: formatTryCurrency(itemPrice),
          priceNumber: itemPrice,
          status: rawStatus || '-',
          statusLabel: statusMeta.label,
          statusTone: statusMeta.tone,
          reasonName,
          customerNote,
          raw: ci
        });
      }
    }

    const primaryStatus = parsedItems.find((i) => i.statusTone === 'warning')
      ?? parsedItems[0];
    const cardStatus = primaryStatus
      ? { label: primaryStatus.statusLabel, tone: primaryStatus.statusTone }
      : getTrendyolGoClaimStatusMeta(getTrendyolGoTextValue(entry, 'status', 'claimStatus'));

    claims.push({
      claimId,
      orderNumber,
      customerName,
      storeName,
      claimDate,
      statusLabel: cardStatus.label,
      statusTone: cardStatus.tone,
      items: parsedItems,
      totalAmount: formatTryCurrency(amountSum > 0 ? amountSum : null),
      raw: entry
    });
  }

  return { items: claims, totalElements, totalPages: Math.max(1, totalPages) };
}

export function parseTrendyolGoStoreProductsResponse(response: unknown): ITrendyolGoStoreProductsPage {
  const content: unknown[] = Array.isArray(response)
    ? response
    : isTrendyolGoRecord(response) && Array.isArray(response['content'])
      ? response['content']
      : isTrendyolGoRecord(response) && Array.isArray(response['products'])
        ? response['products']
        : [];
  const totalElements = isTrendyolGoRecord(response)
    ? (getTrendyolGoNumericValue(response, 'totalElements', 'totalCount') ?? content.length)
    : content.length;
  const totalPages = isTrendyolGoRecord(response)
    ? (getTrendyolGoNumericValue(response, 'totalPages') ?? 1)
    : 1;

  const items: ITrendyolGoStoreProductView[] = [];
  for (const entry of content) {
    if (!isTrendyolGoRecord(entry)) continue;
    const barcode = getTrendyolGoTextValue(entry, 'barcode');
    if (!barcode) continue;

    const stockCode = getTrendyolGoTextValue(entry, 'stockCode', 'sku', 'productMainId') || '-';
    const title = getTrendyolGoTextValue(entry, 'title', 'name', 'productName') || barcode;
    const brandName = getTrendyolGoTextValue(entry, 'brand', 'brandName', 'brand.name') || '-';
    const brandId = getTrendyolGoNumericValue(entry, 'brandId', 'brand.id');
    const categoryName = getTrendyolGoTextValue(entry, 'categoryName', 'category.name') || '-';
    const categoryId = getTrendyolGoNumericValue(entry, 'categoryId', 'pimCategoryId', 'category.id');

    let imageUrl: string | null = getTrendyolGoTextValue(entry, 'imageUrl') || null;
    if (!imageUrl && Array.isArray(entry['images']) && entry['images'].length > 0) {
      const first = entry['images'][0];
      imageUrl = typeof first === 'string'
        ? first
        : isTrendyolGoRecord(first)
          ? (getTrendyolGoTextValue(first, 'url', 'imageUrl') || null)
          : null;
    }

    const sellingPrice = getTrendyolGoNumericValue(entry, 'sellingPrice', 'salePrice', 'price');
    const originalPrice = getTrendyolGoNumericValue(entry, 'originalPrice', 'listPrice');
    const stock = getTrendyolGoNumericValue(entry, 'stock', 'quantity');
    const vatRate = getTrendyolGoNumericValue(entry, 'vatRate');
    const onSale = entry['onSale'] === true || entry['isActive'] === true;
    const approved = entry['approved'] === true;
    const locked = entry['locked'] === true;
    const rejected = entry['rejected'] === true;

    let rejectReason: string | null = null;
    if (Array.isArray(entry['rejectReasonDetails']) && entry['rejectReasonDetails'].length > 0) {
      rejectReason = entry['rejectReasonDetails']
        .map((r) => (isTrendyolGoRecord(r) ? getTrendyolGoTextValue(r, 'rejectReasonDetail', 'rejectReason') : String(r)))
        .filter(Boolean)
        .join(' • ') || null;
    } else {
      rejectReason = getTrendyolGoTextValue(entry, 'rejectReason', 'lockedReason') || null;
    }

    let statusLabel = 'Satışta';
    let statusTone: TrendyolGoLiveTone | 'neutral' = 'success';
    if (rejected) {
      statusLabel = 'Reddedildi';
      statusTone = 'danger';
    } else if (locked) {
      statusLabel = 'Kilitli';
      statusTone = 'danger';
    } else if (!onSale) {
      statusLabel = 'Satışa Kapalı';
      statusTone = 'warning';
    } else if ((stock ?? 0) <= 0) {
      statusLabel = 'Stok Yok';
      statusTone = 'warning';
    }

    items.push({
      barcode,
      stockCode,
      title,
      brandName,
      brandId,
      categoryName,
      categoryId,
      imageUrl,
      sellingPrice,
      originalPrice,
      stock,
      vatRate,
      onSale,
      approved,
      locked,
      rejected,
      rejectReason,
      statusLabel,
      statusTone,
      raw: entry
    });
  }

  return { items, totalElements, totalPages: Math.max(1, totalPages) };
}

function formatTrendyolGoEpochOrIsoDate(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    const ms = value < 1e12 ? value * 1000 : value;
    return new Date(ms).toLocaleString('tr-TR', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toLocaleString('tr-TR', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    }
    return value.trim();
  }
  return '-';
}

export interface ITrendyolGoRankedBrandOption {
  readonly id: number;
  readonly name: string;
  readonly score: number;
  readonly isRecommended: boolean;
  readonly matchLabel: string | null;
}

export interface ITrendyolGoRankedCategorySuggestion {
  readonly categoryId: number;
  readonly name: string;
  readonly path: string;
  readonly score: number;
  readonly isTopRecommendation: boolean;
}

export function foldTurkishToAscii(value: string): string {
  return value
    .replace(/Ç/g, 'C').replace(/ç/g, 'c')
    .replace(/Ğ/g, 'G').replace(/ğ/g, 'g')
    .replace(/İ/g, 'I').replace(/ı/g, 'i')
    .replace(/Ö/g, 'O').replace(/ö/g, 'o')
    .replace(/Ş/g, 'S').replace(/ş/g, 's')
    .replace(/Ü/g, 'U').replace(/ü/g, 'u');
}

function normalizeForMatching(value: string): string {
  return foldTurkishToAscii(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function stemTurkishMatchToken(token: string): string {
  if (token.length < 5) {
    return token;
  }
  return token
    .replace(/(lari|leri)$/i, '')
    .replace(/(lar|ler)$/i, '')
    .replace(/(si|su|i|u)$/i, (suffix) => (token.length - suffix.length >= 4 ? '' : suffix));
}

const MATCH_STOP_WORDS = new Set([
  've', 'ile', 'icin', 'gr', 'kg', 'ml', 'lt', 'adet', 'paket', 'koli', 'mnv', 'srf', 'li', 'lu', 'no', 'urun', 'urunler'
]);

function extractMatchTokens(value: string): string[] {
  const normalized = normalizeForMatching(value);
  if (!normalized) return [];
  const tokens: string[] = [];
  for (const raw of normalized.split(/\s+/)) {
    if (raw.length < 2 || /^\d+$/.test(raw) || /^\d+(gr|kg|ml|lt|li|lu|cc)$/.test(raw)) continue;
    if (MATCH_STOP_WORDS.has(raw)) continue;
    tokens.push(raw);
    const stemmed = stemTurkishMatchToken(raw);
    if (stemmed.length >= 3 && stemmed !== raw) {
      tokens.push(stemmed);
    }
  }
  return Array.from(new Set(tokens));
}

export function rankTrendyolGoBrandMatches(
  mikroBrandName: string,
  brands: readonly { id: number; name: string }[]
): ITrendyolGoRankedBrandOption[] {
  const targetNorm = normalizeForMatching(mikroBrandName);
  const targetCompact = targetNorm.replace(/\s+/g, '');
  const targetTokens = extractMatchTokens(mikroBrandName);

  const scored = brands.map((brand) => {
    const nameNorm = normalizeForMatching(brand.name);
    const nameCompact = nameNorm.replace(/\s+/g, '');
    const nameTokens = extractMatchTokens(brand.name);

    let score = 0;
    let matchLabel: string | null = null;

    if (targetNorm && (nameNorm === targetNorm || (targetCompact.length >= 3 && nameCompact === targetCompact))) {
      score = 100;
      matchLabel = 'Tam Eşleşme';
    } else if (targetNorm && (nameNorm.startsWith(`${targetNorm} `) || nameCompact.startsWith(targetCompact))) {
      score = 80 - Math.min(20, Math.abs(nameCompact.length - targetCompact.length));
      matchLabel = 'Önerilen';
    } else if (targetNorm && (targetNorm.startsWith(`${nameNorm} `) || targetCompact.startsWith(nameCompact))) {
      score = 72 - Math.min(18, Math.abs(nameCompact.length - targetCompact.length));
      matchLabel = 'Önerilen';
    } else if (targetTokens.length > 0) {
      const overlap = targetTokens.filter((token) => nameTokens.includes(token) || nameNorm.includes(token)).length;
      if (overlap > 0) {
        score = 35 + overlap * 15 - Math.min(15, nameNorm.length / 4);
      }
    }

    return {
      id: brand.id,
      name: brand.name,
      score,
      isRecommended: false,
      matchLabel
    };
  });

  scored.sort((a, b) => b.score - a.score || a.name.length - b.name.length || a.name.localeCompare(b.name, 'tr-TR'));

  if (scored.length > 0 && scored[0].score >= 70) {
    scored[0] = {
      ...scored[0],
      isRecommended: true,
      matchLabel: scored[0].matchLabel ?? 'En İyi Öneri'
    };
  }

  return scored;
}

export function rankTrendyolGoCategorySuggestions(
  mikroCategoryName: string,
  sampleProducts: readonly string[],
  leafCategories: readonly { categoryId: number; name: string; path: string }[],
  limit = 6
): ITrendyolGoRankedCategorySuggestion[] {
  const catNorm = normalizeForMatching(mikroCategoryName);
  const catTokens = extractMatchTokens(mikroCategoryName);
  const productTokens = Array.from(
    new Set(sampleProducts.flatMap((name) => extractMatchTokens(name)))
  ).filter((token) => !catTokens.includes(token));

  if (!catNorm && catTokens.length === 0 && productTokens.length === 0) {
    return [];
  }

  const scored: ITrendyolGoRankedCategorySuggestion[] = [];

  for (const leaf of leafCategories) {
    const leafNameNorm = normalizeForMatching(leaf.name);
    const leafPathNorm = normalizeForMatching(leaf.path);
    const leafNameTokens = extractMatchTokens(leaf.name);
    const leafPathTokens = extractMatchTokens(leaf.path);

    let score = 0;

    if (catNorm && leafNameNorm === catNorm) {
      score += 130;
    } else if (catNorm && (leafNameNorm.includes(catNorm) || catNorm.includes(leafNameNorm))) {
      score += 65;
    }

    for (const token of catTokens) {
      if (leafNameTokens.includes(token)) {
        score += 46;
      } else if (leafNameNorm.includes(token)) {
        score += 28;
      } else if (leafPathTokens.includes(token)) {
        score += 22;
      } else if (leafPathNorm.includes(token)) {
        score += 12;
      }
    }

    for (const token of productTokens) {
      if (leafNameTokens.includes(token)) {
        score += 26;
      } else if (leafNameNorm.includes(token)) {
        score += 14;
      } else if (leafPathTokens.includes(token)) {
        score += 9;
      }
    }

    if (score > 0) {
      // Slightly prefer concise, direct leaf names over overly long sub-variants on tie
      score -= Math.min(8, Math.floor(leaf.name.length / 10));
      scored.push({
        categoryId: leaf.categoryId,
        name: leaf.name,
        path: leaf.path,
        score,
        isTopRecommendation: false
      });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.name.length - b.name.length || a.path.localeCompare(b.path, 'tr-TR'));

  const top = scored.slice(0, Math.max(1, limit));
  if (top.length > 0 && top[0].score >= 45) {
    top[0] = { ...top[0], isTopRecommendation: true };
  }

  return top;
}

export function extractTrendyolGoProductBrandPrefix(productName: string): string {
  const cleaned = productName.trim();
  if (!cleaned) return 'MARKASIZ';
  const tokens = cleaned
    .split(/[\s\-/.,_*]+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 2 && !/^\d+$/.test(part));
  const meaningful = tokens.filter((part) => !MATCH_STOP_WORDS.has(normalizeForMatching(part)));
  return (meaningful[0] || tokens[0] || cleaned).toLocaleUpperCase('tr-TR');
}
