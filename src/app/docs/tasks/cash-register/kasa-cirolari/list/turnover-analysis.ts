import type { CashTurnoverOverviewBranchDto as Branch, CashTurnoverOverviewDto } from '@interfaces';

export const NO_REGION = 'Bölge tanımsız';
export type BranchStatus = 'all' | 'missing' | 'complete' | 'gap';

export interface BranchFilters {
  region: string;
  search: string;
  status: BranchStatus;
  minimum: number | null;
  maximum: number | null;
}

export const DEFAULT_FILTERS: BranchFilters = {
  region: '', search: '', status: 'all', minimum: null, maximum: null
};

export function branchRegion(row: Branch): string {
  return row.region?.trim().toLocaleUpperCase('tr-TR') || NO_REGION;
}

export function grossSales(row: Branch): number {
  return row.grossSalesTotal ?? row.overallTotal;
}

export function comparison(row: Branch): number {
  return row.comparisonTotal ?? row.collectionTotal ?? row.overallTotal;
}

function searchKey(value: string): string {
  return value.trim().toLocaleLowerCase('tr-TR').replaceAll('ı', 'i')
    .normalize('NFD').replace(/\p{M}/gu, '');
}

const cents = (amount: number) => Math.round(amount * 100);

export function filterBranches(rows: readonly Branch[], filters: BranchFilters): Branch[] {
  const query = searchKey(filters.search);
  return rows.filter(row => {
    if (filters.region && branchRegion(row) !== filters.region) return false;
    if (query && !searchKey(`${row.branchNo} ${row.branchName}`).includes(query)) return false;
    const sales = grossSales(row);
    if (filters.minimum !== null && sales < filters.minimum) return false;
    if (filters.maximum !== null && sales > filters.maximum) return false;
    switch (filters.status) {
      case 'missing': return !!row.paymentDataMissing;
      case 'complete': return row.paymentDataMissing === false;
      case 'gap': return cents(sales) !== cents(comparison(row));
      default: return true;
    }
  });
}

// API önce şube bazında kuruşa yuvarlıyor. Ortalama sepet müşteri sayısına göre ağırlıklıdır.
export function summarizeBranches(rows: Branch[]): CashTurnoverOverviewDto {
  const money = (value: (row: Branch) => number) =>
    rows.reduce((total, row) => total + cents(value(row)), 0) / 100;
  const count = (value: (row: Branch) => number) =>
    rows.reduce((total, row) => total + value(row), 0);
  const customers = count(row => row.customerCount);
  const gross = money(grossSales);
  return {
    subeCirolari: rows,
    dailyTotal: gross,
    dailyGrossSalesTotal: gross,
    dailyCustomerCount: customers,
    averageBasketAmount: customers > 0 ? gross / customers : 0,
    dailyCashPayment: money(row => row.cashTotal),
    dailyCreditCardPayment: money(row => row.creditTotal),
    dailyGiftCardPayment: money(row => row.giftCardTotal),
    dailyCollectionTotal: money(row => row.collectionTotal ?? comparison(row)),
    dailyComparisonTotal: money(comparison),
    dailyFuturesSalesTotal: money(row => row.futuresSalesTotal),
    dailyFuturesSalesCount: count(row => row.futuresSalesCount),
    dailyExpenseNoteTotal: money(row => row.expenseNoteTotal),
    dailyExpenseNoteCount: count(row => row.expenseNoteCount),
    dailyFurparaCardCustomerCount: count(row => row.furparaCardCustomerCount),
    dailyDiscountCardCustomerCount: count(row => row.discountCardCustomerCount),
    dailyPaymentDataMissingBranchCount: count(row => row.paymentDataMissing ? 1 : 0)
  };
}

export function summarizeRegions(overview: CashTurnoverOverviewDto) {
  const groups = new Map<string, Branch[]>();
  for (const row of overview.subeCirolari) {
    const name = branchRegion(row);
    const group = groups.get(name) ?? [];
    group.push(row);
    groups.set(name, group);
  }
  return Array.from(groups, ([region, rows]) => {
    const totals = summarizeBranches(rows);
    return {
      region, branchCount: rows.length, ...totals,
      share: overview.dailyTotal ? totals.dailyTotal * 100 / overview.dailyTotal : null
    };
  }).sort((a, b) => b.dailyTotal - a.dailyTotal || a.region.localeCompare(b.region, 'tr', { numeric: true }));
}
