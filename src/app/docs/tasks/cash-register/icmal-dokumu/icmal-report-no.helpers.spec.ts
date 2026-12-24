import { isPavCashRegister, resolveCashSummaryReportNo } from './icmal-report-no.helpers';

describe('cash summary report number', () => {
  it('recognizes PAV registers using the existing fiscal-number prefix', () => {
    expect(isPavCashRegister(' pav123 ')).toBeTrue();
    expect(isPavCashRegister('LEG123')).toBeFalse();
    expect(isPavCashRegister(null)).toBeFalse();
  });

  it('trims PAV identifiers while preserving case, letters, punctuation and leading zeros', () => {
    expect(resolveCashSummaryReportNo(' AbC-12/34_5.6 ', true)).toEqual({
      zReportNo: 0, reportNo: 'AbC-12/34_5.6'
    });
    expect(resolveCashSummaryReportNo('00042', true)).toEqual({ zReportNo: 42, reportNo: '00042' });
    expect(resolveCashSummaryReportNo('1e3', true)).toEqual({ zReportNo: 0, reportNo: '1e3' });
    expect(resolveCashSummaryReportNo('12.5', true)).toEqual({ zReportNo: 0, reportNo: '12.5' });
    expect(resolveCashSummaryReportNo('-123', true)).toEqual({ zReportNo: 0, reportNo: '-123' });
  });

  it('keeps numeric PAV values only when they fit int32', () => {
    for (const value of ['0', '1643', '2147483647']) {
      expect(resolveCashSummaryReportNo(value, true)).toEqual({ zReportNo: Number(value), reportNo: value });
    }
    for (const value of ['2147483648', '-2147483648', '-2147483649', '9999999999999999999999999999999999999999']) {
      expect(resolveCashSummaryReportNo(value, true)).toEqual({ zReportNo: 0, reportNo: value });
    }
  });

  it('rejects invalid PAV characters and lengths without rewriting the identifier', () => {
    for (const value of [null, '', ' ', 'A B', 'A+B', 'A\\B', '<A>', '\u0131cmal', 'A'.repeat(41)]) {
      expect(resolveCashSummaryReportNo(value, true)).withContext(String(value)).toBeNull();
    }
    expect(resolveCashSummaryReportNo('A'.repeat(40), true)?.reportNo).toBe('A'.repeat(40));
  });

  it('requires positive numeric int32 for legacy registers and omits reportNo', () => {
    expect(resolveCashSummaryReportNo(' 001643 ', false)).toEqual({ zReportNo: 1643 });
    for (const value of ['0', '-1', '1.5', '1e3', 'PAV123', '2147483648', '']) {
      expect(resolveCashSummaryReportNo(value, false)).withContext(value).toBeNull();
    }
  });

  it('allows legacy zero only when explicitly enabled for header edits', () => {
    expect(resolveCashSummaryReportNo('0', false)).toBeNull();
    expect(resolveCashSummaryReportNo('0', false, { allowLegacyZero: true })).toEqual({ zReportNo: 0 });
    expect(resolveCashSummaryReportNo('-1', false, { allowLegacyZero: true })).toBeNull();
    expect(resolveCashSummaryReportNo('', false, { allowLegacyZero: true })).toBeNull();
  });
});
