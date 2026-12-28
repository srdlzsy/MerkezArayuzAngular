import { of, throwError } from 'rxjs';
import { IcmalEdit, saveIcmalChanges, validateIcmalEdit } from './icmal-edit';
import type { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';

describe('Icmal edit', () => {
  function cash(): IcmalEdit {
    return {
      header: { report: { zReportNo: 5 }, zTotalValue: 100, summaryDate: '2026-12-28' },
      details: [], banknotes: [], giftChecks: []
    };
  }

  function setup() {
    const header = jasmine.createSpy().and.returnValue(of({ zReportNo: 6 }));
    const details = jasmine.createSpy().and.returnValue(of({}));
    const banknotes = jasmine.createSpy().and.returnValue(of({}));
    const giftChecks = jasmine.createSpy().and.returnValue(of({}));
    const api = { updateCashSummaryHeader: header, updateCashSummaryDetails: details,
      updateCashSummaryBanknotes: banknotes, updateCashSummaryGiftChecks: giftChecks } as unknown as KasaIslemleriService;
    const saved = cash();
    const edit = cash();
    const save = () => saveIcmalChanges(api, 'F114.46', 2495, 114, saved, edit, () => {});
    return { saved, edit, save, header, details, banknotes, giftChecks };
  }

  it('changes a cash-only report without sending empty lists or resetting cash', () => {
    const s = setup();
    s.edit.header.report = { zReportNo: 6 };
    expect(validateIcmalEdit(s.saved, s.edit)).toBeNull();
    s.save().subscribe();
    expect(s.header).toHaveBeenCalledTimes(1);
    expect(s.details).not.toHaveBeenCalled();
    expect(s.banknotes).not.toHaveBeenCalled();
    expect(s.giftChecks).not.toHaveBeenCalled();
  });

  it('blocks implicit deletion of the final non-cash line before header save', () => {
    const s = setup();
    s.saved.details.push({ typeName: 'Kart', paymentTypeId: 3, accountCode: '', amount: 12,
      slipNumber: 1, terminalId: '', description: '' });
    expect(validateIcmalEdit(s.saved, s.edit)).toBeTruthy();
  });

  it('resumes after the last successful section and allows explicit removal of banknotes', () => {
    const s = setup();
    s.edit.header.zTotalValue = 50;
    s.saved.banknotes.push({ value: 10, quantity: 1, total: 10, banknoteType: 2 });
    s.banknotes.and.returnValue(throwError(() => new Error('failed')));
    const onError = jasmine.createSpy();
    s.save().subscribe({ error: onError });
    expect(onError).toHaveBeenCalled();
    s.banknotes.and.returnValue(of({}));
    s.save().subscribe();
    expect(s.header).toHaveBeenCalledTimes(1);
    expect(s.banknotes).toHaveBeenCalledTimes(2);
    expect(s.banknotes).toHaveBeenCalledWith('F114.46', 2495, { warehouseNo: 114, banknoteMovements: [] });
  });
});
