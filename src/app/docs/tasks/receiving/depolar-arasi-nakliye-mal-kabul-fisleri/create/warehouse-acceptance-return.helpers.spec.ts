import { FormControl } from '@angular/forms';
import type { IFurpaWarehouseReceiptAcceptanceResponseApiDto } from '@interfaces';
import { warehouseAcceptanceNeedsRetry, warehouseAcceptanceQuantityValidators } from './warehouse-acceptance-return.helpers';

describe('manual warehouse acceptance returns', () => {
  it('allows manual quantities including zero and rejects negative, excess and non-finite auto quantities', () => {
    const quantity = new FormControl<number | null>(10, warehouseAcceptanceQuantityValidators(10, true));
    for (const valid of [10, 8, 0]) { quantity.setValue(valid); expect(quantity.valid).toBeTrue(); }
    for (const invalid of [-1, 11, Infinity, NaN, null]) { quantity.setValue(invalid); expect(quantity.invalid).toBeTrue(); }
    const sourceReturn = new FormControl(11, warehouseAcceptanceQuantityValidators(10, false));
    expect(sourceReturn.valid).toBeTrue();
  });

  it('keeps pending or unproven automatic returns open and honors legacy no-return responses', () => {
    const request = { warehouseNo: 120, allowDiscrepancy: true, createDifferenceReturn: true, lines: [] };
    const response = (patch: Partial<IFurpaWarehouseReceiptAcceptanceResponseApiDto>) => patch as IFurpaWarehouseReceiptAcceptanceResponseApiDto;
    expect(warehouseAcceptanceNeedsRetry(response({ differenceResolutionStatus: 'return-pending' }), request, true)).toBeTrue();
    expect(warehouseAcceptanceNeedsRetry(response({ differenceReturn: { status: 'pending' }, differenceResolutionStatus: 'return-created' }), request, true)).toBeTrue();
    expect(warehouseAcceptanceNeedsRetry(response({ differenceResolutionStatus: 'open' }), request, true)).toBeTrue();
    expect(warehouseAcceptanceNeedsRetry(response({ differenceResolutionStatus: 'return-created' }), request, true)).toBeFalse();
    expect(warehouseAcceptanceNeedsRetry(response({ differenceResolutionStatus: 'not-required' }), request, false)).toBeFalse();
    expect(warehouseAcceptanceNeedsRetry(response({ differenceResolutionStatus: 'open' }), { ...request, createDifferenceReturn: false }, true)).toBeFalse();
  });
});
