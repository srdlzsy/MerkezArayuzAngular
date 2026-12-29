import type {
  CashTurnoverOverviewBranchDto as Branch,
  CashTurnoverOverviewDto,
  KasaCiroBranchDto,
  YeniKasaPaymentMethodItemDto
} from '@interfaces';

export const NO_REGION = 'Bölge tanımsız';
export type BranchStatus = 'all' | 'missing' | 'complete' | 'gap';
export type DatePresetKey =
  | 'today'
  | 'yesterday'
  | 'last7'
  | 'last30'
  | 'thisMonth'
  | 'lastMonth'
  | 'custom';
export type ComparisonMode = 'none' | 'previous' | 'lastWeek';
export type BranchFreshnessTone = 'live' | 'warning' | 'stale' | 'historical' | 'unknown';

export interface BranchFilters {
  region: string;
  search: string;
  status: BranchStatus;
  minimum: number | null;
  maximum: number | null;
}

export interface DateRangeSelection {
  startDate: string;
  endDate: string;
}

export interface ComparisonRange extends DateRangeSelection {
  label: string;
}

export interface MetricDelta {
  diff: number;
  percent: number | null;
  direction: 'up' | 'down' | 'flat';
}

export interface BranchDeltaSummary {
  sales: MetricDelta;
  customers: MetricDelta;
  basket: MetricDelta;
}

export interface PaymentDonutSegment {
  key: 'credit' | 'cash' | 'giftCard' | 'futures' | 'store' | 'other' | 'unknown';
  label: string;
  shortLabel: string;
  amount: number;
  share: number;
  color: string;
  strokeDasharray: string;
  strokeDashoffset: number;
}

export interface PaymentMethodBreakdownRow {
  key: string;
  code: string;
  name: string;
  categoryLabel: string;
  categoryKey: string;
  color: string;
  amount: number;
  collectionAmount: number;
  receiptCount: number;
  lineCount: number;
  share: number;
  isKnown: boolean;
}

export interface MissingBranchItem {
  branchNo: number;
  branchName: string;
  region: string;
  reason: 'no-data' | 'zero-sales';
}

export interface BranchFreshnessInfo {
  tone: BranchFreshnessTone;
  timeText: string;
  helperText: string;
  minutesAgo: number | null;
}

export interface TurnoverInsight {
  key: string;
  tone: 'teal' | 'blue' | 'violet' | 'amber' | 'danger';
  kicker: string;
  title: string;
  metric: string;
  helper: string;
  branchNo?: number;
  targetTab?: 'branches' | 'alerts' | 'shifts' | 'pos';
}

export interface BranchPaymentMix {
  cashPercent: number;
  creditPercent: number;
  giftPercent: number;
  futuresPercent: number;
  otherPercent: number;
}

export const DEFAULT_FILTERS: BranchFilters = {
  region: '',
  search: '',
  status: 'all',
  minimum: null,
  maximum: null
};

export const DONUT_RADIUS = 56;
export const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

export function branchRegion(row: Pick<Branch, 'region'>): string {
  return row.region?.trim().toLocaleUpperCase('tr-TR') || NO_REGION;
}

export function grossSales(row: Branch): number {
  return row.grossSalesTotal ?? row.overallTotal;
}

export function comparison(row: Branch): number {
  return row.comparisonTotal ?? row.collectionTotal ?? row.overallTotal;
}

export function salesGap(row: Branch): number {
  return Math.round((grossSales(row) - comparison(row)) * 100) / 100;
}

export function hasSalesGap(row: Branch): boolean {
  return cents(grossSales(row)) !== cents(comparison(row)) || !!row.receiptGaps?.length;
}

function searchKey(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replaceAll('ı', 'i')
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

const cents = (amount: number) => Math.round(amount * 100);

// Önceki API sürümlerinde ek kategoriler yalnız paymentMethods içinde bulunur.
export function withPaymentTotals(row: Branch): Branch {
  const extra = (category: string) => (row.paymentMethods ?? [])
    .filter(m => m.category === category)
    .reduce((sum, m) => sum + cents(m.collectionAmount ?? m.amount), 0) / 100;
  return {
    ...row,
    storeCardTotal: row.storeCardTotal ?? extra('StoreCard'),
    otherPaymentTotal: row.otherPaymentTotal ?? extra('Other'),
    unknownPaymentTotal: row.unknownPaymentTotal ?? extra('Unknown'),
    netSalesTotal: row.netSalesTotal ?? (cents(grossSales(row)) - cents(row.expenseNoteTotal)) / 100
  };
}

export function receiptGapRows(rows: readonly Branch[]) {
  return rows.flatMap(branch => {
    const details = branch.receiptGaps ?? [];
    const amounts = details.map(item => ({
      branchNo: branch.branchNo,
      branchName: branch.branchName,
      receivedAt: item.receivedAt,
      registerNo: item.registerNo,
      receiptNo: item.receiptNo,
      salesAmount: item.salesAmount as number | null,
      collectionAmount: item.collectionAmount as number | null,
      difference: item.difference
    }));
    const remainder = cents(salesGap(branch)) - details.reduce((sum, item) => sum + cents(item.difference), 0);
    if (remainder) {
      amounts.push({
        branchNo: branch.branchNo, branchName: branch.branchName, receivedAt: '',
        registerNo: '', receiptNo: '', salesAmount: null, collectionAmount: null,
        difference: remainder / 100
      });
    }
    return amounts;
  });
}

export function filterBranches(rows: readonly Branch[], filters: BranchFilters): Branch[] {
  const query = searchKey(filters.search);
  return rows.filter((row) => {
    if (filters.region && branchRegion(row) !== filters.region) return false;
    if (query && !searchKey(`${row.branchNo} ${row.branchName} ${row.region}`).includes(query)) {
      return false;
    }
    const sales = grossSales(row);
    if (filters.minimum !== null && sales < filters.minimum) return false;
    if (filters.maximum !== null && sales > filters.maximum) return false;
    switch (filters.status) {
      case 'missing':
        return !!row.paymentDataMissing;
      case 'complete':
        return row.paymentDataMissing === false;
      case 'gap':
        return hasSalesGap(row);
      default:
        return true;
    }
  });
}

// API önce şube bazında kuruşa yuvarlıyor. Ortalama sepet müşteri sayısına göre ağırlıklıdır.
export function summarizeBranches(branches: Branch[]): CashTurnoverOverviewDto {
  const rows = branches.map(withPaymentTotals);
  const money = (value: (row: Branch) => number) =>
    rows.reduce((total, row) => total + cents(value(row)), 0) / 100;
  const count = (value: (row: Branch) => number) =>
    rows.reduce((total, row) => total + value(row), 0);
  const customers = count((row) => row.customerCount);
  const gross = money(grossSales);
  return {
    subeCirolari: rows,
    paymentMethods: mergePaymentMethods(rows),
    dailyTotal: gross,
    dailyStoreCardPayment: money(row => row.storeCardTotal ?? 0),
    dailyOtherPayment: money(row => row.otherPaymentTotal ?? 0),
    dailyUnknownPayment: money(row => row.unknownPaymentTotal ?? 0),
    dailyNetSalesTotal: money(row => row.netSalesTotal ?? 0),
    dailyGrossSalesTotal: gross,
    dailyCustomerCount: customers,
    averageBasketAmount: customers > 0 ? gross / customers : 0,
    dailyCashPayment: money((row) => row.cashTotal),
    dailyCreditCardPayment: money((row) => row.creditTotal),
    dailyGiftCardPayment: money((row) => row.giftCardTotal),
    dailyCollectionTotal: money((row) => row.collectionTotal ?? comparison(row)),
    dailyComparisonTotal: money(comparison),
    dailyFuturesSalesTotal: money((row) => row.futuresSalesTotal),
    dailyFuturesSalesCount: count((row) => row.futuresSalesCount),
    dailyExpenseNoteTotal: money((row) => row.expenseNoteTotal),
    dailyExpenseNoteCount: count((row) => row.expenseNoteCount),
    dailyFurparaCardCustomerCount: count((row) => row.furparaCardCustomerCount),
    dailyDiscountCardCustomerCount: count((row) => row.discountCardCustomerCount),
    dailyPaymentDataMissingBranchCount: count((row) => (row.paymentDataMissing ? 1 : 0))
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
      region,
      branchCount: rows.length,
      ...totals,
      share: overview.dailyTotal ? (totals.dailyTotal * 100) / overview.dailyTotal : null
    };
  }).sort(
    (a, b) => b.dailyTotal - a.dailyTotal || a.region.localeCompare(b.region, 'tr', { numeric: true })
  );
}

export function formatIsoDateLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseIsoDateLocal(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(year, month, day);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function addDays(base: Date, days: number): Date {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function computeDatePresetRange(
  preset: Exclude<DatePresetKey, 'custom'>,
  referenceDate: Date = new Date()
): DateRangeSelection {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  switch (preset) {
    case 'today': {
      const iso = formatIsoDateLocal(today);
      return { startDate: iso, endDate: iso };
    }
    case 'yesterday': {
      const iso = formatIsoDateLocal(addDays(today, -1));
      return { startDate: iso, endDate: iso };
    }
    case 'last7':
      return {
        startDate: formatIsoDateLocal(addDays(today, -6)),
        endDate: formatIsoDateLocal(today)
      };
    case 'last30':
      return {
        startDate: formatIsoDateLocal(addDays(today, -29)),
        endDate: formatIsoDateLocal(today)
      };
    case 'thisMonth':
      return {
        startDate: formatIsoDateLocal(new Date(today.getFullYear(), today.getMonth(), 1)),
        endDate: formatIsoDateLocal(today)
      };
    case 'lastMonth':
      return {
        startDate: formatIsoDateLocal(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
        endDate: formatIsoDateLocal(new Date(today.getFullYear(), today.getMonth(), 0))
      };
  }
}

export function detectDatePreset(
  startDate: string,
  endDate: string,
  referenceDate: Date = new Date()
): DatePresetKey {
  const presets: Exclude<DatePresetKey, 'custom'>[] = [
    'today',
    'yesterday',
    'last7',
    'last30',
    'thisMonth',
    'lastMonth'
  ];

  for (const preset of presets) {
    const range = computeDatePresetRange(preset, referenceDate);
    if (range.startDate === startDate && range.endDate === endDate) {
      return preset;
    }
  }

  return 'custom';
}

export function computeComparisonRange(
  startDate: string,
  endDate: string,
  mode: ComparisonMode
): ComparisonRange | null {
  if (mode === 'none') {
    return null;
  }

  const start = parseIsoDateLocal(startDate);
  const end = parseIsoDateLocal(endDate);
  if (!start || !end || end < start) {
    return null;
  }

  if (mode === 'lastWeek') {
    return {
      startDate: formatIsoDateLocal(addDays(start, -7)),
      endDate: formatIsoDateLocal(addDays(end, -7)),
      label: 'Geçen Hafta Aynı Dönem'
    };
  }

  const daySpan = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  return {
    startDate: formatIsoDateLocal(addDays(start, -daySpan)),
    endDate: formatIsoDateLocal(addDays(start, -1)),
    label: daySpan === 1 ? 'Bir Önceki Gün' : `Önceki ${daySpan} Gün`
  };
}

export function calculateMetricDelta(current: number, previous: number): MetricDelta {
  const diff = Math.round((current - previous) * 100) / 100;
  if (Math.abs(diff) < 0.01) {
    return { diff: 0, percent: previous > 0 ? 0 : null, direction: 'flat' };
  }
  const percent = previous > 0 ? (diff / previous) * 100 : null;
  return {
    diff,
    percent,
    direction: diff > 0 ? 'up' : 'down'
  };
}

export function buildBranchDeltaMap(
  currentBranches: readonly Branch[],
  previousBranches: readonly Branch[]
): Map<number, BranchDeltaSummary> {
  const previousMap = new Map<number, Branch>();
  for (const row of previousBranches) {
    previousMap.set(row.branchNo, row);
  }

  const result = new Map<number, BranchDeltaSummary>();
  for (const row of currentBranches) {
    const prev = previousMap.get(row.branchNo);
    if (!prev) {
      continue;
    }
    result.set(row.branchNo, {
      sales: calculateMetricDelta(grossSales(row), grossSales(prev)),
      customers: calculateMetricDelta(row.customerCount, prev.customerCount),
      basket: calculateMetricDelta(row.averageBasketAmount, prev.averageBasketAmount)
    });
  }
  return result;
}

export function mergePaymentMethods(rows: readonly Branch[]): YeniKasaPaymentMethodItemDto[] {
  const totals = new Map<string, YeniKasaPaymentMethodItemDto>();
  for (const branch of rows) {
    for (const method of branch.paymentMethods ?? []) {
      const key = JSON.stringify([method.paymentMethodId, method.paymentMethodCode]);
      const total = totals.get(key);
      if (!total) {
        totals.set(key, { ...method });
        continue;
      }
      total.amount = (cents(total.amount) + cents(method.amount)) / 100;
      total.collectionAmount = (cents(total.collectionAmount) + cents(method.collectionAmount)) / 100;
      total.receiptCount += method.receiptCount;
      total.paymentLineCount += method.paymentLineCount;
    }
  }
  return [...totals.values()];
}

export function turnoverTrend(rows: readonly Branch[], hourly: boolean) {
  const totals = new Map<string, { amount: number; receipts: number }>();
  for (const row of rows) {
    for (const point of row.trend ?? []) {
      const total = totals.get(point.period) ?? { amount: 0, receipts: 0 };
      total.amount = (cents(total.amount) + cents(point.amount)) / 100;
      total.receipts += point.receiptCount;
      totals.set(point.period, total);
    }
  }
  const peak = Math.max(1, ...[...totals.values()].map(point => point.amount));
  return [...totals].sort(([a], [b]) => a.localeCompare(b)).map(([period, point]) => ({
    ...point,
    period,
    label: hourly ? period.slice(11,16) : period.slice(0,10).split('-').reverse().join('.'),
    height: Math.max(0, point.amount / peak * 100)
  }));
}

export function buildPaymentDonutSegments(
  overview: CashTurnoverOverviewDto | null
): PaymentDonutSegment[] {
  if (!overview) {
    return [];
  }

  const items: Array<{
    key: PaymentDonutSegment['key'];
    label: string;
    shortLabel: string;
    amount: number;
    color: string;
  }> = [
    {
      key: 'credit',
      label: 'Kredi Kartı',
      shortLabel: 'Kredi Kartı',
      amount: Math.max(0, overview.dailyCreditCardPayment ?? 0),
      color: '#2563eb'
    },
    {
      key: 'cash',
      label: 'Nakit',
      shortLabel: 'Nakit',
      amount: Math.max(0, overview.dailyCashPayment ?? 0),
      color: '#0f766e'
    },
    {
      key: 'giftCard',
      label: 'Yemek Çeki / Hediye Kartı',
      shortLabel: 'Yemek Çeki',
      amount: Math.max(0, overview.dailyGiftCardPayment ?? 0),
      color: '#d97706'
    },
    {
      key: 'futures',
      label: 'Vadeli / Online Satış',
      shortLabel: 'Vadeli / Online',
      amount: Math.max(0, overview.dailyFuturesSalesTotal ?? 0),
      color: '#7c3aed'
    }
  ];

  for (const [key, label, color, value] of [
    ['store', 'Mağaza Kartı', '#0891b2', overview.dailyStoreCardPayment],
    ['other', 'Diğer', '#475569', overview.dailyOtherPayment],
    ['unknown', 'Tanımsız', '#dc2626', overview.dailyUnknownPayment]
  ] as const) {
    const amount = value ?? (overview.paymentMethods ?? [])
      .filter(method => normalizePaymentCategory(method.category).key === key)
      .reduce((sum, method) => sum + cents(method.collectionAmount), 0) / 100;
    if (amount > 0) items.push({ key, label, shortLabel: label, amount, color });
  }

  const total = items.reduce((sum, item) => sum + item.amount, 0);
  let consumed = 0;

  return items.map((item) => {
    const share = total > 0 ? (item.amount / total) * 100 : 0;
    const arcLength = total > 0 ? (item.amount / total) * DONUT_CIRCUMFERENCE : 0;
    const segment: PaymentDonutSegment = {
      ...item,
      share,
      strokeDasharray: `${arcLength.toFixed(2)} ${(DONUT_CIRCUMFERENCE - arcLength).toFixed(2)}`,
      strokeDashoffset: -consumed
    };
    consumed += arcLength;
    return segment;
  });
}

export function buildPaymentMethodBreakdown(
  methods: readonly YeniKasaPaymentMethodItemDto[]
): PaymentMethodBreakdownRow[] {
  const total = methods.reduce((sum, item) => sum + Math.max(0, item.amount || 0), 0);

  return [...methods]
    .filter((item) => (item.amount || 0) !== 0 || (item.receiptCount || 0) > 0)
    .sort((a, b) => b.amount - a.amount)
    .map((item) => {
      const cat = normalizePaymentCategory(item.category);
      return {
        key: `${item.paymentMethodCode}-${item.paymentMethodId ?? 'na'}`,
        code: item.paymentMethodCode || '-',
        name: item.paymentMethodName?.trim() || `Kod ${item.paymentMethodCode || '-'}`,
        categoryLabel: cat.label,
        categoryKey: cat.key,
        color: cat.color,
        amount: item.amount ?? 0,
        collectionAmount: item.collectionAmount ?? item.amount ?? 0,
        receiptCount: item.receiptCount ?? 0,
        lineCount: item.paymentLineCount ?? 0,
        share: total > 0 ? (Math.max(0, item.amount ?? 0) / total) * 100 : 0,
        isKnown: item.isKnown !== false
      };
    });
}

function normalizePaymentCategory(category: string | null | undefined): {
  key: string;
  label: string;
  color: string;
} {
  const raw = (category ?? '').trim().toLocaleLowerCase('tr-TR');
  if (raw.includes('cash') || raw.includes('nakit')) {
    return { key: 'cash', label: 'Nakit', color: '#0f766e' };
  }
  if (raw.includes('credit') || raw.includes('kredi')) {
    return { key: 'credit', label: 'Kredi Kartı', color: '#2563eb' };
  }
  if (raw.includes('gift') || raw.includes('yemek') || raw.includes('hediye')) {
    return { key: 'gift', label: 'Yemek / Hediye', color: '#d97706' };
  }
  if (raw.includes('store') || raw.includes('magaza') || raw.includes('mağaza')) {
    return { key: 'store', label: 'Mağaza Kartı', color: '#0891b2' };
  }
  if (raw.includes('online') || raw.includes('vadeli')) {
    return { key: 'online', label: 'Online / Vadeli', color: '#7c3aed' };
  }
  if (raw.includes('noncollection') || raw.includes('odemesiz')) {
    return { key: 'none', label: 'Ödemesiz', color: '#64748b' };
  }
  if (raw.includes('unknown') || raw.includes('tanimsiz')) {
    return { key: 'unknown', label: 'Tanımsız', color: '#dc2626' };
  }
  return { key: 'other', label: raw === 'other' ? 'Diğer' : category?.trim() || 'Diğer', color: '#475569' };
}

export function calculateBranchPaymentMix(row: Branch): BranchPaymentMix {
  const cash = Math.max(0, row.cashTotal ?? 0);
  const credit = Math.max(0, row.creditTotal ?? 0);
  const gift = Math.max(0, row.giftCardTotal ?? 0);
  const futures = Math.max(0, row.futuresSalesTotal ?? 0);
  const totals = row.storeCardTotal != null && row.otherPaymentTotal != null && row.unknownPaymentTotal != null
    ? row : withPaymentTotals(row);
  const other = Math.max(0, totals.storeCardTotal ?? 0) + Math.max(0, totals.otherPaymentTotal ?? 0)
    + Math.max(0, totals.unknownPaymentTotal ?? 0);
  const sum = cash + credit + gift + futures + other;

  if (sum <= 0) {
    return { cashPercent: 0, creditPercent: 0, giftPercent: 0, futuresPercent: 0, otherPercent: 0 };
  }

  return {
    cashPercent: (cash / sum) * 100,
    creditPercent: (credit / sum) * 100,
    giftPercent: (gift / sum) * 100,
    futuresPercent: (futures / sum) * 100,
    otherPercent: (other / sum) * 100
  };
}

export function findMissingBranches(
  catalog: readonly KasaCiroBranchDto[],
  activeBranches: readonly Branch[],
  regionFilter = ''
): MissingBranchItem[] {
  if (!catalog.length) {
    return [];
  }

  const activeMap = new Map<number, Branch>();
  for (const row of activeBranches) {
    activeMap.set(row.branchNo, row);
  }

  const missing: MissingBranchItem[] = [];
  for (const branch of catalog) {
    const normalizedRegion = branchRegion({ region: branch.region });
    if (regionFilter && normalizedRegion !== regionFilter) {
      continue;
    }

    const active = activeMap.get(branch.branchNo);
    if (!active) {
      missing.push({
        branchNo: branch.branchNo,
        branchName: branch.branchName?.trim() || `Şube ${branch.branchNo}`,
        region: normalizedRegion,
        reason: 'no-data'
      });
    } else if (grossSales(active) <= 0) {
      missing.push({
        branchNo: branch.branchNo,
        branchName: active.branchName?.trim() || branch.branchName?.trim() || `Şube ${branch.branchNo}`,
        region: normalizedRegion,
        reason: 'zero-sales'
      });
    }
  }

  return missing.sort(
    (a, b) =>
      a.region.localeCompare(b.region, 'tr', { numeric: true }) ||
      a.branchName.localeCompare(b.branchName, 'tr', { numeric: true })
  );
}

export function evaluateBranchFreshness(
  lastBillTime: string | null | undefined,
  isTodaySelected: boolean,
  now: Date = new Date()
): BranchFreshnessInfo {
  const raw = lastBillTime?.trim() ?? '';
  const timeMatch = /(\d{2}):(\d{2})(?::(\d{2}))?/.exec(raw);

  if (!timeMatch) {
    return {
      tone: 'unknown',
      timeText: '—',
      helperText: 'Fiş saati yok',
      minutesAgo: null
    };
  }

  const hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);
  const timeText = `${timeMatch[1]}:${timeMatch[2]}`;

  if (!isTodaySelected) {
    return {
      tone: 'historical',
      timeText,
      helperText: 'Son fiş',
      minutesAgo: null
    };
  }

  const billMinutes = hours * 60 + minutes;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const diffMinutes = Math.max(0, nowMinutes - billMinutes);

  const helperText =
    diffMinutes < 2
      ? 'Az önce'
      : diffMinutes < 60
        ? `${diffMinutes} dk önce`
        : `${Math.floor(diffMinutes / 60)} sa ${diffMinutes % 60} dk`;

  if (diffMinutes <= 45) {
    return { tone: 'live', timeText, helperText, minutesAgo: diffMinutes };
  }
  if (diffMinutes <= 150) {
    return { tone: 'warning', timeText, helperText, minutesAgo: diffMinutes };
  }
  return { tone: 'stale', timeText, helperText, minutesAgo: diffMinutes };
}

export function buildExecutiveInsights(
  overview: CashTurnoverOverviewDto | null,
  missingBranchesCount: number,
  staleBranchesCount: number,
  formatCurrency: (val: number) => string,
  formatPercent: (val: number) => string
): TurnoverInsight[] {
  if (!overview || !overview.subeCirolari.length) {
    return [];
  }

  const insights: TurnoverInsight[] = [];
  const branches = overview.subeCirolari;
  const totalSales = overview.dailyGrossSalesTotal ?? overview.dailyTotal;

  const leader = [...branches].sort((a, b) => grossSales(b) - grossSales(a))[0];
  if (leader && grossSales(leader) > 0) {
    const share = totalSales > 0 ? (grossSales(leader) / totalSales) * 100 : 0;
    insights.push({
      key: 'leader',
      tone: 'teal',
      kicker: 'Ciro Lideri',
      title: `${leader.branchName} (${leader.branchNo})`,
      metric: formatCurrency(grossSales(leader)),
      helper: `Toplam cironun ${formatPercent(share)}'i`,
      branchNo: leader.branchNo,
      targetTab: 'branches'
    });
  }

  const basketCandidates = branches.filter((row) => row.customerCount >= 5 && row.averageBasketAmount > 0);
  const topBasket = [...(basketCandidates.length ? basketCandidates : branches)].sort(
    (a, b) => b.averageBasketAmount - a.averageBasketAmount
  )[0];
  if (topBasket && topBasket.averageBasketAmount > 0) {
    insights.push({
      key: 'basket',
      tone: 'blue',
      kicker: 'En Yüksek Sepet',
      title: `${topBasket.branchName} (${topBasket.branchNo})`,
      metric: formatCurrency(topBasket.averageBasketAmount),
      helper: `${topBasket.customerCount.toLocaleString('tr-TR')} müşteri`,
      branchNo: topBasket.branchNo,
      targetTab: 'branches'
    });
  }

  const topFurpara = [...branches]
    .filter((row) => row.customerCount > 0 && row.furparaCardCustomerCount > 0)
    .sort(
      (a, b) =>
        b.furparaCardCustomerCount / b.customerCount - a.furparaCardCustomerCount / a.customerCount
    )[0];
  if (topFurpara) {
    const rate = (topFurpara.furparaCardCustomerCount / topFurpara.customerCount) * 100;
    insights.push({
      key: 'furpara',
      tone: 'violet',
      kicker: 'Furpara Lideri',
      title: `${topFurpara.branchName} (${topFurpara.branchNo})`,
      metric: formatPercent(rate),
      helper: `${topFurpara.furparaCardCustomerCount.toLocaleString('tr-TR')} kartlı müşteri`,
      branchNo: topFurpara.branchNo,
      targetTab: 'branches'
    });
  }

  const missingPaymentCount = branches.filter((row) => row.paymentDataMissing).length;
  const gapBranches = branches.filter(hasSalesGap);
  if (missingPaymentCount > 0 || gapBranches.length > 0) {
    const maxGapBranch = [...gapBranches].sort(
      (a, b) => Math.abs(salesGap(b)) - Math.abs(salesGap(a))
    )[0];
    insights.push({
      key: 'reconcile',
      tone: 'amber',
      kicker: 'Mutabakat Kontrolü',
      title:
        missingPaymentCount > 0
          ? `${missingPaymentCount} şubede ödeme verisi eksik`
          : `${gapBranches.length} şubede brüt/mutabakat farkı`,
      metric: maxGapBranch ? formatCurrency(Math.abs(salesGap(maxGapBranch))) : `${missingPaymentCount}`,
      helper: maxGapBranch ? `En yüksek fark: ${maxGapBranch.branchName}` : 'İncelemek için tıklayın',
      targetTab: 'alerts'
    });
  }

  if (missingBranchesCount > 0 || staleBranchesCount > 0) {
    insights.push({
      key: 'alerts',
      tone: 'danger',
      kicker: 'Canlı Şube Takibi',
      title:
        missingBranchesCount > 0
          ? `${missingBranchesCount} şubeden ciro gelmedi`
          : `${staleBranchesCount} şubede fiş akışı gecikti`,
      metric: missingBranchesCount > 0 ? `${missingBranchesCount} Şube` : `${staleBranchesCount} Şube`,
      helper: 'Gelmeyen & riskli şubeleri aç',
      targetTab: 'alerts'
    });
  }

  return insights.slice(0, 5);
}
