import type { ITrendyolGoWorkflowIssueApiDto } from '@interfaces';

export type TrendyolGoErrorCategory = 'daily_stock_lock' | 'missing_catalog' | 'stock_closed' | 'connection' | 'mapping' | 'price' | 'duplicate' | 'unknown';
export const issueSourceLabels = { trendyol: 'Trendyol', furpa: 'Furpa', pos: 'Şube kasası', connection: 'Bağlantı', unknown: 'Kontrol gerekli' };
export type IssueSource = keyof typeof issueSourceLabels;
export function errorSourceText(errors: readonly TrendyolGoErrorView[]): string {
  return [...new Set(errors.map(error => issueSourceLabels[error.source]))].join(' / ') || issueSourceLabels.unknown;
}
export interface TrendyolGoErrorView {
  category: TrendyolGoErrorCategory;
  source: IssueSource;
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
  mapping: { code: 'LOCAL_VALIDATION', title: 'Ürün bilgisi eksik', action: 'Furpa ürün ve katalog eşlemelerini kontrol edin.' },
  price: { code: 'PRICE_VALIDATION_FAILED', title: 'Fiyat kabul edilmedi', action: 'Ürünün gönderilen fiyatını kontrol edin.' },
  duplicate: { code: 'DUPLICATE_REQUEST_WINDOW', title: 'Tekrarlanan istek', action: 'Önceki paketin sonucunu kontrol edin.' },
  unknown: { code: 'RESULT_UNCONFIRMED', title: 'Sonuç doğrulanamadı', action: 'Yeniden göndermeden önce paket sonucunu kontrol edin.' }
};

function fold(value: string): string {
  return value.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function classifyTrendyolGoError(rawMessage: string, issue?: Partial<ITrendyolGoWorkflowIssueApiDto> | null): TrendyolGoErrorView {
  const code = (issue?.code || rawMessage.match(/^\[([A-Z_]+)\]/)?.[1] || '').toUpperCase();
  const text = fold(rawMessage);
  let category: TrendyolGoErrorCategory = 'unknown';
  if (/MAPPING_REQUIRED|LOCAL_VALIDATION|BARCODE_MISMATCH/.test(code)) category = 'mapping';
  else if (code === 'PRICE_VALIDATION_FAILED') category = 'price';
  else if (code === 'DUPLICATE_REQUEST_WINDOW') category = 'duplicate';
  else if (/DAILY.*STOCK|STOCK.*DAILY/.test(code)) category = 'daily_stock_lock';
  else if (/CATALOG_PRODUCT_NOT_FOUND|MISSING_CATALOG/.test(code)) category = 'missing_catalog';
  else if (code === 'STOCK_CLOSED') category = 'stock_closed';
  else if (/CONNECTION|TIMEOUT|NETWORK/.test(code)) category = 'connection';
  else if (!code) {
    if (/connection|connect to|baglanti|timeout|timed out|zaman asimi|socket|network|unreachable|dns|failed to fetch|(?:^|\bhttp\s*|\bstatus[: ]+)(?:502|503|504)\b|status:\s*0\b/.test(text)) category = 'connection';
    else if (/(?:marka|kategori).*esleme|mikro.*(?:bulunamadi|eksik)|barkod.*uyusm/.test(text)) category = 'mapping';
    else if (/(?:daily|gunluk|gun icinde|ayni gun).*(?:stock|stok)|(?:stock|stok).*(?:daily|gunluk|gun icinde|ayni gun)/.test(text)) category = 'daily_stock_lock';
    else if (/(?:urun|product).*bulunamadi|product.*not found|not found.*product|katalog.*(?:yok|eksik)/.test(text)) category = 'missing_catalog';
    else if (/(?:stock|stok).*(?:closed|kapali|kapatil)|(?:closed|kapali|kapatil).*(?:stock|stok)/.test(text)) category = 'stock_closed';
  }
  const source = issue?.source ?? (category === 'mapping' ? 'furpa' : category === 'connection' ? 'connection'
    : category !== 'unknown' || code === 'UPSTREAM_REJECTED' ? 'trendyol' : 'unknown');
  const fallback = defaults[category];
  return {
    category, source, code: code || fallback.code,
    title: issue?.title || (code === 'UPSTREAM_REJECTED' ? 'Trendyol işlemi reddetti' : fallback.title),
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
