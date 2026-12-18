export type EtiketBasimTab = 'records' | 'form' | 'reports';
export type EtiketBasimReportTab = 'received' | 'comparison' | 'depot';
export type SortDirection = 'asc' | 'desc';
export type PermissionAction = 'list' | 'detail' | 'create' | 'update' | 'delete' | 'transfer';
export type DraftNumberKey = 'grossWeight' | 'caseTare' | 'caseCount' | 'palletTare';
export type RecordSortKey =
  | 'createdAt'
  | 'supplierName'
  | 'seriesAndNumber'
  | 'stockName'
  | 'grossWeight'
  | 'netReceivedWeight'
  | 'caseCount'
  | 'averageCaseWeight'
  | 'status';

export interface FeedbackState {
  tone: 'error' | 'info' | 'success';
  title: string;
  message: string;
}

export interface EtiketBasimDraft {
  supplierCode: string;
  supplierName: string;
  documentSeries: string;
  documentNo: string;
  stockCode: string;
  stockName: string;
  stockBarcode: string;
  grossWeight: number | null;
  caseTare: number | null;
  caseCount: number | null;
  palletTare: number | null;
  receivedBy: string;
  caseType: 'REHINLI' | 'REHINSIZ';
}

export interface SortColumn {
  key: RecordSortKey;
  label: string;
}

export function createEmptyDraft(): EtiketBasimDraft {
  return {
    supplierCode: '',
    supplierName: '',
    documentSeries: '',
    documentNo: '',
    stockCode: '',
    stockName: '',
    stockBarcode: '',
    grossWeight: null,
    caseTare: null,
    caseCount: 1,
    palletTare: 0,
    receivedBy: '',
    caseType: 'REHINLI'
  };
}
