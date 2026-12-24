import type { CurrentUser } from '../../../../../core/auth/models/auth.models';
import type { IFurpaGoodsAcceptanceDifferenceApiDto } from '@interfaces';
import { canRetryWarehouseDifference, warehouseDifferenceReturnDocument, warehouseDifferenceStatus } from './warehouse-difference-return.helpers';

describe('warehouse difference return permissions and status', () => {
  const prefix = 'mal-kabul-islemleri.depo-mal-kabulleri';
  const user = (permissions: string[]): CurrentUser => ({ userId: 'user', username: 'user', ad: null, soyad: null, depoNo: 120, depoIsmi: '', roller: [], sorumluluklar: [], permissions, displayName: '' });
  const row = { differenceResolutionStatus: 'return-pending', isReturn: false, targetWarehouseNo: 120 } as IFurpaGoodsAcceptanceDifferenceApiDto;

  it('requires receiving update permission, not list, report or create permission', () => {
    for (const permission of [`${prefix}.list`, `${prefix}.create`, 'mal-kabul-islemleri.mal-kabul-farklari.list']) {
      expect(canRetryWarehouseDifference(user([permission]), row)).toBeFalse();
    }
    expect(canRetryWarehouseDifference(user([`${prefix}.update`]), row)).toBeTrue();
  });

  it('requires receiving all-warehouses for a foreign target, including source-scope reports', () => {
    const foreign = { ...row, targetWarehouseNo: 121 };
    expect(canRetryWarehouseDifference(user([`${prefix}.update`, 'mal-kabul-islemleri.mal-kabul-farklari.all-warehouses']), foreign)).toBeFalse();
    expect(canRetryWarehouseDifference(user([`${prefix}.update`, `${prefix}.all-warehouses`]), foreign)).toBeTrue();
    expect(canRetryWarehouseDifference(user([`${prefix}.all-warehouses`]), foreign)).toBeFalse();
  });

  it('offers recovery only for pending normal shipments', () => {
    const authorized = user([`${prefix}.update`]);
    expect(canRetryWarehouseDifference(authorized, { ...row, differenceResolutionStatus: 'return-created' })).toBeFalse();
    expect(canRetryWarehouseDifference(authorized, { ...row, differenceResolutionStatus: 'open' })).toBeFalse();
    expect(canRetryWarehouseDifference(authorized, { ...row, isReturn: true })).toBeFalse();
  });

  it('distinguishes closed, pending, open and unknown historical statuses', () => {
    expect(warehouseDifferenceStatus({ ...row, differenceResolutionStatus: 'return-created' })).toBe('İade Oluşturuldu');
    expect(warehouseDifferenceStatus(row)).toBe('İade Bekliyor');
    expect(warehouseDifferenceStatus({ ...row, differenceResolutionStatus: 'open' })).toBe('Açık');
    expect(warehouseDifferenceStatus({ ...row, differenceResolutionStatus: undefined })).toBe('Bilinmiyor');
    expect(warehouseDifferenceReturnDocument({ ...row, returnDocumentSerie: 'R120', returnDocumentOrderNo: 10 })).toBe('R120 / 10');
  });
});
