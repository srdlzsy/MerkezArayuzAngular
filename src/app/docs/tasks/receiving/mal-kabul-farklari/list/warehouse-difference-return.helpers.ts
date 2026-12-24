import type { IFurpaGoodsAcceptanceDifferenceApiDto } from '@interfaces';
import type { CurrentUser } from '../../../../../core/auth/models/auth.models';
import { currentUserHasPermission, getCurrentWarehouseNo } from '../../../core/admin-warehouse.helpers';

export function warehouseDifferenceStatus(row: IFurpaGoodsAcceptanceDifferenceApiDto): string {
  if (row.differenceResolutionStatus === 'return-created') return 'İade Oluşturuldu';
  if (row.differenceResolutionStatus === 'return-pending') return 'İade Bekliyor';
  return row.differenceResolutionStatus === 'open' ? 'Açık' : 'Bilinmiyor';
}

export function warehouseDifferenceReturnDocument(row: IFurpaGoodsAcceptanceDifferenceApiDto): string {
  return row.returnDocumentSerie?.trim() && row.returnDocumentOrderNo !== null && row.returnDocumentOrderNo !== undefined
    ? `${row.returnDocumentSerie} / ${row.returnDocumentOrderNo}` : '-';
}

export function canRetryWarehouseDifference(user: CurrentUser | null | undefined, row: IFurpaGoodsAcceptanceDifferenceApiDto): boolean {
  const prefix = 'mal-kabul-islemleri.depo-mal-kabulleri';
  return row.differenceResolutionStatus === 'return-pending' && !row.isReturn && Number.isInteger(row.targetWarehouseNo) && row.targetWarehouseNo > 0 &&
    currentUserHasPermission(user, `${prefix}.update`) &&
    (getCurrentWarehouseNo(user) === row.targetWarehouseNo || currentUserHasPermission(user, `${prefix}.all-warehouses`));
}
