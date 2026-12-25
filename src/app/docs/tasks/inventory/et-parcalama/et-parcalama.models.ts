export type MeatBreakdownLineCategory = 'MainMeat' | 'ByProduct';

export interface MeatBreakdownTemplateLineDto {
  outputStockCode: string;
  outputStockName: string;
  lineCategory: MeatBreakdownLineCategory | string;
  expectedRatioPercent: number | null;
  currentSalesPrice: number;
  sortOrder: number;
  isActive: boolean;
}

export interface MeatBreakdownTemplateDto {
  templateId: string;
  name: string;
  sourceStockCode: string;
  sourceStockName: string;
  minExpectedYieldPercent: number;
  maxExpectedYieldPercent: number;
  isActive: boolean;
  notes: string | null;
  sourceStockOnHandKg: number | null;
  latestPurchaseUnitCost: number | null;
  latestPurchaseDate: string | null;
  lines: MeatBreakdownTemplateLineDto[];
}

export interface SaveMeatBreakdownTemplateLineRequest {
  outputStockCode: string;
  lineCategory: MeatBreakdownLineCategory | string;
  expectedRatioPercent: number | null;
  sortOrder: number;
  isActive: boolean;
}

export interface SaveMeatBreakdownTemplateRequest {
  templateId?: string | null;
  name: string;
  sourceStockCode: string;
  minExpectedYieldPercent: number;
  maxExpectedYieldPercent: number;
  isActive: boolean;
  notes?: string | null;
  lines: SaveMeatBreakdownTemplateLineRequest[];
}

export interface MeatBreakdownSourceSummaryDto {
  warehouseNo: number;
  warehouseName: string;
  sourceStockCode: string;
  sourceStockName: string;
  stockOnHandKg: number;
  latestPurchaseUnitCost: number;
  latestPurchaseDate: string | null;
  costSource: string;
  template: MeatBreakdownTemplateDto | null;
}

export interface MeatBreakdownInputLineRequest {
  outputStockCode: string;
  quantityKg: number;
  lineCategory?: string | null;
  salesUnitPriceOverride?: number | null;
}

export interface MeatBreakdownPreviewRequest {
  warehouseNo?: number | null;
  sourceStockCode: string;
  sourceQuantityKg: number;
  sourceUnitCostOverride?: number | null;
  outputLines: MeatBreakdownInputLineRequest[];
}

export interface CreateMeatBreakdownRequest {
  warehouseNo?: number | null;
  movementDate?: string | null;
  documentDate?: string | null;
  documentNo?: string | null;
  description?: string | null;
  sourceStockCode: string;
  sourceQuantityKg: number;
  sourceUnitCostOverride?: number | null;
  outputLines: MeatBreakdownInputLineRequest[];
  clientRequestId?: string | null;
  forceCreateNew?: boolean;
}

export interface MeatBreakdownPreviewLineDto {
  outputStockCode: string;
  outputStockName: string;
  lineCategory: string;
  quantityKg: number;
  ratioPercent: number;
  salesUnitPrice: number;
  salesTotalValue: number;
  costSharePercent: number;
  allocatedUnitCost: number;
  allocatedTotalCost: number;
}

export interface MeatBreakdownPreviewDto {
  warehouseNo: number;
  warehouseName: string;
  sourceStockCode: string;
  sourceStockName: string;
  sourceStockOnHandKg: number;
  sourceQuantityKg: number;
  sourceUnitCost: number;
  costSource: string;
  allocationMethod: string;
  sourceTotalCost: number;
  totalOutputKg: number;
  mainMeatOutputKg: number;
  byProductOutputKg: number;
  cuttingLossKg: number;
  yieldPercent: number;
  mainMeatYieldPercent: number;
  byProductYieldPercent: number;
  cuttingLossPercent: number;
  totalSalesValue: number;
  estimatedGrossProfit: number;
  estimatedGrossMarginPercent: number;
  minExpectedYieldPercent: number;
  isLowYieldWarning: boolean;
  requiresDescriptionForLowYield: boolean;
  isInsufficientStockWarning: boolean;
  lines: MeatBreakdownPreviewLineDto[];
}

export interface MeatBreakdownDocumentLineDto {
  lineNo: number;
  outputStockCode: string;
  outputStockName: string;
  lineCategory: string;
  quantityKg: number;
  ratioPercent: number;
  allocatedUnitCost: number;
  allocatedTotalCost: number;
  description: string;
}

export interface MeatBreakdownDocumentDetailDto {
  documentSerie: string;
  documentOrderNo: number;
  warehouseNo: number;
  warehouseName: string;
  movementDate: string;
  documentDate: string;
  documentNo: string;
  description: string;
  sourceStockCode: string;
  sourceStockName: string;
  sourceQuantityKg: number;
  sourceUnitCost: number;
  sourceTotalCost: number;
  totalOutputKg: number;
  mainMeatOutputKg: number;
  byProductOutputKg: number;
  cuttingLossKg: number;
  yieldPercent: number;
  mainMeatYieldPercent: number;
  byProductYieldPercent: number;
  cuttingLossPercent: number;
  isLowYieldWarning: boolean;
  writeConnectionName: string;
  lines: MeatBreakdownDocumentLineDto[];
}

export interface MeatBreakdownListItemDto {
  documentSerie: string;
  documentOrderNo: number;
  warehouseNo: number;
  warehouseName: string;
  movementDate: string;
  documentNo: string;
  description: string;
  sourceStockCode: string;
  sourceStockName: string;
  sourceQuantityKg: number;
  sourceUnitCost: number;
  sourceTotalCost: number;
  totalOutputKg: number;
  mainMeatOutputKg: number;
  byProductOutputKg: number;
  cuttingLossKg: number;
  yieldPercent: number;
  mainMeatYieldPercent: number;
  cuttingLossPercent: number;
  outputLineCount: number;
  isLowYieldWarning: boolean;
}

export interface MeatBreakdownWarehouseYieldSummaryDto {
  warehouseNo: number;
  warehouseName: string;
  documentCount: number;
  totalSourceKg: number;
  totalOutputKg: number;
  mainMeatOutputKg: number;
  byProductOutputKg: number;
  totalCuttingLossKg: number;
  averageYieldPercent: number;
  averageMainMeatYieldPercent: number;
  averageCuttingLossPercent: number;
  totalSourceCost: number;
  lowYieldCount: number;
}

export interface MeatBreakdownSourceYieldSummaryDto {
  sourceStockCode: string;
  sourceStockName: string;
  documentCount: number;
  totalSourceKg: number;
  totalOutputKg: number;
  totalCuttingLossKg: number;
  averageYieldPercent: number;
  averageCuttingLossPercent: number;
  totalSourceCost: number;
}

export interface MeatBreakdownReportDto {
  startDate: string;
  endDate: string;
  warehouseNo: number | null;
  totalDocumentCount: number;
  totalSourceKg: number;
  totalOutputKg: number;
  totalMainMeatOutputKg: number;
  totalByProductOutputKg: number;
  totalCuttingLossKg: number;
  overallYieldPercent: number;
  overallMainMeatYieldPercent: number;
  overallCuttingLossPercent: number;
  totalSourceCost: number;
  lowYieldDocumentCount: number;
  byWarehouse: MeatBreakdownWarehouseYieldSummaryDto[];
  bySourceStock: MeatBreakdownSourceYieldSummaryDto[];
  items: MeatBreakdownListItemDto[];
}
