export interface CashSummaryReportNo {
  zReportNo: number;
  reportNo?: string;
}

export function isPavCashRegister(cashRegisterNo: string | null | undefined): boolean {
  return cashRegisterNo?.trim().toUpperCase().startsWith('PAV') === true;
}

export function resolveCashSummaryReportNo(
  value: string | number | null | undefined,
  isPav: boolean,
  options: { allowLegacyZero?: boolean } = {}
): CashSummaryReportNo | null {
  const reportNo = String(value ?? '').trim();
  const numericValue = /^\d+$/.test(reportNo) ? Number(reportNo) : Number.NaN;
  const isInt32 = Number.isInteger(numericValue)
    && numericValue >= -2147483648 && numericValue <= 2147483647;

  if (isPav) {
    return /^[A-Za-z0-9._/-]{1,40}$/.test(reportNo)
      ? { zReportNo: isInt32 ? numericValue : 0, reportNo }
      : null;
  }

  return isInt32 && numericValue >= (options.allowLegacyZero ? 0 : 1)
    ? { zReportNo: numericValue } : null;
}
