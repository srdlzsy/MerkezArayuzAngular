/**
 * Sevk, İade ve Mal Kabul İşlemleri DTO'ları
 * FurpaMerkezApi v1.0
 */

// ============================================================================
// Depolar Arası Sevk / Depo İadesi Ortak Modelleri
// ============================================================================

export interface WarehouseShippingListItemDto {
  documentDate: string | null;
  movementDate: string | null;
  documentNo: string;
  documentSerie: string;
  documentOrderNo: number;
  sourceWarehouseNo: number;
  sourceWarehouse: string;
  targetWarehouseNo: number;
  targetWarehouse: string;
  shippingWarehouseNo: number;
  shippingState: number;
  isReturn: boolean;
  plaque: string;
  driverNameSurname: string;
  driverTckn: string;
  descriptionEttn: string;
  warehouseOrderNo: string;
  lineCount: number;
  totalQuantity: number;
}

export interface WarehouseShippingHeaderDto {
  documentDate: string | null;
  movementDate: string | null;
  documentNo: string;
  documentSerie: string;
  documentOrderNo: number;
  sourceWarehouseNo: number;
  sourceWarehouse: string;
  targetWarehouseNo: number;
  targetWarehouse: string;
  shippingWarehouseNo: number;
  shippingState: number;
  isReturn: boolean;
  plaque: string;
  driverNameSurname: string;
  driverTckn: string;
  descriptionEttn: string;
  warehouseOrderNo: string;
  warehouseOrderNos: string[];
  lineCount: number;
  totalQuantity: number;
  totalAmount: number;
  description?: string | null;
}

export interface WarehouseShippingLineItemDto {
  movementGuid: string;
  lineNo: number;
  stockCode: string;
  stockName: string;
  unitName: string;
  unitPointer: number;
  quantity: number;
  unitPrice: number;
  lineAmount: number;
  description: string;
  partyCode: string;
  lotNo: number;
  projectCode: string;
  warehouseOrderNo: string;
}

export interface WarehouseShippingDetailDto {
  header: WarehouseShippingHeaderDto;
  items: WarehouseShippingLineItemDto[];
}

export interface CreateInterWarehouseShipmentHttpRequest {
  clientRequestId?: string;
  forceCreateNew?: boolean;
  sourceWarehouseNo?: number;
  targetWarehouseNo: number;
  transitWarehouseNo?: number;
  movementDate: string;
  documentDate: string;
  documentNo: string;
  description: string;
  lines: CreateInterWarehouseShipmentLineHttpRequest[];
}

export interface CreateInterWarehouseShipmentLineHttpRequest {
  stockCode: string;
  quantity: number;
  warehouseOrderLineGuid?: string;
  unitPrice: number;
  unitPointer: number;
  description: string;
  partyCode: string;
  lotNo: number;
  projectCode: string;
  customerResponsibilityCenter?: string;
  productResponsibilityCenter?: string;
  greenGrocerReferenceOrderLineGuid?: string | null;
  greenGrocerOverDeliveryConfirmed?: boolean;
  greenGrocerActualCaseCount?: number | null;
}

export interface CreateInterWarehouseShipmentResponse {
  documentSerie: string;
  documentOrderNo: number;
  movementDate: string;
  documentDate: string;
  documentNo: string;
  sourceWarehouseNo: number;
  targetWarehouseNo: number;
  transitWarehouseNo: number;
  lineCount: number;
  linkedWarehouseOrderLineCount: number;
  totalQuantity: number;
  totalAmount: number;
  writeConnectionName: string;
}

export interface UpdateWarehouseMovementHttpRequest {
  movementDate: string;
  documentDate: string;
  targetWarehouseNo: number;
  transitWarehouseNo?: number;
  description?: string | null;
  lines: UpdateWarehouseMovementLineHttpRequest[];
}

export type UpdateWarehouseMovementLineAction = 'update' | 'add' | 'delete';

export interface UpdateWarehouseMovementLineHttpRequest {
  action?: UpdateWarehouseMovementLineAction | null;
  movementGuid?: string | null;
  rowNo?: number | null;
  stockCode?: string | null;
  quantity?: number | null;
  amount?: number | null;
  unitPrice?: number | null;
  unitPointer?: number | null;
  description?: string | null;
}

export interface UpdateWarehouseMovementResponse {
  documentSerie: string;
  documentOrderNo: number;
  movementDate: string;
  documentDate: string;
  documentNo: string;
  sourceWarehouseNo: number;
  targetWarehouseNo: number;
  transitWarehouseNo: number;
  isReturn: boolean;
  updatedLineCount: number;
  addedLineCount?: number;
  deletedLineCount?: number;
  lineCount: number;
  totalQuantity: number;
  totalAmount: number;
  writeConnectionName: string;
}

export interface DeleteWarehouseShippingResponse {
  documentSerie: string;
  documentOrderNo: number;
  sourceWarehouseNo: number;
  targetWarehouseNo: number;
  deletedLineCount: number;
  deletedAt: string;
  updateUser: number;
  writeConnectionName: string;
}

// ============================================================================
// Firma Sevk / Firma İadesi Ortak Modelleri
// ============================================================================

export interface CompanyMovementListItemDto {
  documentDate: string | null;
  movementCreateDate: string;
  movementDate: string | null;
  documentNo: string;
  documentSerie: string;
  documentOrderNo: number;
  customerCode: string;
  customerName: string;
  customerTitle: string;
  customerDisplayName: string;
  warehouseNo: number;
  warehouseName: string;
  inputWarehouseNo: number;
  inputWarehouseName: string;
  outputWarehouseNo: number;
  outputWarehouseName: string;
  documentType: number;
  movementType: number;
  returnType: number;
  deliverer: string;
  receiver: string;
  description: string;
  lineCount: number;
  totalQuantity: number;
  totalAmount: number;
}

export interface CompanyMovementHeaderDto {
  documentDate: string | null;
  movementCreateDate: string;
  movementDate: string | null;
  documentNo: string;
  documentSerie: string;
  documentOrderNo: number;
  customerCode: string;
  customerName: string;
  customerTitle: string;
  customerDisplayName: string;
  customerAddress: string;
  warehouseNo: number;
  warehouseName: string;
  inputWarehouseNo: number;
  inputWarehouseName: string;
  outputWarehouseNo: number;
  outputWarehouseName: string;
  documentType: number;
  movementType: number;
  returnType: number;
  deliverer: string;
  receiver: string;
  description: string;
  lineCount: number;
  totalQuantity: number;
  totalAmount: number;
  totalDispatchQuantity?: number;
  totalNetAcceptedQuantity?: number;
  totalReturnedQuantity?: number;
  autoCreatedReturnLineCount?: number;
  autoCreatedReturnDocumentSerie?: string | null;
  autoCreatedReturnDocumentOrderNo?: number | null;
  returnEDespatchStatus?: string | null;
}

export interface CompanyMovementLineItemDto {
  lineNo: number;
  stockCode: string;
  stockName: string;
  unitName: string;
  unitPointer: number;
  quantity: number;
  secondaryQuantity: number;
  unitPrice: number;
  lineAmount: number;
  discountAmount: number;
  expenseAmount: number;
  taxAmount: number;
  netWeight: number;
  grossWeight: number;
  description: string;
  partyCode: string;
  lotNo: number;
  projectCode: string;
  orderGuid: string | null;
  dispatchQuantity?: number;
  physicalAcceptedQuantity?: number;
  returnQuantity?: number;
  returnStatus?: string | null;
  returnMovementGuid?: string | null;
  returnDocumentSerie?: string | null;
  returnDocumentOrderNo?: number | null;
  returnEDespatchStatus?: string | null;
}

export interface CompanyMovementDetailDto {
  header: CompanyMovementHeaderDto;
  items: CompanyMovementLineItemDto[];
}

export interface CreateCompanyMovementHttpRequest {
  clientRequestId?: string;
  forceCreateNew?: boolean;
  warehouseNo?: number;
  customerCode: string;
  movementDate: string;
  documentDate: string;
  documentNo: string;
  description: string;
  deliverer?: string;
  receiver?: string;
  lines: CreateCompanyMovementLineHttpRequest[];
}

export interface CreateCompanyMovementLineHttpRequest {
  stockCode: string;
  quantity: number;
  orderLineGuid?: string | null;
  unitPrice: number;
  unitPointer: number;
  description: string;
  partyCode: string;
  lotNo: number;
  projectCode: string;
  customerResponsibilityCenter: string;
  productResponsibilityCenter: string;
}

export interface CreateCompanyMovementResponse {
  documentSerie: string;
  documentOrderNo: number;
  movementDate: string;
  documentDate: string;
  documentNo: string;
  warehouseNo: number;
  customerCode: string;
  lineCount: number;
  totalQuantity: number;
  totalAmount: number;
  writeConnectionName: string;
}

// ============================================================================
// Depo İadesi Spesifik
// ============================================================================

export interface CreateWarehouseReturnHttpRequest {
  clientRequestId?: string;
  forceCreateNew?: boolean;
  sourceWarehouseNo?: number;
  targetWarehouseNo: number;
  transitWarehouseNo?: number;
  movementDate: string;
  documentDate: string;
  documentNo: string;
  description: string;
  lines: CreateWarehouseReturnLineHttpRequest[];
}

export interface CreateWarehouseReturnLineHttpRequest {
  stockCode: string;
  quantity: number;
  unitPrice: number;
  unitPointer: number;
  description: string;
  partyCode: string;
  lotNo: number;
  projectCode: string;
  customerResponsibilityCenter?: string;
  productResponsibilityCenter?: string;
}

export interface CreateWarehouseReturnResponse {
  documentSerie: string;
  documentOrderNo: number;
  movementDate: string;
  documentDate: string;
  documentNo: string;
  sourceWarehouseNo: number;
  targetWarehouseNo: number;
  transitWarehouseNo: number;
  lineCount: number;
  totalQuantity: number;
  totalAmount: number;
  writeConnectionName: string;
}

export interface WarehouseReturnableProductDto {
  stockCode: string;
  stockName: string;
  barcode: string;
  caseBarcode: string | null;
  modelCode: string;
  modelName: string;
  unitName: string;
  secondaryUnitName: string | null;
  unitMultiplier: number | null;
  productSourceWarehouseNo: number;
  productSourceWarehouseName: string;
  returnWarehouseNo: number;
  returnWarehouseName: string;
  currentStockQuantity: number;
  returnableQuantity: number;
  procurementType: string;
  hasPurchaseRequirement: boolean;
  isReturnable: boolean;
  decision: string;
  warnings: string[];
}

export interface WarehouseReturnableProductsResponseDto {
  sourceWarehouseNo: number;
  sourceWarehouseName: string;
  totalCount: number;
  items: WarehouseReturnableProductDto[];
}

// ============================================================================
// Mal Kabul Modelleri
// ============================================================================

export interface AcceptWarehouseReceivingHttpRequest {
  warehouseNo?: number;
  allowDiscrepancy: boolean;
  createDifferenceReturn?: boolean;
  lines: AcceptWarehouseReceivingLineHttpRequest[];
}

export interface AcceptWarehouseReceivingLineHttpRequest {
  movementGuid: string;
  receivedQuantity: number;
}

export interface AcceptWarehouseReceivingResponse {
  documentSerie: string;
  documentOrderNo: number;
  warehouseNo: number;
  sourceWarehouseNo: number;
  transitWarehouseNo: number;
  shippingState: number;
  isReturn: boolean;
  lineCount: number;
  totalShippedQuantity: number;
  totalReceivedQuantity: number;
  totalMissingQuantity: number;
  totalExcessQuantity: number;
  hasDiscrepancy: boolean;
  differenceResolutionStatus: string;
  differenceReturn?: {
    status: 'completed' | 'pending';
    documentSerie?: string;
    documentOrderNo?: number;
    message?: string;
  } | null;
  writeConnectionName: string;
  lines: AcceptWarehouseReceivingLineResultDto[];
}

export interface AcceptWarehouseReceivingLineResultDto {
  movementGuid: string;
  lineNo: number;
  stockCode: string;
  shippedQuantity: number;
  receivedQuantity: number;
  differenceQuantity: number;
  differenceType: string;
}

export type GoodsAcceptanceDifferenceScope = 'accepted' | 'created';

export interface GoodsAcceptanceDifferenceListQuery {
  warehouseNo?: number;
  startDate: string;
  endDate: string;
  scope?: GoodsAcceptanceDifferenceScope;
}

export interface GoodsAcceptanceDifferenceDto {
  documentDate: string | null;
  movementDate: string | null;
  documentNo: string;
  documentSerie: string;
  documentOrderNo: number;
  lineNo: number;
  movementGuid: string;
  isReturn: boolean;
  sourceWarehouseNo: number;
  sourceWarehouse: string;
  targetWarehouseNo: number;
  targetWarehouse: string;
  productCode: string;
  productName: string;
  unitName: string;
  unitPointer: number;
  quantity: number;
  receivedQuantity: number;
  differenceQuantity: number;
  differenceType: string;
  differenceResolutionStatus?: 'open' | 'return-created' | 'return-pending';
  returnDocumentSerie?: string | null;
  returnDocumentOrderNo?: number | null;
  description: string;
}

// ============================================================================
// Firma Mal Kabul Modelleri
// ============================================================================

export interface CreateCompanyReceivingHttpRequest {
  warehouseNo?: number;
  clientRequestId?: string;
  forceCreateNew?: boolean;
  customerCode: string;
  movementDate: string;
  documentDate: string;
  documentSerie: string;
  documentOrderNo: number;
  officialDocumentKind?: 'auto' | 'e-despatch' | 'e-invoice' | string | null;
  officialDocumentNo?: string | null;
  officialDocumentDate?: string | null;
  officialDocumentEttn?: string | null;
  sourceDocumentKind?: 'auto' | 'e-despatch' | 'e-invoice' | string | null;
  sourceDocumentNumber?: string | null;
  sourceDocumentDate?: string | null;
  despatchNumber?: string | null;
  issueDate?: string | null;
  invoiceNumber?: string | null;
  invoiceDate?: string | null;
  ettn?: string | null;
  deliverer: string;
  receiver: string;
  description: string;
  allowOrderOverReceiving: boolean;
  autoCreateReturnForPartialAcceptance?: boolean;
  lines: CreateCompanyReceivingLineHttpRequest[];
}

export interface CreateCompanyReceivingLineHttpRequest {
  stockCode: string;
  quantity?: number;
  dispatchQuantity?: number;
  acceptedQuantity?: number;
  unitPrice: number;
  unitPointer: number;
  lastConsumingDate?: string;
  orderGuid: string | null;
  description: string;
  partyCode: string;
  lotNo: number;
  projectCode: string;
  customerResponsibilityCenter: string;
  productResponsibilityCenter: string;
}

export interface CreateCompanyReceivingResponse {
  documentSerie: string;
  documentOrderNo: number;
  movementDate: string;
  documentDate: string;
  documentNo: string;
  warehouseNo: number;
  customerCode: string;
  lineCount: number;
  totalReceivedQuantity: number;
  totalOrderLinkedQuantity: number;
  totalOrderlessQuantity: number;
  totalOrderOverReceivedQuantity: number;
  totalAmount: number;
  writeConnectionName: string;
  totalDispatchQuantity?: number;
  totalNetAcceptedQuantity?: number;
  totalReturnedQuantity?: number;
  autoCreatedReturnLineCount?: number;
  autoCreatedReturnDocumentSerie?: string | null;
  autoCreatedReturnDocumentOrderNo?: number | null;
  returnEDespatchStatus?: string | null;
  lines: CreateCompanyReceivingLineResultDto[];
}

export interface CreateCompanyReceivingLineResultDto {
  movementGuid: string;
  sourceLineNo: number;
  movementLineNo: number;
  stockCode: string;
  orderGuid: string | null;
  isOrderLinked: boolean;
  receivingMode: string;
  requestedQuantity: number;
  acceptedQuantity: number;
  orderLinkedQuantity: number;
  orderlessQuantity: number;
  orderRemainingBefore: number;
  orderRemainingAfter: number;
  dispatchQuantity?: number;
  physicalAcceptedQuantity?: number;
  returnQuantity?: number;
  returnStatus?: string | null;
  returnMovementGuid?: string | null;
  returnDocumentSerie?: string | null;
  returnDocumentOrderNo?: number | null;
  returnEDespatchStatus?: string | null;
}

export interface EDespatchCustomerSuggestionDto {
  customerCode: string;
  customerName: string;
  taxNoOrTckn: string | null;
  matchReason: string | null;
  isPrimarySuggestion: boolean;
}

export interface EDespatchPartyDto {
  title: string;
  taxNoOrTckn: string;
  alias: string | null;
  city: string | null;
}

export interface EDespatchPreviewLineDto {
  lineNo: number;
  productName: string;
  description: string | null;
  quantity: number;
  unitCode: string | null;
  buyerItemCode: string | null;
  sellerItemCode: string | null;
  manufacturerItemCode: string | null;
  barcode: string | null;
  internalStockCode: string | null;
  internalStockName: string | null;
  matchReason: string | null;
  isMatched: boolean;
  isGoodsAcceptanceBlocked: boolean;
  canUseForGoodsAcceptance: boolean;
  unitPrice?: number | null;
  netUnitPrice?: number | null;
  priceSource?: string | null;
  lineAmount?: number | null;
  quantitySource?: 'despatch' | 'invoice' | string | null;
}

export interface WarehouseReceivingEDespatchPreviewDto {
  isFound: boolean;
  warehouseNo: number;
  receivingContext: string;
  ettn: string;
  despatchNumber: string | null;
  issueDate: string | null;
  actualDespatchDate: string | null;
  actualDespatchTime: string | null;
  plaque: string | null;
  driverNameSurname: string | null;
  driverTckn: string | null;
  profileId: string | null;
  despatchAdviceTypeCode: string | null;
  notes: string[];
  sender: EDespatchPartyDto | null;
  receiver: EDespatchPartyDto | null;
  primaryCustomerSuggestion: null;
  totalLineCount: number;
  matchedLineCount: number;
  unmatchedLineCount: number;
  suggestedCustomers: [];
  lines: EDespatchPreviewLineDto[];
}

export interface CompanyReceivingEDespatchPreviewDto {
  isFound: boolean;
  warehouseNo: number;
  receivingContext: string;
  ettn: string;
  sourceDocumentKind?: 'auto' | 'e-despatch' | 'e-invoice' | string | null;
  sourceDocumentLabel?: string | null;
  sourceDocumentNumber?: string | null;
  sourceDocumentDate?: string | null;
  documentSerie?: string | null;
  documentOrderNo?: number | null;
  despatchNumber: string | null;
  issueDate: string | null;
  actualDespatchDate: string | null;
  actualDespatchTime: string | null;
  plaque: string | null;
  driverNameSurname: string | null;
  driverTckn: string | null;
  profileId: string | null;
  despatchAdviceTypeCode: string | null;
  invoiceNumber?: string | null;
  invoiceDate?: string | null;
  invoiceTotal?: number | null;
  taxExclusiveAmount?: number | null;
  taxTotal?: number | null;
  currencyCode?: string | null;
  despatchReferences?: string[];
  warnings?: string[];
  notes: string[];
  sender: EDespatchPartyDto | null;
  receiver: EDespatchPartyDto | null;
  primaryCustomerSuggestion: EDespatchCustomerSuggestionDto | null;
  totalLineCount: number;
  matchedLineCount: number;
  unmatchedLineCount: number;
  suggestedCustomers: EDespatchCustomerSuggestionDto[];
  lines: EDespatchPreviewLineDto[];
}

// ============================================================================
// E-İrsaliye Ortak Modelleri
// ============================================================================

export interface SendEDespatchHttpRequest {
  driverId?: string | null;
  plaque?: string | null;
  driverNameSurname?: string | null;
  driverTckn?: string | null;
  deliverer?: string | null;
  receiver?: string | null;
}

export enum EDespatchDocumentType {
  OutgoingCompanyShipment = 1,
  CompanyReturn = 2,
  InterWarehouseShipment = 3,
  WarehouseReturn = 4,
}

export interface SendEDespatchResponse {
  documentType: EDespatchDocumentType;
  documentSerie: string;
  documentOrderNo: number;
  eDespatchDocumentNo: string;
  eDespatchUuid: string;
  serviceDocumentId: string;
  serviceDocumentNumber: string;
  sentAt: string;
  endpointUrl: string;
  localMikroMetadataUpdated?: boolean;
  localMikroMetadataUpdateQueued?: boolean;
  warning?: string | null;
}
