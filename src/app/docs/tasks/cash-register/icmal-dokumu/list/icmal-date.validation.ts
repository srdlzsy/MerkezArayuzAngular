import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const CASH_SUMMARY_MIN_DATE = '1753-01-01';

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidCashSummaryDate(value: string, maximumDate: string): boolean {
  const normalized = value.trim();
  const match = ISO_DATE_PATTERN.exec(normalized);
  if (!match || normalized < CASH_SUMMARY_MIN_DATE || normalized > maximumDate) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function cashSummaryDateValidator(maximumDate: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = typeof control.value === 'string' ? control.value : '';
    if (!value.trim()) {
      return null;
    }

    return isValidCashSummaryDate(value, maximumDate)
      ? null
      : { cashSummaryDate: true };
  };
}
