/**
 * Sipariş İşlemleri DTO'ları
 * FurpaMerkezApi v1.0
 */

import type {
  GreenGrocerProductCaseConfidence,
  GreenGrocerProductCaseConversionMode,
  GreenGrocerProductCaseInputMode,
} from './green-grocer.dtos';

// ============================================================================
// Depo Siparişi Modelleri
// ============================================================================

export interface WarehouseOrderListItemDto {
  documentKey: string | null;
  documentDate: string;
  documentSerie: string;
  documentOrderNo: number;
  documentNumber: string;
  warehouseNo: number;
  warehouseName: string;
  relatedWarehouseNo: number;
  relatedWarehouseName: string;
  inWarehouseNo: number;
  inWarehouseName: string;
  outWarehouseNo: number;
  outWarehouseName: string;
  lineCount: number;
  totalQuantity: number;
  totalAmount: number;
  deliveryDate: string | null;
}

export interface WarehouseOrderHeaderDto {
  documentKey: string | null;
  documentDate: string;
  deliveryDate: string | null;
  documentSerie: string;
  documentOrderNo: number;
  documentNumber: string;
  warehouseNo: number;
  warehouseName: string;
  relatedWarehouseNo: number;
  relatedWarehouseName: string;
  inWarehouseNo: number;
  inWarehouseName: string;
  outWarehouseNo: number;
  outWarehouseName: string;
  lineCount: number;
  totalQuantity: number;
  totalDeliveredQuantity: number;
  totalRemainingQuantity: number;
  totalAmount: number;
  isClosed: boolean;
}

export interface WarehouseOrderLineItemDto {
  lineGuid: string | null;
  lineNo: number;
  stockCode: string;
  stockName: string;
  unitName: string;
  unitPointer: number;
  quantity: number;
  deliveredQuantity: number;
  remainingQuantity: number;
  unitPrice: number;
  lineAmount: number;
  isClosed: boolean;
  description: string;
  packageCode: string;
  projectCode: string;
  greenGrocerCase?: WarehouseOrderLineGreenGrocerCaseDto | null;
  greenGrocerRequest?: WarehouseOrderLineGreenGrocerRequestDto | null;
  modelCode?: string;
  barcode?: string;
}

export interface WarehouseOrderDetailDto {
  header: WarehouseOrderHeaderDto;
  items: WarehouseOrderLineItemDto[];
}

export interface WarehouseOrderBulkPrintHttpRequest {
  documentKeys: string[];
}

export interface BakeryProductionReportDto {
  reportDate: string;
  sourceWarehouseNo: number;
  sourceWarehouseName: string;
  items: BakeryProductionReportItemDto[];
}

export interface BakeryProductionReportItemDto {
  branchNo: number;
  branchName: string;
  documentSerie: string;
  documentOrderNo: number;
  productCode: string;
  productName: string;
  typeCode: string;
  typeName: string;
  quantity: number;
}

export interface CreateIssuedWarehouseOrderHttpRequest {
  clientRequestId?: string;
  forceCreateNew?: boolean;
  inWarehouseNo?: number;
  outWarehouseNo: number;
  orderDate: string;
  deliveryDate: string;
  description: string;
  lines: CreateIssuedWarehouseOrderLineHttpRequest[];
}

export interface CreateIssuedWarehouseOrderLineHttpRequest {
  stockCode: string;
  quantity: number;
  recommendedQuantity: number;
  unitPrice: number;
  unitPointer: number;
  description: string;
  packageCode: string;
  projectCode: string;
  responsibilityCenter: string;
  greenGrocerCase?: GreenGrocerOrderLineSnapshotHttpRequest | null;
}

export interface SuggestedWarehouseOrderCreateLineDto extends CreateIssuedWarehouseOrderLineHttpRequest {
  stockName: string;
  barcode: string;
  modelCode: string;
  unitMultiplier: number;
  packageFactor?: number | null;
}

export interface CreateIssuedWarehouseOrderResponse {
  documentSerie: string;
  documentOrderNo: number;
  orderDate: string;
  deliveryDate: string;
  inWarehouseNo: number;
  outWarehouseNo: number;
  lineCount: number;
  totalQuantity: number;
  writeConnectionName: string;
}

export interface SuggestedWarehouseOrderListItemDto {
  stockCode: string;
  stockName: string;
  modelCode: string;
  barcode: string;
  targetOnHand: number;
  sourceOnHand: number;
  salesQuantity: number;
  openIncomingOrderQuantity: number;
  unitMultiplier: number;
  packageFactor?: number | null;
  minDay: number;
  recommendedDay: number;
  maxDay: number;
  recommendedStockQuantity: number;
  needQuantity: number;
  suggestedOrderQuantity: number;
}

export interface SuggestedWarehouseOrderExclusionSummaryDto {
  code: string;
  label: string;
  count: number;
}

export interface SuggestedWarehouseOrderAnalysisDto {
  candidateCount: number;
  suggestedCount: number;
  items: SuggestedWarehouseOrderListItemDto[];
  exclusions: SuggestedWarehouseOrderExclusionSummaryDto[];
}

export interface SuggestedWarehouseSourceProductDto {
  sourceWarehouseNo: number;
  sourceWarehouseName: string;
  stockCode: string;
  stockName: string;
  modelCode: string;
  modelName: string;
  unitName: string;
  secondaryUnitName?: string | null;
  unitMultiplier?: number | null;
  packageFactor?: number | null;
  barcode: string;
  caseBarcode?: string | null;
  quantity: number;
  recommendedQuantity: number;
  unitPrice: number;
  unitPointer: number;
}

export interface SuggestedWarehouseOrderListHttpRequest {
  targetWarehouseNo?: number;
  sourceWarehouseNo: number;
  lookbackDays?: number;
  fallbackRecommendedDay?: number;
}

export interface ConvertSuggestedWarehouseOrderHttpRequest {
  clientRequestId?: string;
  forceCreateNew?: boolean;
  targetWarehouseNo?: number;
  sourceWarehouseNo: number;
  orderDate: string;
  deliveryDate: string;
  description: string;
  lines: ConvertSuggestedWarehouseOrderLineHttpRequest[];
}

export interface ConvertSuggestedWarehouseOrderLineHttpRequest {
  stockCode: string;
  quantity: number;
  recommendedQuantity: number;
  unitPrice: number;
  unitPointer: number;
  description: string;
  packageCode: string;
  projectCode: string;
  responsibilityCenter: string;
}

export interface GreenGrocerOrderLineSnapshotHttpRequest {
  inputQuantity: number;
  inputMode: GreenGrocerProductCaseInputMode;
  conversionMode: GreenGrocerProductCaseConversionMode;
  microUnit: string;
  estimatedQuantity: number;
  averageKgPerCase?: number | null;
  unitsPerCase?: number | null;
  averageSource?: string | null;
  averageRecordCount?: number | null;
  averageCaseCount?: number | null;
  coefficientOfVariation?: number | null;
  confidence: GreenGrocerProductCaseConfidence;
  requiresManualApproval?: boolean;
  allowOrderLinking?: boolean;
  overDeliveryTolerancePercent?: number | null;
  severeOverDeliveryMultiplier?: number | null;
  calculationTier?: string | null;
  averageWindowDaysUsed?: number | null;
  labelAgeDays?: number | null;
  priorAverageKgPerCase?: number | null;
  driftPercent?: number | null;
  manualApprovalConfirmed?: boolean;
  approvedKgPerCase?: number | null;
}

export interface WarehouseOrderLineGreenGrocerCaseDto extends GreenGrocerOrderLineSnapshotHttpRequest {
  actualShippedQuantity?: number | null;
  actualShippedCaseCount?: number | null;
  status?: string | null;
  isCaseCountEstimated?: boolean;
}

export interface WarehouseOrderLineGreenGrocerRequestDto {
  mode: string;
  requestedCaseCount: number;
  displayUnit: string;
  isReferenceOnly: boolean;
}

// ============================================================================
// Firma Siparişi Modelleri
// ============================================================================

export interface CompanyOrderListItemDto {
  documentKey: string | null;
  documentDate: string;
  deliveryDate: string | null;
  documentSerie: string;
  documentOrderNo: number;
  documentNumber: string;
  warehouseNo: number;
  customerCode: string;
  customerName: string;
  customerTitle: string;
  customerDisplayName: string;
  customerAddress: string;
  description1: string;
  description2: string;
  deliverer: string;
  receiver: string;
  canBeCalled: boolean;
  customerRepresentativeCode: string;
  lineCount: number;
  totalQuantity: number;
  totalDeliveredQuantity: number;
  totalRemainingQuantity: number;
  isClosed: boolean;
  totalAmount: number;
}

export interface CompanyOrderHeaderDto {
  documentKey: string | null;
  documentDate: string;
  deliveryDate: string | null;
  documentSerie: string;
  documentOrderNo: number;
  documentNumber: string;
  warehouseNo: number;
  warehouseName: string;
  customerCode: string;
  customerName: string;
  customerTitle: string;
  customerDisplayName: string;
  customerAddress: string;
  customerRepresentativeCode: string;
  description1: string;
  description2: string;
  deliverer: string;
  receiver: string;
  canBeCalled: boolean;
  lineCount: number;
  totalQuantity: number;
  totalDeliveredQuantity: number;
  totalRemainingQuantity: number;
  totalAmount: number;
  isClosed: boolean;
}

export interface CompanyOrderLineItemDto {
  lineNo: number;
  stockCode: string;
  stockName: string;
  barcode: string;
  unitName: string;
  unitPointer: number;
  quantity: number;
  deliveredQuantity: number;
  remainingQuantity: number;
  unitPrice: number;
  lineAmount: number;
  isClosed: boolean;
  description: string;
  packageCode: string;
  projectCode: string;
  orderGuid: string;
}

export interface CompanyOrderDetailDto {
  header: CompanyOrderHeaderDto;
  items: CompanyOrderLineItemDto[];
}

export interface IssuedCompanyOrderListHttpRequest {
  warehouseNo?: number;
  startDate: string;
  endDate: string;
  customerCode?: string;
  onlyOpen?: boolean;
}

export interface CreateIssuedCompanyOrderHttpRequest {
  clientRequestId?: string;
  forceCreateNew?: boolean;
  warehouseNo?: number;
  customerCode: string;
  orderDate: string;
  deliveryDate: string;
  description1: string;
  description2: string;
  deliverer: string;
  receiver: string;
  lines: CreateIssuedCompanyOrderLineHttpRequest[];
}

export interface CreateIssuedCompanyOrderLineHttpRequest {
  stockCode: string;
  quantity: number;
  recommendedQuantity: number;
  unitPrice: number;
  unitPointer: number;
  description1: string;
  description2: string;
  packageCode: string;
  projectCode: string;
  customerResponsibilityCenter: string;
  productResponsibilityCenter: string;
}

export interface CreateIssuedCompanyOrderResponse {
  documentSerie: string;
  documentOrderNo: number;
  orderDate: string;
  deliveryDate: string;
  warehouseNo: number;
  customerCode: string;
  lineCount: number;
  totalQuantity: number;
  totalAmount: number;
  writeConnectionName: string;
}

export interface CompanyOrderCustomerProductListHttpRequest {
  customerCode: string;
  warehouseNo?: number | null;
  search?: string | null;
  take?: number | null;
}

export interface CompanyOrderCustomerProductDto {
  warehouseNo: number;
  customerCode: string;
  customerName: string;
  stockCode: string;
  stockName: string;
  modelCode: string;
  modelName: string;
  unitName: string;
  secondaryUnitName?: string | null;
  unitMultiplier?: number | null;
  secondaryUnitMultiplier?: number | null;
  packageFactor?: number | null;
  barcode: string;
  caseBarcode?: string | null;
  quantity: number;
  recommendedQuantity: number;
  unitPrice: number;
  minimumPurchaseQuantity: number;
  deliveryDay: number | null;
  unitPointer: number;
}

export interface SuggestedCompanyOrderListItemDto {
  supplierCode: string;
  supplierName: string;
  stockCode: string;
  stockName: string;
  modelCode: string;
  barcode: string;
  targetOnHand: number;
  salesQuantity: number;
  openCompanyOrderQuantity: number;
  unitMultiplier: number;
  packageFactor?: number | null;
  minDay: number;
  recommendedDay: number;
  maxDay: number;
  recommendedStockQuantity: number;
  needQuantity: number;
  suggestedOrderQuantity: number;
  purchasePrice: number;
  minimumPurchaseQuantity: number;
  deliveryDay: number | null;
}

export interface SuggestedCompanyOrderListHttpRequest {
  warehouseNo?: number;
  supplierCode: string;
  lookbackDays?: number;
  fallbackRecommendedDay?: number;
}

export interface ConvertSuggestedCompanyOrderHttpRequest {
  clientRequestId?: string;
  forceCreateNew?: boolean;
  warehouseNo?: number;
  supplierCode: string;
  orderDate: string;
  deliveryDate: string;
  description1: string;
  description2: string;
  deliverer: string;
  receiver: string;
  lines: ConvertSuggestedCompanyOrderLineHttpRequest[];
}

export interface ConvertSuggestedCompanyOrderLineHttpRequest {
  stockCode: string;
  quantity: number;
  recommendedQuantity: number;
  unitPrice: number;
  unitPointer: number;
  description1: string;
  description2: string;
  packageCode: string;
  projectCode: string;
  customerResponsibilityCenter: string;
  productResponsibilityCenter: string;
}


// --- Onay Bekleyen Verilen Firma Siparisleri DTOs ---
export interface PendingApprovalCompanyOrdersHttpRequest {
  userDefPerCode?: string | null;
  customerCode?: string | null;
  warehouseNo?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  take?: number;
}

export interface PendingApprovalCompanyOrderItemDto {
  documentSerie: string;
  documentOrderNo: number;
  orderDate: string;
  branchNo: number;
  branchName: string;
  customerCode: string;
  customerName: string;
  customerTitle: string;
  totalAmount: number;
  lineCount: number;
  canBeCalled: boolean;
  purchasingPersonCode?: string | null;
  purchasingPersonName?: string | null;
}

export interface ApproveCompanyOrderCommand {
  documentSerie: string;
  documentOrderNo: number;
  warehouseNo: number;
}

export interface BatchApproveCompanyOrdersHttpRequest {
  orders: ApproveCompanyOrderCommand[];
}

export interface BatchApproveCompanyOrdersResultDto {
  totalRequested: number;
  approvedCount: number;
  approvedDocumentKeys: string[];
  failedDocumentKeys: string[];
}
