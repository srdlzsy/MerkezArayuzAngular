import type {
  YeniKasaAnomalyItemDto,
  YeniKasaDashboardOzetDto,
  YeniKasaCiroOzetItemDto,
  YeniKasaKasaOzetItemDto,
  YeniKasaPaymentMethodItemDto,
  YeniKasaSaglikOzetItemDto
} from '@interfaces';
import type { PromotionSales } from '../../../../../core/api/module-services/kasa-islemleri.service';

export type DatePresetKey =
  | 'today'
  | 'yesterday'
  | 'last7'
  | 'last30'
  | 'thisMonth'
  | 'lastMonth'
  | 'custom';

export interface DatePresetOption {
  key: Exclude<DatePresetKey, 'custom'>;
  label: string;
}

export interface DonutSegment {
  key: string;
  label: string;
  shortLabel: string;
  value: number;
  share: number;
  color: string;
  isCurrency: boolean;
  strokeDasharray: string;
  strokeDashoffset: number;
}

export interface RankedBarItem {
  key: string;
  filterType: 'issue' | 'warehouse' | 'anomalyType' | 'category' | 'promotion' | 'none';
  filterValue: string;
  label: string;
  badge?: string;
  valueLabel: string;
  helper: string;
  share: number;
  color: string;
}

export interface AnalysisInsight {
  key: string;
  tone: 'teal' | 'blue' | 'violet' | 'amber' | 'danger';
  kicker: string;
  title: string;
  metric: string;
  helper: string;
  filterType?: RankedBarItem['filterType'];
  filterValue?: string;
}

export const DONUT_RADIUS = 56;
export const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

export const DATE_PRESET_OPTIONS: readonly DatePresetOption[] = [
  { key: 'today', label: 'Bugün' },
  { key: 'yesterday', label: 'Dün' },
  { key: 'last7', label: 'Son 7 Gün' },
  { key: 'last30', label: 'Son 30 Gün' },
  { key: 'thisMonth', label: 'Bu Ay' },
  { key: 'lastMonth', label: 'Geçen Ay' }
];

export function formatIsoDateLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(base: Date, days: number): Date {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function computeDatePresetRange(
  preset: Exclude<DatePresetKey, 'custom'>,
  referenceDate: Date = new Date()
): { startDate: string; endDate: string } {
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
  for (const preset of DATE_PRESET_OPTIONS) {
    const range = computeDatePresetRange(preset.key, referenceDate);
    if (range.startDate === startDate && range.endDate === endDate) {
      return preset.key;
    }
  }
  return 'custom';
}

export function buildDonutSegments(
  items: readonly {
    key: string;
    label: string;
    shortLabel?: string;
    value: number;
    color: string;
    isCurrency?: boolean;
  }[]
): DonutSegment[] {
  const sanitized = items.map((item) => ({
    ...item,
    shortLabel: item.shortLabel ?? item.label,
    isCurrency: item.isCurrency ?? false,
    value: Math.max(0, Number.isFinite(item.value) ? item.value : 0)
  }));
  const total = sanitized.reduce((sum, item) => sum + item.value, 0);
  let consumed = 0;

  return sanitized.map((item) => {
    const share = total > 0 ? (item.value / total) * 100 : 0;
    const arc = total > 0 ? (item.value / total) * DONUT_CIRCUMFERENCE : 0;
    const seg: DonutSegment = {
      ...item,
      share,
      strokeDasharray: `${arc.toFixed(2)} ${(DONUT_CIRCUMFERENCE - arc).toFixed(2)}`,
      strokeDashoffset: -consumed
    };
    consumed += arc;
    return seg;
  });
}

export function categoryColor(category: string | null | undefined): string {
  const raw = (category ?? '').trim().toLocaleLowerCase('tr-TR');
  if (raw.includes('cash') || raw.includes('nakit')) return '#0f766e';
  if (raw.includes('credit') || raw.includes('kredi')) return '#2563eb';
  if (raw.includes('gift') || raw.includes('yemek') || raw.includes('hediye')) return '#d97706';
  if (raw.includes('online')) return '#7c3aed';
  if (raw.includes('store') || raw.includes('furpa') || raw.includes('mağaza')) return '#0891b2';
  if (raw.includes('unknown') || raw.includes('tanımsız')) return '#dc2626';
  return '#64748b';
}

export function healthCounts(rows: readonly YeniKasaSaglikOzetItemDto[], summary: YeniKasaDashboardOzetDto | null) {
  if (summary) {
    return {
      healthy: summary.healthyRegisterCount,
      warning: summary.warningRegisterCount,
      critical: summary.criticalRegisterCount
    };
  }
  // Yerel filtre uygulanınca aynı kasanın dönem içindeki en yüksek riskini say.
  const risks = new Map<string, number>();
  for (const row of rows) {
    const key = row.warehouseNo + '/' + row.cashRegisterNo;
    const level = row.riskLevel === 'Critical' ? 2 : row.riskLevel === 'Warning' ? 1 : 0;
    risks.set(key, Math.max(level, risks.get(key) ?? 0));
  }
  const counts = [0, 0, 0];
  for (const level of risks.values()) counts[level]++;
  return { healthy: counts[0], warning: counts[1], critical: counts[2] };
}

export function buildHealthDonut({ healthy, warning, critical }: ReturnType<typeof healthCounts>): DonutSegment[] {
  return buildDonutSegments([
    { key: 'Healthy', label: 'Sağlıklı Kasa', shortLabel: 'Sağlıklı', value: healthy, color: '#059669' },
    { key: 'Warning', label: 'Uyarı Durumu', shortLabel: 'Uyarı', value: warning, color: '#d97706' },
    { key: 'Critical', label: 'Kritik Kasa', shortLabel: 'Kritik', value: critical, color: '#dc2626' }
  ]);
}

export function buildHealthIssueBars(
  issues: YeniKasaDashboardOzetDto['topIssues'],
  labelOf: (key: string) => string
): RankedBarItem[] {
  const max = issues[0]?.count || 1;
  return issues.slice(0, 8).map(({ type: issue, severity, count }) => ({
    key: issue,
    filterType: 'issue',
    filterValue: issue,
    label: labelOf(issue),
    badge: severity ? labelOf(severity) : undefined,
    valueLabel: `${count} bulgu`,
    helper: 'İlk 5 sorununda bu bulgu olan kasalar',
    share: (count / max) * 100,
    color: severity === 'High' ? '#dc2626' : severity === 'Medium' ? '#d97706' : '#2563eb'
  }));
}

export function buildRegisterPaymentDonut(rows: readonly YeniKasaKasaOzetItemDto[]): DonutSegment[] {
  const sum = (pick: (r: YeniKasaKasaOzetItemDto) => number) =>
    rows.reduce((acc, r) => acc + Math.max(0, pick(r) || 0), 0);

  return buildDonutSegments([
    { key: 'CreditCard', label: 'Kredi Kartı', shortLabel: 'Kart', value: sum((r) => r.creditCardTotal), color: '#2563eb', isCurrency: true },
    { key: 'Cash', label: 'Nakit', shortLabel: 'Nakit', value: sum((r) => r.cashTotal), color: '#0f766e', isCurrency: true },
    { key: 'GiftCard', label: 'Yemek / Hediye', shortLabel: 'Yemek Çeki', value: sum((r) => r.giftCardTotal), color: '#d97706', isCurrency: true },
    { key: 'Online', label: 'Online / Harici', shortLabel: 'Online', value: sum((r) => r.onlineTotal), color: '#7c3aed', isCurrency: true },
    { key: 'StoreCard', label: 'Furpa Kart', shortLabel: 'Furpa Kart', value: sum((r) => r.storeCardTotal), color: '#0891b2', isCurrency: true },
    { key: 'Other', label: 'Diğer', shortLabel: 'Diğer', value: sum((r) => r.otherPaymentTotal), color: '#64748b', isCurrency: true },
    { key: 'Unknown', label: 'Tanımsız', shortLabel: 'Tanımsız', value: sum((r) => r.unknownPaymentTotal), color: '#dc2626', isCurrency: true }
  ]);
}

export function buildPaymentMethodDonut(
  rows: readonly YeniKasaPaymentMethodItemDto[],
  labelOf: (key: string) => string
): DonutSegment[] {
  const byCategory = new Map<string, number>();
  for (const row of rows) {
    const key = row.category || 'Other';
    byCategory.set(key, (byCategory.get(key) ?? 0) + Math.max(0, row.collectionAmount ?? row.amount ?? 0));
  }
  const entries = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
  return buildDonutSegments(
    entries.map(([key, value]) => ({
      key,
      label: labelOf(key),
      shortLabel: labelOf(key),
      value,
      color: categoryColor(key),
      isCurrency: true
    }))
  );
}

export function buildPaymentMethodBars(
  rows: readonly YeniKasaPaymentMethodItemDto[],
  labelOf: (key: string) => string,
  formatMoney: (n: number) => string
): RankedBarItem[] {
  const collected = (row: YeniKasaPaymentMethodItemDto) => row.collectionAmount ?? row.amount ?? 0;
  const included = rows.filter(row => collected(row) > 0);
  const total = included.reduce((sum, row) => sum + collected(row), 0);
  return included
    .sort((a, b) => collected(b) - collected(a))
    .slice(0, 8)
    .map((row) => {
      const share = (collected(row) / total) * 100;
      return {
        key: `${row.paymentMethodCode}-${row.paymentMethodId ?? 'na'}`,
        filterType: 'category',
        filterValue: row.category || '',
        label: row.paymentMethodName || row.paymentMethodCode || 'Tanımsız',
        badge: labelOf(row.category),
        valueLabel: `${formatMoney(collected(row))} TL`,
        helper: `${row.receiptCount} fiş · %${share.toFixed(1)}`,
        share: Math.max(share > 0 ? 3 : 0, share),
        color: categoryColor(row.category)
      };
    });
}

export function buildAnomalyDonut(rows: readonly YeniKasaAnomalyItemDto[]): DonutSegment[] {
  const high = rows.filter((r) => r.severity === 'High').length;
  const medium = rows.filter((r) => r.severity === 'Medium').length;
  const low = rows.filter((r) => r.severity === 'Low').length;
  return buildDonutSegments([
    { key: 'High', label: 'Yüksek Öncelik', shortLabel: 'Yüksek', value: high, color: '#dc2626' },
    { key: 'Medium', label: 'Orta Öncelik', shortLabel: 'Orta', value: medium, color: '#d97706' },
    { key: 'Low', label: 'Düşük Öncelik', shortLabel: 'Düşük', value: low, color: '#2563eb' }
  ]);
}

export function buildAnomalyTypeBars(
  rows: readonly YeniKasaAnomalyItemDto[],
  labelOf: (key: string) => string
): RankedBarItem[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.type, (counts.get(row.type) ?? 0) + 1);
  }
  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const max = entries[0]?.[1] ?? 1;
  return entries.map(([type, count]) => ({
    key: type,
    filterType: 'anomalyType',
    filterValue: type,
    label: labelOf(type),
    valueLabel: `${count} bulgu`,
    helper: 'Tıklayıp bu anomali tipine filtrele',
    share: (count / max) * 100,
    color: '#dc2626'
  }));
}

export function buildWarehouseRankingBars(
  rows: readonly { warehouseNo: number; warehouseName: string; saleTotal: number; difference?: number; differenceTotal?: number; problemReceiptCount?: number }[],
  mode: 'sales' | 'risk',
  formatMoney: (n: number) => string
): RankedBarItem[] {
  const map = new Map<number, { name: string; sales: number; absDiff: number; problems: number; count: number }>();
  for (const r of rows) {
    const cur = map.get(r.warehouseNo) ?? {
      name: r.warehouseName?.trim() || `Şube ${r.warehouseNo}`,
      sales: 0,
      absDiff: 0,
      problems: 0,
      count: 0
    };
    cur.sales += r.saleTotal || 0;
    cur.absDiff += Math.abs(r.differenceTotal ?? r.difference ?? 0);
    cur.problems += r.problemReceiptCount ?? 0;
    cur.count += 1;
    map.set(r.warehouseNo, cur);
  }

  const sorted = [...map.entries()]
    .sort((a, b) =>
      mode === 'risk'
        ? b[1].problems - a[1].problems || b[1].absDiff - a[1].absDiff
        : b[1].sales - a[1].sales
    )
    .slice(0, 8);
  const max =
    mode === 'risk'
      ? Math.max(1, sorted[0]?.[1].problems || sorted[0]?.[1].absDiff || 1)
      : Math.max(1, sorted[0]?.[1].sales || 1);

  return sorted.map(([warehouseNo, info]) => ({
    key: String(warehouseNo),
    filterType: 'warehouse',
    filterValue: String(warehouseNo),
    label: `${info.name} (#${warehouseNo})`,
    badge: `${info.count} kayıt`,
    valueLabel: mode === 'risk' ? `${info.problems} sorunlu fiş` : `${formatMoney(info.sales)} TL`,
    helper:
      mode === 'risk'
        ? `Fark: ${formatMoney(info.absDiff)} TL`
        : info.absDiff > 0.01
          ? `Fark: ${formatMoney(info.absDiff)} TL`
          : 'Mutabakat tam',
    share: Math.max(
      6,
      ((mode === 'risk' ? info.problems || info.absDiff : info.sales) / max) * 100
    ),
    color: mode === 'risk' ? (info.problems > 0 ? '#dc2626' : '#059669') : '#0f766e'
  }));
}

export function buildPromotionDonut(rows: readonly PromotionSales[]): DonutSegment[] {
  const net = rows.reduce((s, r) => s + Math.max(0, r.net || 0), 0);
  const discount = rows.reduce((s, r) => s + Math.max(0, r.discount || 0), 0);
  return buildDonutSegments([
    { key: 'net', label: 'İndirim Sonrası Net', shortLabel: 'Net Ciro', value: net, color: '#0f766e', isCurrency: true },
    { key: 'discount', label: 'Kampanya İndirimi', shortLabel: 'İndirim', value: discount, color: '#d97706', isCurrency: true }
  ]);
}

export function buildPromotionBars(
  rows: readonly PromotionSales[],
  formatMoney: (n: number) => string
): RankedBarItem[] {
  const grouped = new Map<number, { name: string; net: number; discount: number; receipts: number }>();
  for (const r of rows) {
    const cur = grouped.get(r.promotionId) ?? { name: r.name || `Kampanya #${r.promotionId}`, net: 0, discount: 0, receipts: 0 };
    cur.net += r.net || 0;
    cur.discount += r.discount || 0;
    cur.receipts += r.receiptCount || 0;
    grouped.set(r.promotionId, cur);
  }
  const sorted = [...grouped.entries()].sort((a, b) => b[1].net - a[1].net).slice(0, 8);
  const max = Math.max(1, sorted[0]?.[1].net || 1);

  return sorted.map(([id, info]) => ({
    key: String(id),
    filterType: 'promotion',
    filterValue: String(id),
    label: info.name,
    badge: `#${id}`,
    valueLabel: `${formatMoney(info.net)} TL`,
    helper: `${info.receipts} fiş · İndirim ${formatMoney(info.discount)} TL`,
    share: Math.max(6, (info.net / max) * 100),
    color: '#7c3aed'
  }));
}

export function buildCashierLeaderInsights(
  rows: readonly YeniKasaCiroOzetItemDto[],
  formatMoney: (n: number) => string
): AnalysisInsight[] {
  if (!rows.length) return [];
  const insights: AnalysisInsight[] = [];

  const topCashier = [...rows].sort((a, b) => b.saleTotal - a.saleTotal)[0];
  if (topCashier) {
    insights.push({
      key: 'top-cashier',
      tone: 'teal',
      kicker: 'En Yüksek Satış',
      title: `${topCashier.cashierName || topCashier.cashierCode} · ${topCashier.warehouseName}`,
      metric: `${formatMoney(topCashier.saleTotal)} TL`,
      helper: `Kasa ${topCashier.cashRegisterNo} · ${topCashier.receiptCount} fiş`
    });
  }

  const maxDiff = [...rows].sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference))[0];
  if (maxDiff && Math.abs(maxDiff.difference) >= 0.01) {
    insights.push({
      key: 'max-diff',
      tone: 'danger',
      kicker: 'En Yüksek Fark',
      title: `${maxDiff.warehouseName} / Kasa ${maxDiff.cashRegisterNo}`,
      metric: `${formatMoney(maxDiff.difference)} TL`,
      helper: `Kasiyer: ${maxDiff.cashierName || maxDiff.cashierCode}`
    });
  }

  return insights;
}
