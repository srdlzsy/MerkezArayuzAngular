export type HomeWarehousePrioritySeverity = 'critical' | 'warning' | 'info' | 'healthy';

export interface HomeWarehousePrioritiesHttpRequest {
  date?: string | null;
  refresh?: boolean;
  startDate?: string | null;
  endDate?: string | null;
  warehouseNo?: number | null;
}

export interface HomePriorityMetricDto {
  code: string;
  label: string;
  value: number;
  severity: HomeWarehousePrioritySeverity | string;
  route: string | null;
}

export interface HomePriorityItemDto {
  code: string;
  severity: HomeWarehousePrioritySeverity | string;
  title: string;
  description: string;
  count: number;
  route: string;
}

export interface HomeQuickActionDto {
  code: string;
  label: string;
  route: string;
  permissionCode: string | null;
}

export interface HomeWarehousePrioritiesDto {
  date: string;
  startDate?: string;
  endDate?: string;
  isDateRange?: boolean;
  generatedAtUtc: string;
  fromCache?: boolean;
  snapshotAtUtc?: string | null;
  warnings?: string[];
  documentCodes?: string[];
  warehouseNo: number | null;
  warehouseName: string | null;
  overallStatus: HomeWarehousePrioritySeverity | string;
  headline: string;
  metrics: HomePriorityMetricDto[];
  priorities: HomePriorityItemDto[];
  quickActions: HomeQuickActionDto[];
}

export interface HomePriorityDocument {
  module: string;
  documentType: string;
  documentSerie: string;
  documentOrderNo: number;
  sourceWarehouseNo: number;
  targetWarehouseNo: number | null;
  documentDate: string;
  status: string;
  waitingDays: number;
  despatchAction?: 'send' | 'retry' | 'none' | null;
  flowKey?: string | null;
  flowId?: string | null;
}

export interface HomePriorityDocumentQuery extends HomeWarehousePrioritiesHttpRequest {
  priorityCode: string;
  page: number;
  pageSize: number;
}

export interface HomePriorityPage {
  priorityCode: string;
  page: number;
  pageSize: number;
  totalCount: number;
  generatedAtUtc: string;
  items: HomePriorityDocument[];
  warnings: string[];
}
