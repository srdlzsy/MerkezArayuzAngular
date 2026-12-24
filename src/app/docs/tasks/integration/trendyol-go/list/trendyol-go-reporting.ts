import type { ITrendyolGoWorkflowIssueApiDto } from '@interfaces';

export type TrendyolGoErrorCategory = 'daily_stock_lock' | 'missing_catalog' | 'stock_closed' | 'connection' | 'unknown';
export interface TrendyolGoErrorView {
  category: TrendyolGoErrorCategory;
  code: string;
  title: string;
  action: string;
  rawMessage: string;
  countIsExact: boolean;
}

const defaults: Record<TrendyolGoErrorCategory, { code: string; title: string; action: string }> = {
  daily_stock_lock: { code: 'DAILY_STOCK_LOCK', title: 'Günlük stok güncelleme kilidi', action: 'Trendyol stok kilidinin kalkmasını bekleyin; ardından stok sonucunu kontrol edin.' },
  missing_catalog: { code: 'CATALOG_PRODUCT_NOT_FOUND', title: 'Ürün katalogda bulunamadı', action: 'Barkod ve mağaza katalog kaydını kontrol edin; katalog onayından sonra ilgili işlemi yeniden değerlendirin.' },
  stock_closed: { code: 'STOCK_CLOSED', title: 'Stok güncellemeye kapalı', action: 'Ürünün Trendyol stok ve satışa açıklık durumunu kontrol edin.' },
  connection: { code: 'CONNECTION', title: 'Bağlantı sorunu', action: 'Bağlantıyı kontrol edin ve güncel işlem sonucunu yeniden sorgulayın.' },
  unknown: { code: 'UPSTREAM_REJECTED', title: 'İşlem reddedildi', action: 'Ham hata ayrıntısını ve ilgili ürün ayarlarını kontrol edin.' }
};

function fold(value: string): string {
  return value.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function classifyTrendyolGoError(rawMessage: string, issue?: Partial<ITrendyolGoWorkflowIssueApiDto> | null): TrendyolGoErrorView {
  const code = (issue?.code || '').toUpperCase();
  const text = fold(rawMessage);
  let category: TrendyolGoErrorCategory = 'unknown';
  if (/DAILY.*STOCK|STOCK.*DAILY/.test(code) || /(?:daily|gunluk|gun icinde|ayni gun).*(?:stock|stok)|(?:stock|stok).*(?:daily|gunluk|gun icinde|ayni gun)/.test(text)) category = 'daily_stock_lock';
  else if (/CATALOG_PRODUCT_NOT_FOUND|MISSING_CATALOG/.test(code) || /(?:urun|product).*bulunamadi|product.*not found|not found.*product|katalog.*(?:yok|eksik)/.test(text)) category = 'missing_catalog';
  else if (/STOCK_CLOSED/.test(code) || /(?:stock|stok).*(?:closed|kapali|kapatil)|(?:closed|kapali|kapatil).*(?:stock|stok)/.test(text)) category = 'stock_closed';
  else if (/CONNECTION|TIMEOUT|NETWORK/.test(code) || /connection|connect to|baglanti|timeout|timed out|socket|network|unreachable|dns|failed to fetch|http.*(?:502|503|504)/.test(text)) category = 'connection';
  const fallback = defaults[category];
  return {
    category, code: issue?.code || fallback.code,
    title: issue?.title || fallback.title,
    action: issue?.recommendedAction || issue?.action || fallback.action,
    rawMessage: issue?.rawMessages?.length ? issue.rawMessages.join(' | ') : issue?.rawMessage ?? rawMessage,
    countIsExact: issue?.countIsExact ?? true
  };
}

export function readTrendyolGoItemErrors(item: Record<string, unknown>): TrendyolGoErrorView[] {
  const raw = readTrendyolGoRawReasons(item['failureReasons']);
  const issues = Array.isArray(item['issues']) ? item['issues'].filter((v): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)) : [];
  if (issues.length) {
    return issues.map(issue => classifyTrendyolGoError(
      typeof issue['rawMessage'] === 'string' ? issue['rawMessage'] : raw.join(' | '),
      issue as unknown as Partial<ITrendyolGoWorkflowIssueApiDto>
    ));
  }
  return raw.map(reason => classifyTrendyolGoError(reason));
}

export function readTrendyolGoRawReasons(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(entry => {
    if (typeof entry === 'string') return entry ? [entry] : [];
    if (!entry || typeof entry !== 'object') return [];
    const record = entry as Record<string, unknown>;
    const message = ['message', 'reason', 'description'].map(key => record[key]).find(v => typeof v === 'string' && v.length > 0);
    return [typeof message === 'string' ? message : JSON.stringify(entry)];
  });
}

export function trendyolGoReportingGroups(result: unknown): ITrendyolGoWorkflowIssueApiDto[] {
  if (!result || typeof result !== 'object') return [];
  const reporting = (result as Record<string, unknown>)['reporting'];
  if (!reporting || typeof reporting !== 'object') return [];
  const groups = (reporting as Record<string, unknown>)['groups'];
  return Array.isArray(groups) ? groups.filter((entry): entry is ITrendyolGoWorkflowIssueApiDto => !!entry && typeof entry === 'object' && typeof entry.code === 'string') : [];
}

export function trendyolGoErrorLookup(result: unknown): ReadonlyMap<string, ITrendyolGoWorkflowIssueApiDto> {
  const lookup = new Map<string, ITrendyolGoWorkflowIssueApiDto>();
  for (const group of trendyolGoReportingGroups(result)) {
    for (const raw of [...(group.rawMessages ?? []), ...(group.rawMessage ? [group.rawMessage] : [])]) lookup.set(raw, group);
  }
  return lookup;
}

export function isTrendyolGoSuccessfulStatus(status: string): boolean {
  return ['SUCCESS', 'SUCCEEDED', 'COMPLETED'].includes(status.trim().toUpperCase());
}

export function isTrendyolGoTerminalStatus(status: string): boolean {
  return isTrendyolGoSuccessfulStatus(status) || ['FAILED', 'PARTIALLYSUCCEEDED', 'PARTIALLY_SUCCEEDED', 'CANCELLED'].includes(status.trim().toUpperCase());
}
