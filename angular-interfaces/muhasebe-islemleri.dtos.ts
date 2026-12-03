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
