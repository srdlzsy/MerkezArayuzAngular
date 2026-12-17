import type { IEtiketBasimProduct } from '@interfaces';

export type PromoCardStyle = 'framed' | 'solid';

export interface PromoHeadlinePreset {
  readonly label: string;
  readonly value: string;
}

export const PROMO_HEADLINE_PRESETS: readonly PromoHeadlinePreset[] = [
  { label: '1 Alana 1 Bedava', value: '1 ALANA 1 BEDAVA' },
  { label: 'Aynı Üründen 1+1', value: 'AYNI ÜRÜNDEN 1 ALANA 1 BEDAVA' },
  { label: '2 Alana 1 Bedava', value: '2 ALANA 1 BEDAVA' },
  { label: '3 Al 2 Öde', value: '3 AL 2 ÖDE' },
  { label: '2. Ürün %50 İndirimli', value: '2. ÜRÜN %50 İNDİRİMLİ' },
  { label: 'Kasada İndirim', value: 'KASADA İNDİRİM' }
];

export const DEFAULT_PROMO_HEADLINE = '1 ALANA 1 BEDAVA';

export const PROMO_TEXT_LIMITS = {
  bannerTitle: 80,
  headline: 60,
  subtext: 100,
  dateRange: 50
} as const;

export function createPromoSampleProduct(
  overrides: Partial<IEtiketBasimProduct> = {}
): IEtiketBasimProduct {
  return {
    package: '',
    packageFactor: '',
    lastUpdateDate: '2026-12-14',
    barcodeContent: '',
    bulkSaleTaxRate: 20,
    retailSaleTaxRate: 20,
    productCode: '023694',
    productName: 'GLİNT BİTKİSEL BANYO 1000ML PAS KİREÇ SÖKÜCÜ',
    barcode: '8684451439897',
    oldPrice: 99,
    price: 99,
    priceChangeDate: '2026-12-14 11:49',
    supplierCode: '',
    isClosedToSale: 0,
    isClosedToOrder: 0,
    isClosedToReceiving: 0,
    isPassive: false,
    unitName: 'ADET',
    unitName2: '',
    typeCode: '',
    isDomestic: 1,
    origin: 'TÜRKİYE',
    unitPriceFactor: 99,
    alternativeUnitName: 'LİTRE',
    pluNo: 0,
    sectorCode: '',
    shelfLife: 0,
    type: '',
    orderGuid: null,
    canBeCalled: true,
    quantity: 1,
    deliveredQuantity: 0,
    documentOrderNo: 0,
    categoryCode: '',
    promotionPrice: 0,
    expirationDate: '',
    ...overrides
  };
}

export function formatPromoPrice(value: number | null | undefined): string {
  const numeric = Number(value ?? 0);
  if (!Number.isFinite(numeric)) {
    return '0,00';
  }

  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(numeric);
}

export function resolvePromoDisplayPrice(
  product: IEtiketBasimProduct | null | undefined
): number {
  const candidates = [
    product?.price,
    product?.promotionPrice,
    product?.promotion?.normalPrice,
    product?.promotion?.promotionPrice
  ];

  for (const candidate of candidates) {
    const numeric = Number(candidate ?? 0);
    if (Number.isFinite(numeric) && numeric > 0) {
      return numeric;
    }
  }

  return 0;
}

export function formatPromoShortDate(value: string | null | undefined): string {
  const normalized = value?.trim();
  if (!normalized) {
    return '';
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(normalized);
  if (isoMatch) {
    return `${isoMatch[3]}.${isoMatch[2]}.${isoMatch[1]}`;
  }

  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return normalized;
  }

  return new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(parsed);
}

export function resolvePromoHeadline(
  product: IEtiketBasimProduct | null | undefined,
  customHeadline: string | null | undefined,
  fallback = DEFAULT_PROMO_HEADLINE
): string {
  const custom = customHeadline?.trim();
  if (custom) {
    return custom;
  }

  const fromCampaignText = product?.promotion?.campaignText?.trim();
  if (fromCampaignText) {
    return fromCampaignText;
  }

  const fromPromotionName = product?.promotion?.promotionName?.trim();
  if (fromPromotionName) {
    return fromPromotionName;
  }

  return fallback;
}

export function resolvePromoSubtext(
  product: IEtiketBasimProduct | null | undefined,
  customSubtext: string | null | undefined
): string {
  const custom = customSubtext?.trim();
  if (custom) {
    return custom;
  }

  const effectiveUnitPrice = Number(product?.promotion?.effectiveUnitPrice ?? 0);
  const price = Number(product?.price ?? 0);
  if (
    Number.isFinite(effectiveUnitPrice) &&
    effectiveUnitPrice > 0 &&
    Number.isFinite(price) &&
    price > 0 &&
    effectiveUnitPrice < price - 0.005
  ) {
    return `Kampanyalı Birim: ${formatPromoPrice(effectiveUnitPrice)} TL`;
  }

  return '';
}

export function resolvePromoDateRange(
  product: IEtiketBasimProduct | null | undefined,
  customDateRange: string | null | undefined
): string {
  const custom = customDateRange?.trim();
  if (custom) {
    return custom;
  }

  const startDate = formatPromoShortDate(product?.promotion?.startDate);
  const endDate = formatPromoShortDate(
    product?.promotion?.expirationDate || product?.expirationDate
  );

  if (startDate && endDate) {
    return `${startDate} - ${endDate}`;
  }

  if (endDate) {
    return `Son Tarih: ${endDate}`;
  }

  if (startDate) {
    return `Başlangıç: ${startDate}`;
  }

  return '';
}

export function formatPromoPriceChangeDate(value: string | null | undefined): string {
  const normalized = value?.trim();
  if (!normalized) {
    return '-';
  }

  const dateTimeMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::\d{2})?)?$/.exec(
    normalized
  );
  if (dateTimeMatch) {
    const datePart = `${dateTimeMatch[3]}.${dateTimeMatch[2]}.${dateTimeMatch[1]}`;
    return dateTimeMatch[4] ? `${datePart} ${dateTimeMatch[4]}:${dateTimeMatch[5]}` : datePart;
  }

  return normalized;
}
