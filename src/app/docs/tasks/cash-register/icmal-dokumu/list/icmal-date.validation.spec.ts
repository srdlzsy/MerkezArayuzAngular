import { FormControl } from '@angular/forms';

import {
  CASH_SUMMARY_MIN_DATE,
  cashSummaryDateValidator,
  isValidCashSummaryDate
} from './icmal-date.validation';

describe('icmal date validation', () => {
  const maximumDate = '2026-12-14';

  it('rejects years before the SQL datetime minimum', () => {
    expect(isValidCashSummaryDate('0026-12-03', maximumDate)).toBeFalse();
    expect(isValidCashSummaryDate('1752-12-31', maximumDate)).toBeFalse();
  });

  it('rejects invalid calendar and future dates', () => {
    expect(isValidCashSummaryDate('2026-02-30', maximumDate)).toBeFalse();
    expect(isValidCashSummaryDate('2026-12-15', maximumDate)).toBeFalse();
  });

  it('accepts the supported boundary and normal dates', () => {
    expect(isValidCashSummaryDate(CASH_SUMMARY_MIN_DATE, maximumDate)).toBeTrue();
    expect(isValidCashSummaryDate('2026-12-03', maximumDate)).toBeTrue();
  });

  it('returns a reactive form validation error for invalid dates', () => {
    const control = new FormControl('0026-12-03', {
      nonNullable: true,
      validators: [cashSummaryDateValidator(maximumDate)]
    });

    expect(control.hasError('cashSummaryDate')).toBeTrue();
  });
});
