import type { IFurpaProductSearchItemApiDto } from '@interfaces';

const WAREHOUSE_DECISION_CODES = new Set([
  'COMPANY_RECEIVING_SOURCE_WAREHOUSE_REQUIRED',
  'COMPANY_RECEIVING_ZERO_ACCEPTANCE_REQUIRED'
]);

export function companyReceivingProductTypeLabel(product: IFurpaProductSearchItemApiDto): string {
  return isCompanyReceivingWarehouseProduct(product) ? 'Depo urunu' : 'Firma urunu';
}

export function companyReceivingProductSourceDetails(product: IFurpaProductSearchItemApiDto): string[] {
  const details: string[] = [];
  const warehouses = product.sourceWarehouses ?? [];

  if (warehouses.length > 0) {
    details.push(`Kaynak: ${warehouses.map((item) => `${item.warehouseName} (${item.warehouseNo})`).join(', ')}`);
  }

  if (product.hasPurchaseRequirement === true) {
    details.push('Firma tedarik baglantisi mevcut');
  }

  return details;
}

export function hasCompanyReceivingOperationWarning(product: IFurpaProductSearchItemApiDto): boolean {
  const decision = product.operationDecision?.trim() ?? '';
  const code = normalize(product.operationDecisionCode);
  return decision.length > 0 && product.isUsableInOperation !== false &&
    code !== 'COMPANY_RECEIVING_ZERO_ACCEPTANCE_REQUIRED';
}

function isCompanyReceivingWarehouseProduct(product: IFurpaProductSearchItemApiDto): boolean {
  const decisionCode = normalize(product.operationDecisionCode);
  const procurementType = normalize(product.procurementType);

  return WAREHOUSE_DECISION_CODES.has(decisionCode) ||
    (product.sourceWarehouses?.length ?? 0) > 0 ||
    procurementType === 'WAREHOUSE' ||
    procurementType === 'MIXED';
}

function normalize(value: string | null | undefined): string {
  return value?.trim().toUpperCase() ?? '';
}
