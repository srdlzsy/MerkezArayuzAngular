/**
 * Kasa İşlemleri DTO'ları
 * FurpaMerkezApi v1.0
 */

// ============================================================================
// Kasa Sayımı Liste ve Rapor Modelleri
// ============================================================================

export interface CashSummaryListItemDto {
  warehouseNo: number;
  warehouseName: string;
  documentSerie: string;
  documentOrderNo: number;
  cashNo: number;
  zReportNo: number;
  reportNo?: string | null;
  cashierNo: number;
  managerNo: number;
  summaryDate: string;
  total: number;
}

export interface CashSummaryReportItemDto {
  warehouseNo: number;
  warehouseName: string;
  cashAmount: number;
  cashAmountQuantity: number;
  akbank: number;
  akbankQuantity: number;
  halkbank: number;
  halkbankQuantity: number;
  isBankasi: number;
  isBankasiQuantity: number;
  teb: number;
  tebQuantity: number;
  yapiKredi: number;
  yapiKrediQuantity: number;
  ziraatBankasi: number;
  ziraatBankasiQuantity: number;
  metropol: number;
  metropolQuantity: number;
  multinet: number;
  multinetQuantity: number;
  setcard: number;
  setcardQuantity: number;
  sodexoKupon: number;
  sodexoKuponQuantity: number;
  sodexoPos: number;
  sodexoPosQuantity: number;
  ticketKupon: number;
  ticketKuponQuantity: number;
  ticketPos: number;
  ticketPosQuantity: number;
  expenseCompass: number;
  expenseCompassQuantity: number;
  storeExpense: number;
  storeExpenseQuantity: number;
}

export interface CashSummaryDetailItemDto {
  typeName: string;
  paymentName?: string | null;
  paymentTypeId: number;
  paymentTypeNo?: number | null;
  accountCode: string;
  slipNumber: number;
  amount: number;
  terminalId: string;
  source?: string | null;
  category?: string | null;
  description: string;
  paymentTypeKey?: string | null;
}

export interface CashSummaryZReportTotalDto {
  zTotalValue: number | null;
}

// ============================================================================
// Kasa Ciro Modelleri
// ============================================================================

export type CashTurnoverSource = 'new' | 'old';

export type CashTurnoverRouteSource = CashTurnoverSource | 'total';

export interface CashTurnoverListItemDto {
  businessDate: string;
  warehouseNo: number;
  warehouseName: string;
  shiftNo: number;
  cashierCode: string;
  cashierName: string;
  productLineCount: number;
  totalSalesQuantity: number;
  totalSalesAmount: number;
  paymentLineCount: number;
  totalCollectionAmount: number;
  totalCustomerCommission: number;
  netCollectionAmount: number;
  source: CashTurnoverSource;
  grossSalesTotal?: number;
  comparisonTotal?: number;
  futuresSalesTotal?: number;
  paymentDataMissing?: boolean;
}

export interface CashTurnoverPaymentItemDto {
  paymentTypeNo: number;
  paymentTypeName: string;
  cashBankCode: string;
  cashBankName: string;
  paymentLineCount: number;
  amount: number;
  customerCommission: number;
  netAmount: number;
  source: CashTurnoverSource;
}

export interface CashTurnoverDetailDto {
  header: CashTurnoverListItemDto;
  payments: CashTurnoverPaymentItemDto[];
}

export interface CashTurnoverTrendDto {
  period: string;
  amount: number;
  receiptCount: number;
}

export interface CashTurnoverReceiptGapDto {
  receivedAt: string;
  registerNo: string;
  receiptNo: string;
  salesAmount: number;
  collectionAmount: number;
  difference: number;
}

export interface CashTurnoverOverviewBranchDto {
  storeCardTotal?: number;
  otherPaymentTotal?: number;
  unknownPaymentTotal?: number;
  netSalesTotal?: number;
  receiptGaps?: CashTurnoverReceiptGapDto[];
  paymentMethods?: YeniKasaPaymentMethodItemDto[];
  trend?: CashTurnoverTrendDto[];
  region: string;
  branchNo: number;
  branchName: string;
  customerCount: number;
  discountCardCustomerCount: number;
  furparaCardCustomerCount: number;
  lastBillTime: string;
  cashTotal: number;
  creditTotal: number;
  giftCardTotal: number;
  expenseNoteTotal: number;
  expenseNoteCount: number;
  overallTotal: number;
  futuresSalesTotal: number;
  futuresSalesCount: number;
  averageBasketAmount: number;
  collectionTotal?: number;
  grossSalesTotal?: number;
  comparisonTotal?: number;
  paymentDataMissing?: boolean;
}

export interface CashTurnoverOverviewDto {
  dailyStoreCardPayment?: number;
  dailyOtherPayment?: number;
  dailyUnknownPayment?: number;
  dailyNetSalesTotal?: number;
  paymentMethods?: YeniKasaPaymentMethodItemDto[];
  missingBranches?: KasaCiroBranchDto[];
  hourlyTotals?: CashTurnoverTrendDto[];
  dailyTotals?: CashTurnoverTrendDto[];
  dailyTotal: number;
  dailyCashPayment: number;
  dailyCreditCardPayment: number;
  dailyGiftCardPayment: number;
  dailyExpenseNoteTotal: number;
  dailyCustomerCount: number;
  dailyFurparaCardCustomerCount: number;
  dailyDiscountCardCustomerCount: number;
  dailyExpenseNoteCount: number;
  averageBasketAmount: number;
  dailyFuturesSalesCount: number;
  dailyFuturesSalesTotal: number;
  dailyCollectionTotal?: number;
  dailyGrossSalesTotal?: number;
  dailyComparisonTotal?: number;
  dailyPaymentDataMissingBranchCount?: number;
  subeCirolari: CashTurnoverOverviewBranchDto[];
}

// ============================================================================
// Yeni Kasa Analizleri Modelleri
// ============================================================================

export interface YeniKasaSubeDto {
  branchNo: number;
  branchName: string;
}

export interface YeniKasaAnalizHttpRequest {
  promotionId?: number | null;
  warehouseNo?: number | null;
  startDate: string;
  endDate: string;
  cashRegisterNo?: string | null;
  cashierCode?: string | null;
  take?: number | null;
  receiptNumber?: string | null;
  onlyProblematic?: boolean | null;
}

export interface YeniKasaCiroOzetItemDto {
  refundCount: number;
  refundTotal: number;
  businessDate: string;
  warehouseNo: number;
  warehouseName: string;
  cashRegisterNo: string;
  cashierCode: string;
  cashierName: string;
  saleRowCount: number;
  receiptCount: number;
  productLineCount: number;
  productQuantity: number;
  saleTotal: number;
  paymentLineCount: number;
  paymentTotal: number;
  difference: number;
  firstSaleAt: string | null;
  lastSaleAt: string | null;
}

export interface YeniKasaKasaOzetItemDto {
  refundCount: number;
  refundTotal: number;
  businessDate: string;
  warehouseNo: number;
  warehouseName: string;
  cashRegisterNo: string;
  saleRowCount: number;
  receiptCount: number;
  saleTotal: number;
  paymentTotal: number;
  cashTotal: number;
  creditCardTotal: number;
  giftCardTotal: number;
  storeCardTotal: number;
  onlineTotal: number;
  otherPaymentTotal: number;
  unknownPaymentTotal: number;
  nonCollectionPaymentTotal?: number;
  difference: number;
  cashierCount: number;
  lastSaleAt: string | null;
}

export interface YeniKasaFisMutabakatItemDto {
  promotionId?: number | null;
  promotionDiscount?: number;
  businessDate: string;
  warehouseNo: number;
  warehouseName: string;
  cashRegisterNo: string;
  cashierCode: string;
  cashierName: string;
  uuid: string;
  receiptNumber: string;
  saleRowCount: number;
  productLineCount: number;
  paymentLineCount: number;
  saleTotal: number;
  productLineTotal: number;
  paymentTotal: number;
  salePaymentDifference: number;
  saleLineDifference: number;
  status: string;
  paymentSummary: string;
  paymentMethodCount: number;
  issues: string[];
  receivedAt: string | null;
}

export interface YeniKasaAnomalyItemDto {
  type: string;
  severity: string;
  businessDate: string | null;
  warehouseNo: number;
  warehouseName: string;
  cashRegisterNo: string;
  cashierCode: string;
  uuid: string;
  receiptNumber: string;
  saleTotal: number;
  paymentTotal: number;
  difference: number;
  description: string;
}

export interface YeniKasaPaymentMethodItemDto {
  paymentMethodCode: string;
  paymentMethodName: string;
  category: string;
  paymentMethodId: number | null;
  pavoMediator: number | null;
  pavoType: number | null;
  paymentLineCount: number;
  amount: number;
  isKnown: boolean;
  collectionAmount: number;
  receiptCount: number;
}

export interface YeniKasaSaglikOzetItemDto {
  refundCount: number;
  refundTotal: number;
  businessDate: string;
  warehouseNo: number;
  warehouseName: string;
  cashRegisterNo: string;
  receiptCount: number;
  problemReceiptCount: number;
  criticalProblemCount: number;
  saleTotal: number;
  paymentTotal: number;
  differenceTotal: number;
  lastSaleAt: string | null;
  riskLevel: string;
  topIssues: string[];
}

export interface YeniKasaDashboardOzetDto {
  startDate: string;
  endDate: string;
  receiptCount: number;
  problemReceiptCount: number;
  criticalProblemCount: number;
  anomalyCount: number;
  unknownPaymentMethodCount: number;
  unknownPaymentReceiptCount: number;
  unknownPaymentTotal: number;
  paymentMethodCount: number;
  cashierSummaryCount: number;
  registerCount: number;
  healthyRegisterCount: number;
  warningRegisterCount: number;
  criticalRegisterCount: number;
  saleTotal: number;
  paymentTotal: number;
  differenceTotal: number;
  netDifference: number;
  refundCount: number;
  refundTotal: number;
  lastSaleAt: string | null;
  topIssues: { type: string; severity: string; count: number }[];
  hourlyTotals: {
    hour: number;
    receiptCount: number;
    problemReceiptCount: number;
    saleTotal: number;
    paymentTotal: number;
  }[];
  silentRegisterCount: number;
  silentRegisters: { warehouseNo: number; warehouseName: string; cashRegisterNo: string }[];
  registerHealth: YeniKasaSaglikOzetItemDto[];
}

export interface YeniKasaFisDetayHttpRequest {
  uuid?: string | null;
  businessDate?: string | null;
  warehouseNo?: number | null;
  cashRegisterNo?: string | null;
  receiptNumber?: string | null;
}

export interface YeniKasaFisDetayDto {
  promotionId?: number | null;
  promotionDiscount?: number;
  uuid: string;
  receiptNumber: string;
  businessDate: string | null;
  warehouseNo: number;
  warehouseName: string;
  cashRegisterNo: string;
  cashierCode: string;
  cashierName: string;
  saleTotal: number;
  productLineTotal: number;
  paymentTotal: number;
  salePaymentDifference: number;
  saleLineDifference: number;
  status: string;
  issues: string[];
  reconciliationItems: YeniKasaFisMutabakatItemDto[];
  saleRows: YeniKasaFisSatisSatiriDto[];
  productLines: YeniKasaFisUrunSatiriDto[];
  payments: YeniKasaFisOdemeSatiriDto[];
  refunds?: { uuid: string; receiptNumber: string | null; receivedAt: string | null; amount: number }[];
}

export interface YeniKasaFisSatisSatiriDto {
  id: number;
  uuid: string;
  receiptNumber: string;
  receivedAt: string;
  warehouseNo: number;
  warehouseCode: string;
  cashRegisterNo: string;
  cashierCode: string;
  saleTotal: number;
  remainingAmount: number;
  deviceSerialNo: string | null;
  documentNo: string | null;
  invoiceNo: string | null;
  marketId: string;
  status: string;
}

export interface YeniKasaFisUrunSatiriDto {
  id: number;
  saleUuid: string;
  quantity: number;
  inventoryName: string | null;
  inventoryCode: string | null;
  barcode: string | null;
  unitPrice: number | null;
  totalPrice: number;
}

export interface YeniKasaFisOdemeSatiriDto {
  id: number;
  saleUuid: string;
  paymentMethodCode: string;
  paymentMethodName: string;
  category: string;
  paymentMethodId: number | null;
  pavoMediator: number | null;
  pavoType: number | null;
  amount: number;
  isIncludedInTotals: boolean;
}

// ============================================================================
// Kasa Ciro Aktarimi Modelleri
// ============================================================================

export interface KasaCiroBranchDto {
  branchNo: number;
  branchName: string;
  region: string;
}

export interface KasaCiroImportHttpRequest {
  startDate: string;
  endDate: string;
  branches: number[];
  movementRootPath?: string | null;
  dryRun: boolean;
}

export interface KasaCiroImportIssueDto {
  date: string | null;
  branchNo: number | null;
  cashRegisterNo: number | null;
  file: string | null;
  lineNo: number | null;
  message: string;
}

export interface KasaCiroImportResultDto {
  runId: string;
  status: string;
  startDate: string;
  endDate: string;
  processedDays: number;
  processedBranches: number;
  processedFiles: number;
  skippedEmptyBranches: number;
  insertedTotals: number;
  updatedTotals: number;
  insertedDetails: number;
  updatedDetails: number;
  insertedDiscountCards: number;
  updatedDiscountCards: number;
  warnings: KasaCiroImportIssueDto[];
  errors: KasaCiroImportIssueDto[];
}

// ============================================================================
// Kasa Hareket Aktarimi Modelleri
// ============================================================================

export interface KasaHareketBranchDto {
  branchNo: number;
  branchName: string;
  region: string;
}

export interface KasaHareketCashRegisterDto {
  branchNo: number;
  cashRegisterNo: number;
  cashRegisterType: number;
  cashRegisterTypeName?: string | null;
  cashRegisterTypeDescription?: string | null;
}

export interface KasaHareketImportHttpRequest {
  startDate: string;
  endDate: string;
  branches: number[];
  cashRegisters: number[];
  fileRootPath?: string | null;
  skipExisting: boolean;
  dryRun: boolean;
}

export interface KasaHareketScheduledImportHttpRequest {
  date?: string | null;
  addDay?: number | null;
  fileRootPath?: string | null;
  skipExisting: boolean;
  dryRun: boolean;
}

export interface KasaHareketDeleteStagingHttpRequest {
  date: string;
  branchNo?: number | null;
  cashRegisterNo?: number | null;
}

export interface KasaHareketMikroTransferHttpRequest {
  date: string;
  endDate?: string | null;
  branchNo?: number | null;
}

export interface KasaHareketMikroTransferRangeHttpRequest {
  startDate: string;
  endDate: string;
}

export interface KasaHareketTransferStatusHttpRequest {
  startDate: string;
  endDate: string;
  branchNo?: number | null;
  cashRegisterNo?: number | null;
  cashRegisterNos?: readonly number[] | null;
}

export interface KasaHareketReportHttpRequest {
  date: string;
  branchNo?: number | null;
  cashRegisterNo?: number | null;
  source?: string | null;
}

export interface KasaHareketGunlukSatisIadeRaporuHttpRequest {
  startDate: string;
  endDate: string;
  branchNo?: number | null;
  source?: string | null;
}

export interface KasaHareketGunlukSatisIadeRaporuRowDto {
  date: string;
  branchNo: number;
  branchName: string;
  receiptCount: number;
  grossSales: number;
  refundCount: number;
  totalRefund: number;
  netSales: number;
  legacyGrossSales?: number;
  shopigoGrossSales?: number;
  trendyolSales?: number;
  legacyRefund?: number;
  shopigoRefund?: number;
  posSource?: string;
  posSourceName?: string;
}

export interface KasaHareketSalesComparisonHttpRequest {
  date: string;
  branchNo?: number | null;
}

export interface KasaHareketCashSummaryComparisonHttpRequest extends KasaHareketReportHttpRequest {
  tolerance?: number | null;
}

export interface KasaHareketDetailHttpRequest {
  date: string;
  branchNo: number;
  cashRegisterNo: number;
  receiptTake?: number | null;
}

export interface KasaHareketImportIssueDto {
  branchNo: number | null;
  cashRegisterNo: number | null;
  file: string | null;
  receiptNo: string | null;
  lineNo: number | null;
  message: string;
}

export interface KasaHareketImportResultDto {
  runId: string;
  importType: string;
  status: string;
  processedFiles: number;
  processedInvoices: number;
  skippedExistingInvoices: number;
  insertedLines: number;
  insertedPayments: number;
  insertedPromotions: number;
  warnings: KasaHareketImportIssueDto[];
  errors: KasaHareketImportIssueDto[];
}

export interface KasaHareketProcedureResultDto {
  procedure: string;
  message: string;
  date: string;
  branchNo: number | null;
  cashRegisterNo: number | null;
}

export interface KasaHareketTransferStatusDto {
  startDate: string;
  endDate: string;
  branchNo: number | null;
  cashRegisterNo: number | null;
  totalReceiptCount: number;
  transferredReceiptCount: number;
  pendingReceiptCount: number;
  canceledReceiptCount: number;
  generatedAtUtc: string;
}

export interface KasaHareketVatMismatchReportHttpRequest {
  startDate: string;
  endDate: string;
  branchNo?: number | null;
  transferredToMikro?: boolean | null;
  source?: string | null;
}

export interface KasaHareketVatMismatchReportDto {
  startDate: string;
  endDate: string;
  branchNo: number | null;
  transferredToMikro: boolean | null;
  generatedAtUtc: string;
  summary: KasaHareketVatMismatchSummaryDto;
  rows: KasaHareketVatMismatchRowDto[];
}

export interface KasaHareketVatMismatchSummaryDto {
  documentCount: number;
  transferredDocumentCount: number;
  pendingDocumentCount: number;
  mismatchedLineCount: number;
  grossAmount: number;
  currentVatAmount: number;
  expectedVatAmount: number;
  vatDifference: number;
}

export interface KasaHareketVatMismatchRowDto {
  invoiceId: string;
  date: string;
  branchNo: number;
  branchName: string;
  cashRegisterNo: number;
  receiptNo: number;
  zNo: string;
  customerCurrentCode: string;
  transferredToMikro: boolean;
  vat8LineCount: number;
  vat18LineCount: number;
  grossAmount: number;
  currentVatAmount: number;
  expectedVatAmount: number;
  vatDifference: number;
  posSource?: string;
  posSourceName?: string;
  documentId?: string | null;
}

export interface KasaHareketReportRowDto {
  date: string;
  branchNo: number;
  branchName: string;
  cashRegisterNo: number;
  netAmount: number;
  expense: number;
  checkAmount: number;
  difference: number;
  posSource?: string;
  posSourceName?: string;
  trendyolAmount?: number;
}

export interface KasaHareketReportSummaryDto {
  date: string;
  branchNo: number | null;
  cashRegisterNo: number | null;
  rowCount: number;
  totalNetAmount: number;
  totalExpense: number;
  totalCheckAmount: number;
  totalDifference: number;
  totalTrendyolAmount?: number;
  legacyTotalNetAmount?: number;
  shopigoTotalNetAmount?: number;
}

export interface KasaHareketSalesComparisonDto {
  date: string;
  branchNo: number | null;
  tolerance: number;
  summary: KasaHareketSalesComparisonSummaryDto;
  rows: KasaHareketSalesComparisonRowDto[];
}

export interface KasaHareketSalesComparisonSummaryDto {
  rowCount: number;
  differenceCount: number;
  totalStockMovementAmount: number;
  totalCurrentAccountAmount: number;
  totalTransferredAmount: number;
  totalExpenseReceiptAmount: number;
  totalZReportAmount: number;
  totalZReportTransferDifference: number;
  totalTransferredTurnoverDifference: number;
  totalCurrentStockDifference: number;
  totalShortage: number;
  totalExcess: number;
  totalRetailStockAmount: number;
  totalRetailTransferredAmount: number;
  totalRetailDifference: number;
  totalInvoiceStockAmount: number;
  totalInvoiceTransferredAmount: number;
  totalInvoiceDifference: number;
  totalExpenseSlipStockAmount: number;
  totalExpenseSlipTransferredAmount: number;
  totalExpenseSlipDifference: number;
  totalNetStockTurnover: number;
  totalNetTransferredTurnover: number;
  totalNetDifference: number;
  totalCheckAmount: number;
  totalSourceZReportDifference: number;
  totalPendingInvoiceAmount: number;
  sourceDataWarningCount: number;
  totalSourceHeaderAmount: number;
  totalReceiptLineHeaderDifference: number;
  totalSourceHeaderZReportDifference: number;
  transferDifferenceCount: number;
  receiptMismatchCount: number;
  zReportMismatchCount: number;
  pendingInvoiceCount: number;
  balancedCount: number;
}

export interface KasaHareketSalesComparisonRowDto {
  date: string;
  branchNo: number;
  branchName: string;
  stockMovementAmount: number;
  currentAccountAmount: number;
  transferredAmount: number;
  expenseExcludedAmount: number;
  expenseReceiptAmount: number;
  zReportAmount: number;
  zReportTransferDifference: number;
  transferredTurnoverDifference: number;
  currentStockDifference: number;
  hasDifference: boolean;
  retailStockAmount: number;
  retailTransferredAmount: number;
  retailDifference: number;
  invoiceStockAmount: number;
  invoiceTransferredAmount: number;
  invoiceDifference: number;
  expenseSlipStockAmount: number;
  expenseSlipTransferredAmount: number;
  expenseSlipDifference: number;
  netStockTurnover: number;
  netTransferredTurnover: number;
  netDifference: number;
  checkAmount: number;
  sourceZReportDifference: number;
  pendingInvoiceAmount: number;
  hasSourceDataWarning: boolean;
  sourceHeaderAmount: number;
  receiptLineHeaderDifference: number;
  sourceHeaderZReportDifference: number;
  hasReceiptTotalMismatch: boolean;
  hasZReportMismatch: boolean;
}

export interface KasaHareketSatisMutabakatReportDto {
  date: string;
  branchNo: number | null;
  summary: KasaHareketSatisMutabakatSummaryDto;
  rows: KasaHareketSatisMutabakatRowDto[];
}

export interface KasaHareketSatisMutabakatSummaryDto {
  totalBranches: number;
  balancedCount: number;
  differenceCount: number;
  duplicateTransferCount: number;
  missingTransferCount: number;
  totalAraTabloTutar: number;
  totalGiderPusulasiTutar: number;
  totalGPSHaricTutar: number;
  totalAktarilanTutar: number;
  totalNakit: number;
  totalKrediKarti: number;
  totalYemekKarti: number;
  totalHediyeKarti: number;
  totalZRaporuTutari: number;
  totalGercekKasaFarki: number;
}

export interface KasaHareketSatisMutabakatRowDto {
  date: string;
  branchNo: number;
  branchName: string;
  araTabloTutar: number;
  giderPusulasiTutar: number;
  gpsHaricTutar: number;
  aktarilanTutar: number;
  nakit: number;
  krediKarti: number;
  yemekKarti: number;
  hediyeKarti: number;
  zRaporuTutari: number;
  gercekKasaFarki: number;
  durum: string;
  farkSebebi: string;
}

export interface KasaHareketDosyaBilgiDto {
  branchNo: number;
  branchName: string;
  cashRegisterNo: number;
  formattedKasaNo: string;
  date: string;
  fileName: string;
  branchIpAddress: string;
  posGenelFolderPath: string;
  sourceFilePath: string;
  sourceFileExists: boolean;
  sourceFileSizeBytes: number | null;
  sourceFileLastModified: string | null;
  centralFolderPath: string;
  destinationFilePath: string;
  destinationFileExists: boolean;
  destinationFileSizeBytes: number | null;
  destinationFileLastModified: string | null;
}

export interface KasaHareketDosyaKopyalaResultDto {
  success: boolean;
  message: string;
  sourceFilePath: string;
  destinationFilePath: string;
  bytesCopied: number;
  elapsedMilliseconds: number;
}

export interface KasaHareketDosyaIcerikDto {
  fileName: string;
  filePath: string;
  readFrom: string;
  totalLines: number;
  displayedLines: number;
  lines: string[];
}

export interface KasaHareketKasaZDetayReportDto {
  date: string;
  branchNo: number | null;
  branchName: string;
  totalAmount: number;
  rows: KasaHareketKasaZDetayRowDto[];
  legacyTotalAmount?: number;
  shopigoTotalAmount?: number;
  trendyolTotalAmount?: number;
  shopigoIncluded?: boolean;
  shopigoWarning?: string | null;
}

export interface KasaHareketKasaZDetayRowDto {
  branchNo: number;
  kasaNo: string;
  zTutari: number;
  documentSeries: string;
  documentSequence: number;
  description: string;
  branchName?: string;
  posSource?: string;
  posSourceName?: string;
  shopigoDeviceZAmount?: number | null;
  trendyolAmount?: number;
}

export interface KasaHareketBirlikKartReportDto {
  date: string;
  branchNo: number | null;
  totalAmount: number;
  totalCount: number;
  rows: KasaHareketBirlikKartRowDto[];
  legacyTotalAmount?: number;
  legacyCount?: number;
  shopigoTotalAmount?: number;
  shopigoCount?: number;
  shopigoIncluded?: boolean;
  shopigoWarning?: string | null;
}

export interface KasaHareketBirlikKartRowDto {
  branchNo: number;
  branchName: string;
  kasaMaliBellekKodu: string;
  cashRegisterNo: number;
  tutar: number;
  cekNumarasi: string;
  posSource?: string;
  posSourceName?: string;
  receiptNo?: string | null;
}

export interface KasaHareketFisIptalReportDto {
  startDate: string;
  endDate: string;
  branchNo: number | null;
  totalAmount: number;
  totalCount: number;
  rows: KasaHareketFisIptalRowDto[];
  legacyTotalAmount?: number;
  legacyCount?: number;
  shopigoTotalAmount?: number;
  shopigoCount?: number;
  shopigoIncluded?: boolean;
  shopigoWarning?: string | null;
}

export interface KasaHareketFisIptalRowDto {
  regionCode: string;
  branchNo: number;
  branchName: string;
  tarih: string;
  saat: string;
  zNo: number;
  fisNo: number;
  kasaNo: number;
  tutar: number;
  cashierName: string;
  cashierCode: number;
  faturaGuid: string;
  posSource?: string;
  posSourceName?: string;
  documentId?: string | null;
}

export interface KasaHareketFisIptalDetailDto {
  faturaGuid: string;
  tarih: string;
  saat: string;
  branchNo: number;
  branchName: string;
  kasaNo: number;
  cashierName: string;
  toplamTutar: number;
  lines: KasaHareketFisIptalLineDto[];
  posSource?: string;
  posSourceName?: string;
  documentId?: string | null;
}

export interface KasaHareketFisIptalLineDto {
  barcode: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface KasaHareketGiderPusulasiReportDto {
  startDate: string;
  endDate: string;
  branchNo: number | null;
  totalAmount: number;
  totalCount: number;
  rows: KasaHareketGiderPusulasiRowDto[];
  legacyTotalAmount?: number;
  legacyCount?: number;
  shopigoTotalAmount?: number;
  shopigoCount?: number;
  shopigoIncluded?: boolean;
  shopigoWarning?: string | null;
}

export interface KasaHareketGiderPusulasiRowDto {
  branchNo: number;
  branchName: string;
  tarih: string;
  saat: string;
  fisNo: number;
  kasaNo: number;
  cashierCode: number;
  cashierName: string;
  tutar: number;
  faturaGuid: string;
  posSource?: string;
  posSourceName?: string;
  documentId?: string | null;
  receiptNumber?: string | null;
}

export interface KasaHareketGiderPusulasiDetailDto {
  faturaGuid: string;
  tarih: string;
  saat: string;
  branchNo: number;
  branchName: string;
  kasaNo: number;
  cashierName: string;
  toplamTutar: number;
  lines: KasaHareketGiderPusulasiLineDto[];
  posSource?: string;
  posSourceName?: string;
  documentId?: string | null;
  receiptNumber?: string | null;
}

export interface KasaHareketGiderPusulasiLineDto {
  productCode: string;
  barcode: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface KasaHareketTrendyolReportDto {
  date: string;
  branchNo: number | null;
  totalAmount: number;
  totalCount: number;
  rows: KasaHareketTrendyolRowDto[];
  endDate?: string | null;
  legacyTotalAmount?: number;
  legacyCount?: number;
  shopigoTotalAmount?: number;
  shopigoCount?: number;
  mikroOnlTotalAmount?: number;
  mikroOnlCount?: number;
  shopigoIncluded?: boolean;
  shopigoWarning?: string | null;
}

export interface KasaHareketTrendyolRowDto {
  branchNo: number;
  branchName: string;
  tarih: string;
  fisNo: number;
  kasaNo: number;
  cashierName: string;
  tutar: number;
  posSource?: string;
  posSourceName?: string;
  saat?: string | null;
  orderNo?: string | null;
  customerCode?: string | null;
  transferredToMikro?: boolean | null;
  documentId?: string | null;
}

export interface KasaHareketNakitReportDto {
  date: string;
  totalAmount: number;
  totalCount: number;
  rows: KasaHareketNakitRowDto[];
  branchNo?: number | null;
  totalLegacyCash?: number;
  totalShopigoCash?: number;
  totalPosCash?: number;
  totalDifference?: number;
  shopigoIncluded?: boolean;
  shopigoWarning?: string | null;
}

export interface KasaHareketNakitRowDto {
  branchNo: number;
  branchName: string;
  nakitTutar: number;
  description: string;
  legacyCashAmount?: number;
  shopigoCashAmount?: number;
  totalPosCashAmount?: number;
  differenceAmount?: number;
  posSource?: string;
  posSourceName?: string;
}

export interface KasaHareketMagazaGiderleriHttpRequest {
  startDate: string;
  endDate: string;
  branchNo?: number;
  paymentTypeId?: number;
  searchText?: string;
  minAmount?: number;
}

export interface KasaHareketMagazaGideriTypeOptionDto {
  paymentTypeId: number;
  typeName: string;
}

export interface KasaHareketMagazaGideriTypeSummaryDto {
  paymentTypeId: number;
  typeName: string;
  count: number;
  totalAmount: number;
  sharePercent: number;
}

export interface KasaHareketMagazaGideriBranchSummaryDto {
  branchNo: number;
  branchName: string;
  count: number;
  totalAmount: number;
  sharePercent: number;
  topTypeName: string;
}

export interface KasaHareketMagazaGideriRowDto {
  summaryDate: string;
  branchNo: number;
  branchName: string;
  cashNo: number;
  documentSerie: string;
  documentOrderNo: number;
  zReportNo: number;
  reportNo?: string | null;
  cashierNo: number;
  cashierName: string;
  managerNo: number;
  managerName: string;
  paymentTypeId: number;
  typeName: string;
  description: string;
  amount: number;
}

export interface KasaHareketMagazaGiderleriReportDto {
  startDate: string;
  endDate: string;
  branchNo?: number | null;
  paymentTypeId?: number | null;
  searchText?: string | null;
  minAmount?: number | null;
  totalAmount: number;
  totalCount: number;
  branchCount: number;
  maxAmount: number;
  availableTypes: KasaHareketMagazaGideriTypeOptionDto[];
  typeSummaries: KasaHareketMagazaGideriTypeSummaryDto[];
  branchSummaries: KasaHareketMagazaGideriBranchSummaryDto[];
  rows: KasaHareketMagazaGideriRowDto[];
}

export type KasaHareketCashSummaryComparisonStatus =
  | 'balanced'
  | 'difference'
  | 'missing-cash-summary'
  | 'missing-movement'
  | string;

export interface KasaHareketCashSummaryComparisonSummaryDto {
  rowCount: number;
  balancedCount: number;
  differenceCount: number;
  missingCashSummaryCount: number;
  missingMovementCount: number;
  totalMovementZReportAmount: number;
  totalCashSummaryAmount: number;
  totalDifferenceAmount: number;
}

export interface KasaHareketCashSummaryComparisonRowDto {
  date: string;
  branchNo: number;
  branchName: string;
  cashRegisterNo: number;
  movementNetAmount: number;
  movementExpense: number;
  movementCheckAmount: number;
  movementZReportAmount: number;
  cashSummaryAmount: number;
  cashSummaryDocumentCount: number;
  differenceAmount: number;
  status: KasaHareketCashSummaryComparisonStatus;
  statusName: string;
  posSource?: 'legacy' | 'shopigo' | 'mixed' | 'none' | string;
  posSourceName?: string;
}

export interface KasaHareketCashSummaryComparisonDto {
  date: string;
  branchNo: number | null;
  cashRegisterNo: number | null;
  tolerance: number;
  summary: KasaHareketCashSummaryComparisonSummaryDto;
  rows: KasaHareketCashSummaryComparisonRowDto[];
  shopigoIncluded?: boolean;
  shopigoWarning?: string | null;
}

export interface KasaHareketDetailComparisonDto {
  movementZReportAmount: number;
  cashSummaryAmount: number;
  differenceAmount: number;
  status: KasaHareketCashSummaryComparisonStatus;
  statusName: string;
}

export interface KasaHareketDetailSummaryDto {
  receiptCount: number;
  returnedReceiptCount: number;
  canceledReceiptCount: number;
  movementLineCount: number;
  movementPaymentCount: number;
  cashSummaryDocumentCount: number;
  cashSummaryPaymentCount: number;
  movementNetAmount: number;
  movementExpense: number;
  movementCheckAmount: number;
  movementZReportAmount: number;
  cashSummaryAmount: number;
  differenceAmount: number;
  minReceiptNo: number | null;
  maxReceiptNo: number | null;
  missingReceiptNos: number[];
}

export interface KasaHareketCashierSummaryDto {
  cashierCode: string;
  cashierName: string;
  receiptCount: number;
  lineCount: number;
  netAmount: number;
  expense: number;
  checkAmount: number;
  zReportAmount: number;
}

export interface KasaHareketMovementPaymentSummaryDto {
  paymentType: number;
  paymentTypeName: string;
  paymentCount: number;
  amount: number;
}

export interface KasaHareketCashSummaryPaymentDto {
  paymentTypeId: number;
  paymentTypeName: string;
  accountCode: string;
  slipCount: number;
  amount: number;
  isIncludedInComparison: boolean;
}

export interface KasaHareketCashSummaryDocumentDto {
  documentSerie: string;
  documentOrderNo: number;
  documentNo: string;
  cashNo: number;
  zReportNo: number;
  reportNo?: string | null;
  cashierNo: number;
  cashierName: string;
  managerNo: number;
  managerName: string;
  summaryDate: string;
  totalAmount: number;
  paymentLineCount: number;
  createDate: string;
}

export interface KasaHareketReceiptDto {
  invoiceGuid: string;
  date: string;
  time: string;
  branchNo: number;
  cashRegisterNo: number;
  receiptNo: number;
  zNo: string;
  documentKind: number;
  documentKindName: string;
  cashierCode: string;
  cashierName: string;
  cardNumber: string;
  customerCurrentCode: string;
  grossAmount: number;
  taxAmount: number;
  discountAmount: number;
  netAmount: number;
  expenseAmount: number;
  checkAmount: number;
  zReportAmount: number;
  lineCount: number;
  paymentCount: number;
  promotionCount: number;
  fiscalMemoryCode: string;
  processResult: string;
  cancelReason: number;
  cancelReasonName: string;
}

export interface KasaHareketDetailDto {
  date: string;
  branchNo: number;
  branchName: string;
  cashRegisterNo: number;
  movementReport: KasaHareketReportRowDto | null;
  comparison: KasaHareketDetailComparisonDto;
  summary: KasaHareketDetailSummaryDto;
  cashierSummaries: KasaHareketCashierSummaryDto[];
  movementPaymentSummaries: KasaHareketMovementPaymentSummaryDto[];
  cashSummaryPayments: KasaHareketCashSummaryPaymentDto[];
  cashSummaryDocuments: KasaHareketCashSummaryDocumentDto[];
  receipts: KasaHareketReceiptDto[];
  canceledReceipts: KasaHareketReceiptDto[];
}

// ============================================================================
// Etiket Basim Modelleri
// ============================================================================

export type EtiketBasimCaseType = 'REHINLI' | 'REHINSIZ' | string;

export interface EtiketBasimReferenceSearchHttpRequest {
  query?: string | null;
  take?: number | null;
}

export interface EtiketBasimStockSearchHttpRequest {
  query?: string | null;
  prefix?: string | null;
  take?: number | null;
}

export interface EtiketBasimDateHttpRequest {
  date: string;
}

export interface EtiketBasimCalculationHttpRequest {
  grossWeight: number;
  caseTare: number;
  caseCount?: number | null;
  palletTare?: number | null;
  stockBarcode?: string | null;
}

export interface EtiketBasimCalculationDto {
  caseTotalTare: number;
  netReceivedWeight: number;
  averageCaseWeight: number;
  labelBarcodeRaw: string | null;
  labelBarcode: string | null;
  barcodeSymbology: string | null;
}

export interface EtiketBasimSupplierDto {
  supplierCode?: string | null;
  supplierName?: string | null;
  supplierTitle2?: string | null;
  supplierTaxNo?: string | null;
  code?: string | null;
  name?: string | null;
  customerCode?: string | null;
  customerName?: string | null;
  displayName?: string | null;
}

export interface EtiketBasimStockDto {
  stockCode?: string | null;
  stockName?: string | null;
  stockBarcode?: string | null;
  barcode?: string | null;
  code?: string | null;
  name?: string | null;
  displayName?: string | null;
  unitName?: string | null;
  modelCode?: string | null;
  wholesaleTaxPointer?: number | null;
}

export interface SaveEtiketBasimAcceptanceRecordHttpRequest {
  supplierCode: string;
  supplierName: string;
  documentSeries?: string | null;
  documentNo?: string | null;
  stockCode: string;
  stockName: string;
  stockBarcode: string;
  grossWeight: number;
  caseTare: number;
  caseCount?: number | null;
  palletTare?: number | null;
  receivedBy: string;
  caseType: EtiketBasimCaseType;
}

export interface EtiketBasimAcceptanceRecordDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  supplierCode: string;
  supplierName: string;
  documentSeries: string;
  documentNo: string;
  seriesAndNumber: string;
  stockCode: string;
  stockName: string;
  stockBarcode: string | null;
  grossWeight: number;
  caseTare: number;
  caseCount: number;
  caseTotalTare: number;
  palletTare: number;
  averageCaseWeight: number;
  netReceivedWeight: number;
  receivedBy: string | null;
  microTransferred: boolean;
  status: string;
  caseType: string | null;
  labelBarcodeRaw: string | null;
  labelBarcode: string | null;
  barcodeSymbology: string | null;
}

export interface EtiketBasimLabelDto {
  recordId: number | null;
  stockCode: string;
  stockName: string;
  stockBarcode: string | null;
  supplierName: string;
  averageCaseWeight: number;
  labelDate: string;
  labelCount: number;
  labelBarcodeRaw: string | null;
  labelBarcode: string | null;
  barcodeSymbology: string | null;
  caseTare: number;
  caseType: string | null;
}

export interface EtiketBasimReceivedProductReportDto {
  createdAt?: string | null;
  supplierCode?: string | null;
  supplierName?: string | null;
  documentSeries?: string | null;
  documentNo?: string | null;
  seriesAndNumber?: string | null;
  stockCode?: string | null;
  stockName?: string | null;
  stockBarcode?: string | null;
  barcode?: string | null;
  unitName?: string | null;
  grossWeight?: number | null;
  caseTotalTare?: number | null;
  palletTare?: number | null;
  netReceivedWeight?: number | null;
  caseCount?: number | null;
  averageCaseWeight?: number | null;
  invoiceQuantity?: number | null;
  invoiceDifference?: number | null;
  labelRowCount?: number | null;
  microRowCount?: number | null;
  microAmount?: number | null;
  microDocument?: string | null;
  caseType?: string | null;
  status?: string | null;
  microTransferred?: boolean | null;
}

export interface EtiketBasimDepotStockReportHttpRequest {
  warehouseNo?: number | null;
  date: string;
}

export interface EtiketBasimDepotStockReportDto {
  warehouseNo?: number | null;
  warehouseName?: string | null;
  stockCode?: string | null;
  stockName?: string | null;
  stockBarcode?: string | null;
  barcode?: string | null;
  unitName?: string | null;
  modelCode?: string | null;
  supplierName?: string | null;
  responsible?: string | null;
  currentStock?: number | null;
  purchasePriceWithVat?: number | null;
  salesPrice?: number | null;
  caseCount?: number | null;
  quantity?: number | null;
  totalQuantity?: number | null;
  grossWeight?: number | null;
  netReceivedWeight?: number | null;
  averageCaseWeight?: number | null;
  lastReceivedAt?: string | null;
}

export interface EtiketBasimMicroTransferHttpRequest {
  date: string;
  supplierCode?: string | null;
}

export interface EtiketBasimMicroTransferResultDto {
  isAvailable?: boolean;
  success?: boolean;
  message?: string | null;
  requiredRule?: string | null;
  transferredCount?: number | null;
}

export type ManavMalKabulVeEtiketCaseType = EtiketBasimCaseType;
export type ManavMalKabulVeEtiketReferenceSearchHttpRequest = EtiketBasimReferenceSearchHttpRequest;
export type ManavMalKabulVeEtiketStockSearchHttpRequest = EtiketBasimStockSearchHttpRequest;
export type ManavMalKabulVeEtiketDateHttpRequest = EtiketBasimDateHttpRequest;
export type ManavMalKabulVeEtiketCalculationHttpRequest = EtiketBasimCalculationHttpRequest;
export type ManavMalKabulVeEtiketCalculationDto = EtiketBasimCalculationDto;
export type ManavMalKabulVeEtiketSupplierSuggestionDto = EtiketBasimSupplierDto;
export type ManavMalKabulVeEtiketSupplierDto = EtiketBasimSupplierDto;
export type ManavMalKabulVeEtiketStockSuggestionDto = EtiketBasimStockDto;
export type ManavMalKabulVeEtiketStockDto = EtiketBasimStockDto;
export type SaveManavMalKabulVeEtiketAcceptanceRecordHttpRequest =
  SaveEtiketBasimAcceptanceRecordHttpRequest;
export type ManavMalKabulVeEtiketAcceptanceRecordDto = EtiketBasimAcceptanceRecordDto;
export type ManavMalKabulVeEtiketLabelDto = EtiketBasimLabelDto;
export type ManavMalKabulVeEtiketReceivedProductReportItemDto =
  EtiketBasimReceivedProductReportDto;
export type ManavMalKabulVeEtiketReceivedProductReportDto =
  EtiketBasimReceivedProductReportDto;
export type ManavMalKabulVeEtiketDepotStockReportHttpRequest =
  EtiketBasimDepotStockReportHttpRequest;
export type ManavMalKabulVeEtiketDepotStockReportItemDto = EtiketBasimDepotStockReportDto;
export type ManavMalKabulVeEtiketDepotStockReportDto = EtiketBasimDepotStockReportDto;

export interface ManavMalKabulVeEtiketIncomingInvoiceHttpRequest {
  startDate: string;
  endDate: string;
  supplierCode?: string | null;
  searchText?: string | null;
  includeArchived?: boolean | null;
  take?: number | null;
}

export interface ManavMalKabulVeEtiketIncomingInvoiceDto {
  documentId?: string | null;
  invoiceId?: string | null;
  supplierTitle?: string | null;
  supplierTaxNo?: string | null;
  createDate?: string | null;
  invoiceDate?: string | null;
  invoiceType?: string | null;
  invoiceTotal?: number | null;
  taxExclusiveAmount?: number | null;
  taxTotal?: number | null;
  despatchId?: string | null;
  isProcessed?: boolean | null;
  isPrinted?: boolean | null;
  isStandard?: boolean | null;
  statusCode?: string | null;
  status?: string | null;
  message?: string | null;
  documentCurrencyCode?: string | null;
  exchangeRate?: number | null;
  orderDocumentId?: string | null;
  isArchived?: boolean | null;
  invoiceTipType?: string | null;
  invoiceTipTypeCode?: string | null;
  isSeen?: boolean | null;
  lastSynchronizedAtUtc?: string | null;
  matchedSupplierCode?: string | null;
  matchedSupplierName?: string | null;
  canStartAcceptance?: boolean | null;
}

export interface ManavMalKabulVeEtiketInvoiceDetailQuery {
  invoiceLookupId: string;
  supplierCode?: string | null;
}

export interface ManavMalKabulVeEtiketInvoiceLineDto {
  lineNo: number;
  lineId?: string | null;
  stockCode?: string | null;
  stockName?: string | null;
  barcode?: string | null;
  unitCode?: string | null;
  note?: string | null;
  quantity?: number | null;
  caseCount?: number | null;
  grossWithTareQuantity?: number | null;
  tareQuantity?: number | null;
  netQuantity?: number | null;
  unitPrice?: number | null;
  lineAmount?: number | null;
  taxRatePercent?: number | null;
  taxAmount?: number | null;
  taxPointer?: number | null;
  matchedStockCode?: string | null;
  matchedStockName?: string | null;
  matchedBarcode?: string | null;
  canCreateAcceptance?: boolean | null;
  warnings?: string[] | null;
}

export interface ManavMalKabulVeEtiketInvoiceDetailDto {
  invoiceLookupId?: string | null;
  invoiceId?: string | null;
  documentId?: string | null;
  supplierTitle?: string | null;
  supplierTaxNo?: string | null;
  issueDate?: string | null;
  invoiceTypeCode?: string | null;
  documentCurrencyCode?: string | null;
  taxExclusiveAmount?: number | null;
  taxTotal?: number | null;
  payableAmount?: number | null;
  totalCaseCount?: number | null;
  totalGrossWithTareQuantity?: number | null;
  totalTareQuantity?: number | null;
  totalNetQuantity?: number | null;
  despatchId?: string | null;
  matchedSupplierCode?: string | null;
  matchedSupplierName?: string | null;
  canStartAcceptance?: boolean | null;
  lines?: ManavMalKabulVeEtiketInvoiceLineDto[] | null;
  warnings?: string[] | null;
  alreadyInMicro?: boolean | null;
  existingMicroDocument?: string | null;
  suggestedDocumentSeries?: string | null;
  suggestedDocumentOrderNo?: number | null;
  canTransferToMicro?: boolean | null;
  microTransferMessage?: string | null;
}

export interface ManavMalKabulVeEtiketMicroGoodsReceiptQueryHttpRequest {
  date: string;
  supplierCode?: string | null;
}

export interface ManavMalKabulVeEtiketMicroGoodsReceiptLineDto {
  lineNo: number;
  stockCode: string;
  stockName: string;
  movementGuid?: string | null;
  barcode?: string | null;
  unitName?: string | null;
  description?: string | null;
  quantity: number;
  unitPrice: number;
  amount: number;
  taxAmount: number;
  taxPointer: number;
  inWarehouseNo: number;
  outWarehouseNo: number;
}

export interface ManavMalKabulVeEtiketMicroGoodsReceiptDocumentDto {
  date: string;
  documentSeries: string;
  documentOrderNo: number;
  documentNo?: string | null;
  invoiceGuid?: string | null;
  offlineTraceKey?: string | null;
  seriesAndNumber: string;
  supplierCode: string;
  supplierName?: string | null;
  createUserNo: number;
  lineCount: number;
  totalQuantity: number;
  totalAmount: number;
  totalTax: number;
  firstCreatedAt?: string | null;
  lastCreatedAt?: string | null;
  lines: ManavMalKabulVeEtiketMicroGoodsReceiptLineDto[];
}

export type ManavMalKabulVeEtiketGoodsReceiptComparisonStatus =
  | 'ESLESTI'
  | 'YAKIN'
  | 'FARKLI'
  | 'SADECE_ETIKET'
  | 'SADECE_MIKRO'
  | string;

export interface ManavMalKabulVeEtiketGoodsReceiptComparisonItemDto {
  date: string;
  supplierCode: string;
  supplierName: string;
  stockCode: string;
  stockName: string;
  labelRowCount: number;
  labelNetWeight: number;
  microRowCount: number;
  microQuantity: number;
  difference: number;
  microAmount: number;
  microDocument: string;
  status: ManavMalKabulVeEtiketGoodsReceiptComparisonStatus;
}

export interface ManavMalKabulVeEtiketCreateMicroGoodsReceiptLineHttpRequest {
  acceptanceRecordId?: number | null;
  stockCode: string;
  quantity: number;
  unitPrice: number;
  unitPointer?: number | null;
  taxPointer?: number | null;
  taxRatePercent?: number | null;
  taxAmount?: number | null;
  description?: string | null;
}

export interface ManavMalKabulVeEtiketCreateMicroGoodsReceiptHttpRequest {
  date: string;
  supplierCode: string;
  documentSeries?: string | null;
  documentOrderNo?: number | null;
  documentNo?: string | null;
  invoiceUuid?: string | null;
  invoiceDocumentId?: string | null;
  mikroUserNo?: number | null;
  description?: string | null;
  markAcceptanceRecordsTransferred?: boolean | null;
  lines: ManavMalKabulVeEtiketCreateMicroGoodsReceiptLineHttpRequest[];
}

export interface ManavMalKabulVeEtiketCreateMicroGoodsReceiptResultDto
  extends ManavMalKabulVeEtiketMicroGoodsReceiptDocumentDto {
  updatedAcceptanceRecordCount: number;
  offlineTraceKey: string;
}

// ============================================================================
// Banknot Hareketi Modelleri
// ============================================================================

export interface BanknoteMovementItemDto {
  value: number;
  banknoteType: number;
  banknoteTypeName?: string | null;
  quantity: number;
  total: number;
}

export interface BanknoteTypeItemDto {
  value: number;
  quantity: number;
  total: number;
  banknoteType: number;
  banknoteTypeName?: string | null;
}

export interface BanknoteTrackDto {
  banknoteTrackId: string;
  warehouseNo: number;
  warehouseName: string;
  banknoteTrackDate: string;
  totalAmount: number;
  deliveryTotalAmount: number;
  differenceAmount: number;
  deliverer: string;
  receiver: string;
  createDate: string;
}

export type BanknoteTrackItemDto = BanknoteTrackDto;

export interface BanknoteTrackDailySummaryTotalDto {
  dateToGet: string;
  warehouseNo: number;
  totalAmount: number;
}

// ============================================================================
// Hediye Çeki Modelleri
// ============================================================================

export interface GiftCheckMovementItemDto {
  value: number;
  giftCheckType: number;
  giftCheckTypeName?: string | null;
  quantity: number;
  total: number;
}

export interface GiftCheckTypeItemDto {
  value: number;
  quantity: number;
  total: number;
  giftCheckType: number;
  giftCheckTypeName?: string | null;
}

// ============================================================================
// Ödeme Tipi Modelleri
// ============================================================================

export interface PaymentTypeItemDto {
  paymentName: string;
  paymentTypeId?: number | null;
  paymentTypeNo: number;
  paymentGenus?: number | null;
  terminalId: string;
  accountCode: string;
  slipNumber: number;
  amountValue: number;
  paymentTypeKey?: string | null;
}

// ============================================================================
// Kasiyer Modelleri
// ============================================================================

export interface CashierItemDto {
  cashierId: number;
  createUser: number;
  createDate: string;
  updateUser: number;
  updateDate: string;
  cashierCode: number;
  cashierName: string;
  cashierPassword: string;
  cashierAuthorization: string;
  cashierState: boolean;
}

export interface CashierSearchItemDto {
  cashierCode: number;
  cashierName: string;
  cashierPassword: string;
  cashierAuthorization: string;
  cashierState: boolean;
}

// ============================================================================
// Kasa Kaydı Modelleri
// ============================================================================

export interface CashRegistryItemDto {
  detailId: number;
  branchNo: number;
  cashRegisterNo: number;
  cashRegisterType: number;
  cashRegisterTypeName?: string | null;
  cashRegisterTypeDescription?: string | null;
}

export interface CashRegisterDetailDto {
  id: number;
  cashRegisterNo: string;
  bank: string;
  terminalId: string;
  merchantNo: string;
  cashNo: number | null;
}

// ============================================================================
// Kasa Sayımı Oluşturma Modelleri
// ============================================================================

export interface CreateCashSummaryHttpRequest {
  warehouseNo?: number;
  cashNo: number;
  cashRegisterNo?: string;
  zReportNo: number;
  reportNo?: string | null;
  cashierNo: number;
  managerNo: number;
  zTotalValue: number;
  total: number;
  summaryDate: string;
  giftCheckMovements: CreateGiftCheckMovementHttpRequest[];
  banknoteMovements: CreateBanknoteMovementHttpRequest[];
  paymentTypes: CreatePaymentTypeHttpRequest[];
  storeExpenses: CreateStoreExpenseHttpRequest[];
}

export interface CreateBanknoteMovementHttpRequest {
  banknoteType: number;
  quantity: number;
  total: number;
  value: number;
}

export interface CreateGiftCheckMovementHttpRequest {
  giftCheckType: number;
  quantity: number;
  total: number;
  value: number;
}

export interface CreatePaymentTypeHttpRequest {
  paymentName: string;
  paymentTypeNo: number;
  accountCode: string;
  terminalId: string;
  slipNumber: number;
  amountValue: number;
}

export interface CreateStoreExpenseHttpRequest {
  storeExpensesType: number;
  description: string;
  amountValue: number;
}

export interface CreateCashSummaryResponse {
  documentSerie: string;
  documentOrderNo: number;
  summaryDate: string;
  warehouseNo: number;
  lineCount: number;
  total: number;
  writeConnectionName: string;
}

// ============================================================================
// Kasa Sayımı Güncelleme Modelleri
// ============================================================================

export interface UpdateCashSummaryDetailsHttpRequest {
  warehouseNo?: number;
  details: UpdateCashSummaryDetailLineHttpRequest[];
}

export interface UpdateCashSummaryHeaderHttpRequest {
  warehouseNo?: number;
  zReportNo: number;
  reportNo?: string | null;
  zTotalValue: number;
  summaryDate: string;
}

export interface UpdateCashSummaryHeaderResponse {
  documentSerie: string;
  documentOrderNo: number;
  zReportNo: number;
  reportNo?: string | null;
  zTotalValue: number;
  summaryDate: string;
  updatedSummaryLineCount: number;
  updatedBanknoteLineCount: number;
  updatedGiftCheckLineCount: number;
}

export interface UpdateCashSummaryDetailLineHttpRequest {
  typeName: string;
  paymentTypeId: number;
  accountCode: string;
  slipNumber: number;
  amount: number;
  terminalId: string;
  description: string;
}

export interface UpdateCashSummaryDetailsResponse {
  documentSerie: string;
  documentOrderNo: number;
  updatedLineCount: number;
  totalAmount: number;
}

export interface UpdateCashSummaryBanknotesHttpRequest {
  warehouseNo?: number;
  banknoteMovements: UpdateCashSummaryBanknoteLineHttpRequest[];
}

export interface UpdateCashSummaryBanknoteLineHttpRequest {
  value: number;
  banknoteType: number;
  quantity: number;
  total: number;
}

export interface UpdateCashSummaryBanknotesResponse {
  documentSerie: string;
  documentOrderNo: number;
  updatedLineCount: number;
  totalAmount: number;
}

export interface UpdateCashSummaryGiftChecksHttpRequest {
  warehouseNo?: number;
  giftCheckMovements: UpdateCashSummaryGiftCheckLineHttpRequest[];
}

export interface UpdateCashSummaryGiftCheckLineHttpRequest {
  giftCheckType: number;
  quantity: number;
  total: number;
  value: number;
}

export type UpdateCashSummaryGiftChecksResponse = UpdateCashSummaryBanknotesResponse;

// ============================================================================
// Kasa Sayımı Silme Modelleri
// ============================================================================

export interface DeleteCashSummaryResponse {
  documentSerie: string;
  documentOrderNo: number;
  deletedSummaryLineCount: number;
  deletedBanknoteLineCount: number;
  deletedGiftCheckLineCount: number;
  deletedCustomerMovementCount: number;
}

// ============================================================================
// Banknot Takip Modelleri
// ============================================================================

export interface CreateBanknoteTrackHttpRequest {
  warehouseNo?: number;
  banknoteTrackDate: string;
  totalAmount: number;
  deliveryTotalAmount: number;
  deliverer: string;
  receiver: string;
}

export interface CreateBanknoteTrackResponse {
  banknoteTrackId: string;
  banknoteTrackDate: string;
  warehouseNo: number;
  created: boolean;
}

// ============================================================================
// Query İstek Modelleri
// ============================================================================

export interface CashSummaryDateHttpRequest {
  dateToGet: string;
  warehouseNo?: number;
}

export interface CashTurnoverDetailHttpRequest {
  businessDate: string;
  shiftNo: number;
  cashierCode: string;
  warehouseNo?: number;
}

export interface CashierPairHttpRequest {
  cashierCode: number;
  managerCode: number;
}

export interface CashRegistryHttpRequest {
  branchNo: number;
}

export interface CashRegisterLookupHttpRequest {
  cashNo?: number;
  cashRegisterNo?: string;
}

export interface CashierSearchHttpRequest {
  filterString: string;
}

export interface BankPaymentTypeHttpRequest {
  cashRegisterNo: string;
}

export interface ZReportValueHttpRequest {
  warehouseNo: number;
  documentSerie?: string;
  zReportNo: number;
  cashNo: number;
}


export interface IFurpaCashSummaryListItemApiDto {
  warehouseNo: number;
  warehouseName: string;
  documentSerie: string;
  documentOrderNo: number;
  cashNo: number;
  zReportNo: number;
  reportNo?: string | null;
  cashierNo: number;
  managerNo: number;
  summaryDate: string;
  total: number;
  paymentTypeId: number;
  amount: number;
}

export interface IFurpaCashSummaryReportItemApiDto {
  warehouseNo: number;
  warehouseName: string;
  cashAmount: number;
  cashAmountQuantity: number;
  akbank: number;
  akbankQuantity: number;
  halkbank: number;
  halkbankQuantity: number;
  isBankasi: number;
  isBankasiQuantity: number;
  teb: number;
  tebQuantity: number;
  yapiKredi: number;
  yapiKrediQuantity: number;
  ziraatBankasi: number;
  ziraatBankasiQuantity: number;
  metropol: number;
  metropolQuantity: number;
  multinet: number;
  multinetQuantity: number;
  setcard: number;
  setcardQuantity: number;
  sodexoKupon: number;
  sodexoKuponQuantity: number;
  sodexoPos: number;
  sodexoPosQuantity: number;
  ticketKupon: number;
  ticketKuponQuantity: number;
  ticketPos: number;
  ticketPosQuantity: number;
  expenseCompass: number;
  expenseCompassQuantity: number;
  storeExpense: number;
  storeExpenseQuantity: number;
}

export interface IFurpaCashSummaryDetailItemApiDto {
  typeName: string;
  paymentName?: string | null;
  paymentTypeId: number;
  paymentTypeNo?: number | null;
  accountCode: string;
  slipNumber: number;
  amount: number;
  terminalId: string;
  source?: string | null;
  category?: string | null;
  description: string;
  paymentTypeKey?: string | null;
}

export type IFurpaCashTurnoverListItemApiDto = CashTurnoverListItemDto;

export type IFurpaCashTurnoverPaymentItemApiDto = CashTurnoverPaymentItemDto;

export type IFurpaCashTurnoverDetailApiDto = CashTurnoverDetailDto;

export type IFurpaCashTurnoverOverviewBranchApiDto = CashTurnoverOverviewBranchDto;

export type IFurpaCashTurnoverOverviewApiDto = CashTurnoverOverviewDto;

export interface IFurpaBanknoteMovementItemApiDto {
  value: number;
  banknoteType: number;
  banknoteTypeName?: string | null;
  quantity: number;
  total: number;
}

export interface IFurpaGiftCheckMovementItemApiDto {
  value: number;
  giftCheckType: number;
  giftCheckTypeName?: string | null;
  quantity: number;
  total: number;
}

export type IFurpaBanknoteTypeItemApiDto = IFurpaBanknoteMovementItemApiDto;
export type IFurpaGiftCheckTypeItemApiDto = IFurpaGiftCheckMovementItemApiDto;

export interface IFurpaBanknoteTrackApiDto {
  banknoteTrackId: string;
  warehouseNo: number;
  warehouseName: string;
  banknoteTrackDate: string;
  totalAmount: number;
  deliveryTotalAmount: number;
  differenceAmount: number;
  deliverer: string;
  receiver: string;
  createDate: string;
}

export type IFurpaBanknoteTrackItemApiDto = IFurpaBanknoteTrackApiDto;
export type IFurpaBanknoteTrackDailySummaryTotalApiDto = BanknoteTrackDailySummaryTotalDto;

export interface IFurpaCashierLookupItemApiDto {
  cashierCode: number;
  cashierName: string;
  cashierPassword: string;
  cashierAuthorization: string;
  cashierState: boolean;
}

export type IFurpaCashierSearchItemApiDto = IFurpaCashierLookupItemApiDto;

export interface IFurpaCashRegistryItemApiDto {
  detailId: number;
  branchNo: number;
  cashRegisterNo: number;
  cashRegisterType: number;
  cashRegisterTypeName?: string | null;
  cashRegisterTypeDescription?: string | null;
  cashFinanceNumber?: string | null;
}

export interface IFurpaCashRegisterLookupItemApiDto {
  id: number;
  cashRegisterNo: string;
  cashFinanceNumber?: string | null;
  bank: string;
  terminalId: string;
  merchantNo: string;
  cashNo: number;
}

export type IFurpaOnlineCashRegisterDetailApiDto = IFurpaCashRegisterLookupItemApiDto;

export interface IFurpaPaymentTypeLookupItemApiDto {
  paymentName: string;
  paymentTypeId?: number | null;
  paymentTypeNo: number;
  paymentGenus?: number | null;
  terminalId: string;
  accountCode: string;
  slipNumber: number;
  amountValue: number;
  paymentTypeKey?: string | null;
}

export interface IFurpaCreateBanknoteTrackRequestApiDto {
  banknoteTrackDate: string;
  totalAmount: number;
  deliveryTotalAmount: number;
  deliverer: string;
  receiver: string;
  warehouseNo?: number;
}

export interface IFurpaCreateBanknoteTrackResponseApiDto {
  banknoteTrackId: string;
  banknoteTrackDate: string;
  warehouseNo: number;
  created: boolean;
}

export interface IFurpaCreateCashSummaryBanknoteLineRequestApiDto {
  banknoteType: number;
  quantity: number;
  total: number;
  value: number;
}

export interface IFurpaCreateCashSummaryGiftCheckLineRequestApiDto {
  value: number;
  giftCheckType: number;
  quantity: number;
  total: number;
}

export interface IFurpaCreateCashSummaryPaymentTypeLineRequestApiDto {
  paymentName: string;
  paymentTypeNo: number;
  accountCode: string;
  terminalId: string;
  slipNumber: number;
  amountValue: number;
}

export interface IFurpaCreateStoreExpenseRequestApiDto {
  storeExpensesType: string;
  description: string;
  amountValue: number;
}

export interface IFurpaCreateCashSummaryRequestApiDto {
  cashNo: number;
  cashRegisterNo?: string;
  zReportNo: number;
  reportNo?: string | null;
  cashierNo: number;
  managerNo: number;
  zTotalValue: number;
  total: number;
  summaryDate: string;
  warehouseNo?: number;
  giftCheckMovements: IFurpaCreateCashSummaryGiftCheckLineRequestApiDto[];
  banknoteMovements: IFurpaCreateCashSummaryBanknoteLineRequestApiDto[];
  paymentTypes: IFurpaCreateCashSummaryPaymentTypeLineRequestApiDto[];
  storeExpenses: IFurpaCreateStoreExpenseRequestApiDto[];
}

// ============================================================================
// Birlik Kart Sorgulama
// ============================================================================

export interface BirlikKartSorgulamaRequest {
  kartNo: string;
}

export interface BirlikKartDetayRequest {
  cekNo: string;
}

export interface BirlikKartSorgulamaResponse {
  isFound: boolean;
  kartNo?: string | null;
  cekNo?: string | null;
  cariKod?: string | null;
  tutar?: number | null;
  puan?: number | null;
  baslangic?: string | null;
  bitis?: string | null;
  flag?: boolean | null;
  subeKodu?: string | null;
  kasaNo?: number | null;
  kartTipi?: number | null;
  message?: string | null;
}

export type BirlikKartDetayResponse = BirlikKartSorgulamaResponse;

export interface BirlikKartSorgulamaGuncelleRequest {
  cekNo: string;
  cariKod: string;
  tutar?: number | null;
  puan?: number | null;
  baslangic?: string | null;
  bitis?: string | null;
  flag?: boolean | null;
  subeKodu?: string | null;
  kasaNo?: number | null;
  kartTipi?: number | null;
}

export interface BirlikKartGuncelleResponse {
  isUpdated: boolean;
  message?: string | null;
}

export interface IFurpaCreateCashSummaryResponseApiDto {
  documentSerie: string;
  documentOrderNo: number;
  summaryDate: string;
  warehouseNo: number;
  lineCount: number;
  total: number;
  writeConnectionName: string;
}

export interface IFurpaUpdateCashSummaryDetailsRequestApiDto {
  details: IFurpaCashSummaryDetailItemApiDto[];
}

export interface IFurpaUpdateCashSummaryDetailsResponseApiDto {
  documentSerie: string;
  documentOrderNo: number;
  updatedLineCount: number;
  totalAmount: number;
}

export interface IFurpaUpdateCashSummaryBanknotesRequestApiDto {
  banknoteMovements: IFurpaBanknoteMovementItemApiDto[];
}

export type IFurpaUpdateCashSummaryBanknotesResponseApiDto =
  IFurpaUpdateCashSummaryDetailsResponseApiDto;

export interface IFurpaUpdateCashSummaryGiftChecksRequestApiDto {
  giftCheckMovements: IFurpaGiftCheckMovementItemApiDto[];
}

export type IFurpaUpdateCashSummaryGiftChecksResponseApiDto =
  IFurpaUpdateCashSummaryDetailsResponseApiDto;

export interface IFurpaDeleteCashSummaryResponseApiDto {
  documentSerie: string;
  documentOrderNo: number;
  deletedSummaryLineCount: number;
  deletedBanknoteLineCount: number;
  deletedGiftCheckLineCount: number;
  deletedCustomerMovementCount: number;
}
