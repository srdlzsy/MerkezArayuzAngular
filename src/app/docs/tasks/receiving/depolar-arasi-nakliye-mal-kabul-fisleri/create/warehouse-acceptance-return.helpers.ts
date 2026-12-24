import { Validators, type ValidatorFn } from '@angular/forms';
import type { IFurpaWarehouseReceiptAcceptanceRequestApiDto, IFurpaWarehouseReceiptAcceptanceResponseApiDto, IFurpaWarehouseReceiptDetailApiDto } from '@interfaces';

export function warehouseAcceptanceReferenceMatches(receipt: IFurpaWarehouseReceiptDetailApiDto, serie: string, orderNo: number | null, warehouseNo: number | undefined): boolean {
  return !!warehouseNo && receipt.header.targetWarehouseNo === warehouseNo && receipt.header.documentSerie.trim().toLocaleUpperCase('tr-TR') === serie.trim().toLocaleUpperCase('tr-TR') &&
    orderNo !== null && Number.isInteger(orderNo) && receipt.header.documentOrderNo === orderNo;
}

export function warehouseAcceptanceQuantityValidators(shipped: number, autoReturn: boolean): ValidatorFn[] {
  return [Validators.required, Validators.min(0),
    control => control.value === null || typeof control.value === 'number' && Number.isFinite(control.value) ? null : { finite: true },
    ...(autoReturn ? [Validators.max(shipped)] : [])];
}

export function warehouseAcceptanceNeedsRetry(result: IFurpaWarehouseReceiptAcceptanceResponseApiDto, request: IFurpaWarehouseReceiptAcceptanceRequestApiDto, hadMissing: boolean): boolean {
  if (result.differenceReturn?.status === 'pending' || result.differenceResolutionStatus === 'return-pending') return true;
  return request.createDifferenceReturn === true && hadMissing && result.differenceReturn?.status !== 'completed' && result.differenceResolutionStatus !== 'return-created';
}

export function sameWarehouseAcceptanceSource(original: IFurpaWarehouseReceiptDetailApiDto, current: IFurpaWarehouseReceiptDetailApiDto): boolean {
  if (original.header.isReturn !== current.header.isReturn || original.header.sourceWarehouseNo !== current.header.sourceWarehouseNo || original.items.length !== current.items.length) return false;
  const source = new Map(original.items.map(item => [item.movementGuid, item]));
  return source.size === current.items.length && current.items.every(item => {
    const previous = source.get(item.movementGuid);
    return previous && previous.stockCode === item.stockCode && previous.quantity === item.quantity && previous.unitPointer === item.unitPointer &&
      previous.unitName === item.unitName && previous.partyCode === item.partyCode && previous.lotNo === item.lotNo;
  });
}

export function pendingWarehouseAcceptanceMatches(request: IFurpaWarehouseReceiptAcceptanceRequestApiDto, receipt: IFurpaWarehouseReceiptDetailApiDto, quantities: readonly { movementGuid: string; receivedQuantity: number | null }[]): boolean {
  if (request.warehouseNo !== receipt.header.targetWarehouseNo || request.createDifferenceReturn !== !receipt.header.isReturn || request.lines.length !== receipt.items.length || quantities.length !== receipt.items.length) return false;
  const source = new Map(receipt.items.map(item => [item.movementGuid, item]));
  const entered = new Map(quantities.map(item => [item.movementGuid, item.receivedQuantity]));
  return new Set(request.lines.map(item => item.movementGuid)).size === source.size && request.lines.every(item => {
    const original = source.get(item.movementGuid);
    return original && entered.get(item.movementGuid) === item.receivedQuantity && Number.isFinite(item.receivedQuantity) && item.receivedQuantity >= 0 &&
      (receipt.header.isReturn || item.receivedQuantity <= original.quantity);
  });
}
