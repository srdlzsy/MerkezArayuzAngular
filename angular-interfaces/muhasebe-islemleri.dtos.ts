export interface MuhasebeIzlemeHttpRequest {
  date: string;
  warehouseNo?: number | null;
}

export interface PosMikroMutabakatHttpRequest extends MuhasebeIzlemeHttpRequest {
  status?: string | null;
  search?: string | null;
  take?: number;
}

export interface MuhasebeGunlukKokpitDto {
  date: string;
  generatedAtUtc: string;
  dataSource: string;
  warnings: string[];
  summary: MuhasebeGunlukKokpitSummaryDto;
  rows: MuhasebeGunlukKokpitRowDto[];
}

export interface MuhasebeGunlukKokpitSummaryDto {
  warehouseCount: number;
  completedCount: number;
  waitingCount: number;
  warningCount: number;
  criticalCount: number;
  missingPavoCurrentDocumentCount: number;
  missingPavoStockDocumentCount: number;
  falseTransferredCount: number;
  receiptCollisionCount: number;
  zReportWithoutJournalCount: number;
}

export interface MuhasebeGunlukKokpitRowDto {
  warehouseNo: number;
  warehouseName: string;
  overallStatus: string;
  issues: string[];
  pavo: MuhasebePosStageDto;
  legacyPos: MuhasebeLegacyPosStageDto;
  zReport: MuhasebeZReportStageDto;
}

export interface MuhasebePosStageDto {
  status: string;
  sourceReceiptCount: number;
  sourceAmount: number;
  markedTransferredCount: number;
  mikroCurrentDocumentCount: number;
  mikroCurrentAmount: number;
  mikroStockDocumentCount: number;
  missingCurrentDocumentCount: number;
  missingStockDocumentCount: number;
  falseTransferredCount: number;
  nullInvoiceNoCount: number;
  duplicateInvoiceNoCount: number;
  crossRegisterReceiptCollisionCount: number;
}

export interface MuhasebeLegacyPosStageDto {
  status: string;
  sourceAmount: number;
  mikroStockAmount: number;
  mikroCurrentAmount: number;
  differenceAmount: number;
  sourceDataWarning: boolean;
}

export interface MuhasebeZReportStageDto {
  status: string;
  reportCount: number;
  reportAmount: number;
  markedSentCount: number;
  journalCount: number;
  sentWithoutJournalCount: number;
  duplicateJournalCount: number;
}

export interface PosMikroMutabakatDto {
  date: string;
  generatedAtUtc: string;
  warehouseNo: number | null;
  summary: PosMikroMutabakatSummaryDto;
  items: PosMikroMutabakatItemDto[];
}

export interface PosMikroMutabakatSummaryDto {
  sourceReceiptCount: number;
  sourceAmount: number;
  completeCount: number;
  missingCurrentCount: number;
  missingStockCount: number;
  falseTransferredCount: number;
  nullInvoiceNoCount: number;
  duplicateInvoiceNoCount: number;
  receiptCollisionCount: number;
  saleCount: number;
  openAccountCount: number;
  refundCount: number;
  uuidMatchedCount: number;
  invoiceCandidateCount: number;
  ackMissingCount: number;
  partialTargetCount: number;
  seriesMismatchCount: number;
}

export interface PosMikroMutabakatItemDto {
  sourceId: number;
  businessDate: string;
  warehouseNo: number;
  warehouseName: string;
  cashRegisterNo: string;
  deviceSerialNo: string;
  receiptNumber: string;
  invoiceNo: string;
  sourceUuid: string;
  sourceAmount: number;
  sourceMarkedTransferred: boolean;
  mikroCurrentDocumentCount: number;
  mikroCurrentAmount: number;
  hasMikroStockMovement: boolean;
  status: string;
  issues: string[];
  receivedAt: string | null;
  sourceKey: string;
  sourceKind: 'Sale' | 'OpenAccount' | 'Refund';
  originalSaleUuid: string;
  expectedSeries: string;
  actualSeries: string;
  matchMethod: 'Uuid' | 'InvoiceCandidate' | 'None';
  sourceLineCount: number;
  mikroStockMovementCount: number;
  sourceCreatedAt: string | null;
  warehouseCodeConflict: boolean;
}

export interface ZRaporYevmiyeMutabakatDto {
  date: string;
  generatedAtUtc: string;
  warehouseNo: number | null;
  summary: ZRaporYevmiyeMutabakatSummaryDto;
  items: ZRaporYevmiyeMutabakatItemDto[];
}

export interface ZRaporYevmiyeMutabakatSummaryDto {
  reportCount: number;
  reportAmount: number;
  waitingCount: number;
  warningCount: number;
  criticalCount: number;
  sentWithoutJournalCount: number;
  duplicateJournalCount: number;
}

export interface ZRaporYevmiyeMutabakatItemDto {
  totalId: number;
  businessDate: string;
  warehouseNo: number;
  warehouseName: string;
  cashRegisterNo: string;
  zNo: number;
  billNo: number;
  reportAmount: number;
  isSent: boolean;
  journalDocumentCount: number;
  journalDebitTotal: number;
  journalCreditTotal: number;
  status: string;
  issues: string[];
}

export interface MuhasebeIzlemeAralikHttpRequest {
  startDate: string;
  endDate: string;
  warehouseNo?: number | null;
}

export interface YevmiyeDetayHttpRequest {
  date: string;
  slipNo?: number | null;
  warehouseNo?: number | null;
  zNo?: number | null;
}

export interface DonemAnaliziDto {
  isComplete?: boolean;
  startDate: string;
  endDate: string;
  generatedAtUtc: string;
  warehouseNo: number | null;
  warnings: string[];
  summary: DonemAnaliziSummaryDto;
  dailyTrend: DonemGunlukTrendItemDto[];
  warehouseScores: DonemSubeSaglikItemDto[];
  heatmap: DonemIsiHaritasiRowDto[];
  closeChecklist: DonemKapanisKontrolItemDto[];
}

export interface DonemAnaliziSummaryDto {
  dayCount: number;
  warehouseCount: number;
  totalSalesAmount: number;
  totalZReportAmount: number;
  totalJournalDebit: number;
  averageHealthScore: number;
  completedCellCount: number;
  warningCellCount: number;
  criticalCellCount: number;
  checklistReadyCount: number;
  checklistTotalCount: number;
}

export interface DonemGunlukTrendItemDto {
  date: string;
  salesAmount: number;
  zReportAmount: number;
  journalDebitAmount: number;
  zReportCount: number;
  journalCount: number;
  completedWarehouseCount: number;
  warningWarehouseCount: number;
  criticalWarehouseCount: number;
}

export interface DonemSubeSaglikItemDto {
  warehouseNo: number;
  warehouseName: string;
  healthScore: number;
  status: string;
  totalSalesAmount: number;
  totalZReportAmount: number;
  completedDays: number;
  warningDays: number;
  criticalDays: number;
  missingJournalDays: number;
  topIssue: string;
}

export interface DonemIsiHaritasiRowDto {
  warehouseNo: number;
  warehouseName: string;
  healthScore: number;
  cells: DonemIsiHaritasiCellDto[];
}

export interface DonemIsiHaritasiCellDto {
  date: string;
  status: string;
  zReportCount: number;
  journalCount: number;
  zReportAmount: number;
  issueSummary: string;
}

export interface DonemKapanisKontrolItemDto {
  code: string;
  title: string;
  category: string;
  status: string;
  passedCount: number;
  issueCount: number;
  impactAmount: number;
  summary: string;
  targetTab: string;
}

export interface TahsilatBankaMutabakatDto {
  isComplete?: boolean;
  startDate: string;
  endDate: string;
  generatedAtUtc: string;
  warehouseNo: number | null;
  warnings: string[];
  summary: TahsilatBankaSummaryDto;
  bankPosRows: BankaPosHavuzRowDto[];
  cashRows: NakitKasaHavuzRowDto[];
  mealAndMarketplaceRows: YemekPazaryeriHavuzRowDto[];
}

export interface TahsilatBankaSummaryDto {
  bankPosZReportTotal: number;
  bankPosSummaryTotal: number;
  bankPosDifference: number;
  bankAccounting108Total: number;
  bankAccounting102Total: number;
  bankCommission780Total: number;
  cashZReportTotal: number;
  cashOutflowSummaryTotal: number;
  cashAccounting100Net: number;
  cashDifference: number;
  mealCardSummaryTotal: number;
  marketplaceSummaryTotal: number;
  mealAndMarketplaceAccounting120Total: number;
  issueCount: number;
}

export interface BankaPosHavuzRowDto {
  bankName: string;
  paymentTypeNo: number | null;
  accountCode: string;
  valorDays: number;
  zReportAmount: number;
  cashSummaryAmount: number;
  differenceAmount: number;
  expectedSettlementDate: string;
  status: string;
  issue: string;
}

export interface NakitKasaHavuzRowDto {
  warehouseNo: number;
  warehouseName: string;
  zReportCashTotal: number;
  cashSummaryOutflowTotal: number;
  expectedNetCash: number;
  accounting100Debit: number;
  accounting100Credit: number;
  differenceAmount: number;
  status: string;
  issue: string;
}

export interface YemekPazaryeriHavuzRowDto {
  poolType: string;
  paymentTypeNo: number;
  paymentName: string;
  accountCode: string;
  summaryRowCount: number;
  summaryAmount: number;
  mikroCurrentAmount: number;
  differenceAmount: number;
  status: string;
  issue: string;
}

export interface KdvMatrahMutabakatDto {
  isComplete?: boolean;
  startDate: string;
  endDate: string;
  generatedAtUtc: string;
  warehouseNo: number | null;
  warnings: string[];
  summary: KdvMatrahSummaryDto;
  rateComparisons: KdvOranKarsilastirmaRowDto[];
  subAccounts: KdvAltHesapRowDto[];
}

export interface KdvMatrahSummaryDto {
  zReportNetTotal: number;
  zReportTaxTotal: number;
  mikroStockNetTotal: number;
  mikroStockTaxTotal: number;
  journal600Total: number;
  journal391Total: number;
  journal191Total: number;
  netKdvPayable: number;
  maxTaxDifference: number;
  fragmentedSubAccountCount: number;
  anomalyCount: number;
}

export interface KdvOranKarsilastirmaRowDto {
  taxRate: number;
  zReportNetAmount: number;
  zReportTaxAmount: number;
  mikroStockNetAmount: number;
  mikroStockTaxAmount: number;
  journal600Amount: number;
  journal391Amount: number;
  expectedJournal391Amount: number;
  zToMikroTaxDiff: number;
  mikroToJournalTaxDiff: number;
  matrahTo391Diff: number;
  status: string;
  issue: string;
}

export interface KdvAltHesapRowDto {
  accountCode: string;
  groupType: string;
  lineCount: number;
  debitTotal: number;
  creditTotal: number;
  netAmount: number;
  isNonStandardCode: boolean;
  note: string;
}

export interface EBelgeButunlukDto {
  isComplete?: boolean;
  startDate: string;
  endDate: string;
  generatedAtUtc: string;
  warehouseNo: number | null;
  warnings: string[];
  summary: EBelgeButunlukSummaryDto;
  inboxIssues: EBelgeGelenFaturaIssueDto[];
  inboxItems: EBelgeGelenFaturaItemDto[];
  outgoingIssues: EBelgeGidenFaturaIssueDto[];
  eDespatchIssues: EBelgeIrsaliyeIssueDto[];
}

export interface EBelgeButunlukSummaryDto {
  inboxTotalCount: number;
  inboxMatchedCount: number;
  inboxMatchedTotalAmount: number;
  inboxMissingInMikroCount: number;
  inboxAmountMismatchCount: number;
  inboxMissingTotalAmount: number;
  outgoingEInvoiceCount: number;
  outgoingMissingUuidCount: number;
  eDespatchPendingCount: number;
  eDespatchUnknownCount: number;
  eDespatchNeedsReviewCount: number;
  mikroEmptyDespatchNoCount: number;
}

export interface EBelgeGelenFaturaIssueDto {
  invoiceId: string;
  uuid: string;
  invoiceDate: string | null;
  customerTitle: string;
  customerVkn: string;
  uyumsoftTotal: number;
  mikroTotal: number;
  status: string;
  issue: string;
}

export interface EBelgeGelenFaturaItemDto {
  invoiceId: string;
  uuid: string;
  invoiceDate: string | null;
  customerTitle: string;
  customerVkn: string;
  uyumsoftTotal: number;
  mikroTotal: number;
  differenceAmount: number;
  isProcessedInUyumsoft: boolean;
  hasMikroRecord: boolean;
  mikroDocumentNo: string;
  mikroDocumentDate: string | null;
  matchCategory: string;
  status: string;
  issue: string;
}

export interface EBelgeGidenFaturaIssueDto {
  invoiceDate: string;
  documentSerie: string;
  documentOrderNo: number;
  documentNo: string;
  customerCode: string;
  amount: number;
  uuid: string;
  status: string;
  issue: string;
}

export interface EBelgeIrsaliyeIssueDto {
  documentKey: string;
  documentNo: string;
  uuid: string;
  submissionStatus: string;
  attemptCount: number;
  createdAtUtc: string | null;
  lastError: string;
  status: string;
  source: string;
}

export interface YevmiyeSaglikDto {
  isComplete?: boolean;
  startDate: string;
  endDate: string;
  generatedAtUtc: string;
  warehouseNo: number | null;
  warnings: string[];
  summary: YevmiyeSaglikSummaryDto;
  slipAnomalies: YevmiyeFisAnomaliRowDto[];
  reverseBalances: MizanTersBakiyeRowDto[];
}

export interface YevmiyeSaglikSummaryDto {
  totalSlipCount: number;
  totalLineCount: number;
  totalDebit: number;
  totalCredit: number;
  unbalancedSlipCount: number;
  zeroOrEmptySlipCount: number;
  duplicateReferenceCount: number;
  reverseBalanceAccountCount: number;
  lateModifiedSlipCount: number;
}

export interface YevmiyeFisAnomaliRowDto {
  slipDate: string;
  slipNo: number;
  warehouseNo: number | null;
  referenceNo: string;
  anomalyType: string;
  lineCount: number;
  debitTotal: number;
  creditTotal: number;
  difference: number;
  lastUpdatedAt: string | null;
  status: string;
  issue: string;
}

export interface MizanTersBakiyeRowDto {
  accountCode: string;
  accountGroup: string;
  periodDebit: number;
  periodCredit: number;
  netBalance: number;
  status: string;
  issue: string;
}

export interface YevmiyeFisDetayDto {
  date: string;
  slipNo: number | null;
  warehouseNo: number | null;
  zNo: number | null;
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
  lines: YevmiyeFisSatirDto[];
}

export interface YevmiyeFisSatirDto {
  slipDate: string;
  slipNo: number;
  lineIndex: number;
  accountCode: string;
  responsibilityCenter: string;
  documentNo: string;
  commercialDocOrderNo: number;
  description: string;
  debit: number;
  credit: number;
  lastUpdatedAt: string | null;
}

export interface StokLojistikEtkisiDto {
  isComplete?: boolean;
  startDate: string;
  endDate: string;
  generatedAtUtc: string;
  warehouseNo: number | null;
  warnings: string[];
  summary: StokLojistikSummaryDto;
  inTransitItems: YoldakiSevkRowDto[];
  receivingAndReturnItems: MalKabulIadeEtkiRowDto[];
  axataIssues: AxataSenkronAnomaliRowDto[];
}

export interface StokLojistikSummaryDto {
  inTransitDocumentCount: number;
  delayedInTransitCount: number;
  inTransitTotalAmount: number;
  uninvoicedReceivingCount: number;
  uninvoicedReceivingAmount: number;
  openCompanyReturnCount: number;
  openCompanyReturnAmount: number;
  axataFailedCount: number;
  totalFinancialExposure: number;
}

export interface YoldakiSevkRowDto {
  documentDate: string;
  documentSerie: string;
  documentOrderNo: number;
  sourceWarehouseNo: number;
  sourceWarehouseName: string;
  daysInTransit: number;
  lineCount: number;
  totalAmount: number;
  status: string;
  issue: string;
}

export interface MalKabulIadeEtkiRowDto {
  movementKind: string;
  documentDate: string;
  documentSerie: string;
  documentOrderNo: number;
  warehouseNo: number;
  warehouseName: string;
  customerCode: string;
  lineCount: number;
  totalAmount: number;
  status: string;
  issue: string;
}

export interface AxataSenkronAnomaliRowDto {
  taskCode: string;
  documentKey: string;
  failureCount: number;
  firstFailedAtUtc: string | null;
  lastFailedAtUtc: string | null;
  lastError: string;
  status: string;
}
