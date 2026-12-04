import { HttpErrorResponse } from '@angular/common/http';

type ValidationErrorsBag = Record<string, string[] | string>;

const MAX_SUMMARY_ERRORS = 4;

const FIELD_LABELS: Record<string, string> = {
  acceptor: 'Kontrol Eden',
  amount: 'Tutar',
  approvedkgpercase: 'Onaylı KG/Kasa',
  barcode: 'Barkod',
  barcodes: 'Barkodlar',
  branchno: 'Şube No',
  casecount: 'Kasa Sayısı',
  cashno: 'Kasa No',
  creator: 'Tespit Eden',
  customercode: 'Cari Kod',
  deliverer: 'Teslim Eden',
  deliverydate: 'Teslim Tarihi',
  description: 'Açıklama',
  description1: 'Açıklama 1',
  description2: 'Açıklama 2',
  details: 'Satır',
  documentdate: 'Belge Tarihi',
  documentno: 'Belge No',
  documentorderno: 'Belge Sıra No',
  documentserie: 'Belge Seri',
  drivernamesurname: 'Şoför Adı Soyadı',
  drivertckn: 'Şoför TCKN',
  email: 'E-posta',
  enddate: 'Bitiş Tarihi',
  items: 'Satır',
  lines: 'Satır',
  lotno: 'Lot No',
  modelkodu: 'Model Kodu',
  movementdate: 'Hareket Tarihi',
  orderguid: 'Sipariş Satırı',
  orderlines: 'Satır',
  packagecode: 'Model Kodu',
  partycode: 'Parti Kodu',
  password: 'Şifre',
  plaque: 'Plaka',
  platenumber: 'Plaka',
  price: 'Fiyat',
  products: 'Satır',
  projectcode: 'Proje Kodu',
  quantity: 'Miktar',
  receiver: 'Teslim Alan',
  satirlar: 'Satır',
  sourcewarehouseno: 'Kaynak Depo',
  startdate: 'Başlangıç Tarihi',
  stockcode: 'Stok Kodu',
  targetwarehouseno: 'Hedef Depo',
  tckn: 'TCKN',
  totalamount: 'Toplam Tutar',
  totalquantity: 'Toplam Miktar',
  unitno: 'Birim',
  unitpointer: 'Birim',
  unitprice: 'Birim Fiyat',
  username: 'Kullanıcı Adı',
  warehouseno: 'Depo No',
  warehouseorderlineguid: 'Sipariş Satırı'
};

const INDEXED_SEGMENT_PATTERN = /^([A-Za-z_][A-Za-z0-9_]*)\[(\d+)\]$/;

export function resolveHttpErrorMessage(error: HttpErrorResponse, fallback: string): string {
  if (typeof error.error === 'string' && error.error.trim()) {
    return appendHttpErrorCorrelation(error, error.error.trim());
  }

  if (typeof error.error !== 'object' || error.error === null) {
    return appendHttpErrorCorrelation(error, fallback);
  }

  const body = error.error as Record<string, unknown>;
  const validationMessage = resolveValidationErrors(body['errors']);
  if (validationMessage) {
    return appendHttpErrorCorrelation(error, validationMessage);
  }

  const message = body['message'];
  if (typeof message === 'string' && message.trim()) {
    return appendHttpErrorCorrelation(error, message.trim());
  }

  const detail = body['detail'];
  if (typeof detail === 'string' && detail.trim()) {
    return appendHttpErrorCorrelation(error, detail.trim());
  }

  const title = body['title'];
  if (typeof title === 'string' && title.trim()) {
    return appendHttpErrorCorrelation(error, title.trim());
  }

  return appendHttpErrorCorrelation(error, fallback);
}

export function formatErrorFieldPath(field: string): string {
  let normalized = (field ?? '').trim();
  if (!normalized || normalized === '$') {
    return '';
  }

  if (normalized.startsWith('$.')) {
    normalized = normalized.slice(2);
  }

  const segments = normalized
    .split('.')
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (!segments.length) {
    return '';
  }

  const formattedParts: string[] = [];
  for (const segment of segments) {
    const indexed = INDEXED_SEGMENT_PATTERN.exec(segment);
    if (indexed) {
      const name = indexed[1];
      const index = Number.parseInt(indexed[2], 10);
      if (!Number.isNaN(index) && index >= 0) {
        formattedParts.push(`${translateFieldSegment(name)} ${index + 1}`);
        continue;
      }
    }

    if (segment.toLowerCase() === 'request' && segments.length > 1) {
      continue;
    }

    formattedParts.push(translateFieldSegment(segment));
  }

  return formattedParts.join(' - ');
}

export function appendHttpErrorCorrelation(error: unknown, message: string): string {
  const correlationId = resolveHttpErrorCorrelationId(error);

  if (!correlationId || message.includes(correlationId)) {
    return message;
  }

  return `${message} (Takip No: ${correlationId})`;
}

export function trimToMaxLength(value: string | null | undefined, maxLength: number): string {
  return (value ?? '').trim().slice(0, maxLength);
}

export function combineValidationMessage(
  fallback: string,
  messages: Array<string | null | undefined>
): string {
  const normalizedMessages = messages
    .map((message) => message?.trim() ?? '')
    .filter(Boolean);

  return normalizedMessages.length ? normalizedMessages.join(' ') : fallback;
}

export function maxLengthMessage(
  label: string,
  value: string | null | undefined,
  maxLength: number
): string | null {
  const currentLength = (value ?? '').trim().length;
  return currentLength > maxLength ? `${label} en fazla ${maxLength} karakter olmali.` : null;
}

function resolveValidationErrors(errors: unknown): string {
  if (!errors || typeof errors !== 'object') {
    return '';
  }

  const entries = Object.entries(errors as ValidationErrorsBag);
  if (!entries.length) {
    return '';
  }

  const seen = new Set<string>();
  const resolvedMessages: string[] = [];

  for (const [field, messages] of entries) {
    const label = formatErrorFieldPath(field);
    const messageList = Array.isArray(messages) ? messages : [messages];

    for (const rawMessage of messageList) {
      const trimmed = typeof rawMessage === 'string' ? rawMessage.trim() : '';
      if (!trimmed) {
        continue;
      }

      const formatted =
        !label || trimmed.toLowerCase().startsWith(label.toLowerCase())
          ? trimmed
          : `${label}: ${trimmed}`;

      const dedupeKey = formatted.toLowerCase();
      if (!seen.has(dedupeKey)) {
        seen.add(dedupeKey);
        resolvedMessages.push(formatted);
      }
    }
  }

  if (!resolvedMessages.length) {
    return '';
  }

  if (resolvedMessages.length <= MAX_SUMMARY_ERRORS) {
    return resolvedMessages.join(' ');
  }

  const visible = resolvedMessages.slice(0, MAX_SUMMARY_ERRORS).join(' ');
  const remaining = resolvedMessages.length - MAX_SUMMARY_ERRORS;
  return `${visible} (+${remaining} hata)`;
}

function translateFieldSegment(segment: string): string {
  const compact = segment.trim().replace(/[-_\s]+/g, '').toLowerCase();
  return FIELD_LABELS[compact] ?? segment.trim();
}

function resolveHttpErrorCorrelationId(error: unknown): string {
  if (!error || typeof error !== 'object') {
    return '';
  }

  const httpError = error as {
    error?: unknown;
    headers?: { get(name: string): string | null };
  };

  if (httpError.error && typeof httpError.error === 'object') {
    const body = httpError.error as Record<string, unknown>;
    const bodyCorrelationId =
      readNonEmptyText(body['correlationId']) || readNonEmptyText(body['traceId']);

    if (bodyCorrelationId) {
      return bodyCorrelationId;
    }
  }

  const headers = httpError.headers;
  if (!headers || typeof headers.get !== 'function') {
    return '';
  }

  return (
    readNonEmptyText(headers.get('x-correlation-id')) ||
    readNonEmptyText(headers.get('correlation-id')) ||
    readNonEmptyText(headers.get('x-request-id'))
  );
}

function readNonEmptyText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
