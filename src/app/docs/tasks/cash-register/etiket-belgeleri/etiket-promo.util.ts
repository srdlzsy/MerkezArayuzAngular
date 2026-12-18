import type { IEtiketBasimProduct } from '@interfaces';

export type PromoCardStyle = 'framed' | 'solid';

export interface PromoHeadlinePreset {
  readonly label: string;
  readonly value: string;
}

export interface PromoHeadlineDisplay {
  readonly eyebrow: string;
  readonly lines: readonly string[];
  readonly sizeClass: '' | 'is-medium' | 'is-long' | 'is-extra-long';
}

export const PROMO_TOP_FOLD_OPTIONS: readonly number[] = [0, 20, 25, 30, 35];
export const DEFAULT_PROMO_TOP_FOLD_MM = 25;

export const PROMO_TEXT_LIMITS = {
  bannerTitle: 60,
  headline: 48,
  subtext: 64,
  dateRange: 36
} as const;

export const PROMO_HEADLINE_PRESETS: readonly PromoHeadlinePreset[] = [
  { label: '1 Alana 1 Bedava', value: '1 ALANA 1 BEDAVA' },
  { label: 'Aynı Üründen 1+1', value: 'AYNI ÜRÜNDEN 1 ALANA 1 BEDAVA' },
  { label: '2 Alana 1 Bedava', value: '2 ALANA 1 BEDAVA' },
  { label: '3 Al 2 Öde', value: '3 AL 2 ÖDE' },
  { label: '2. Ürün %50 İndirimli', value: '2. ÜRÜN %50 İNDİRİMLİ' },
  { label: '%20 İndirim', value: '%20 İNDİRİM' },
  { label: '%30 İndirim', value: '%30 İNDİRİM' },
  { label: '%40 İndirim', value: '%40 İNDİRİM' },
  { label: '%50 İndirim', value: '%50 İNDİRİM' },
  { label: 'Kasada İndirim', value: 'KASADA İNDİRİM' }
];

export const DEFAULT_PROMO_HEADLINE = '1 ALANA 1 BEDAVA';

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
    promotionPrice: 49.5,
    expirationDate: '03.01.2027',
    promotion: {
      isActive: true,
      promotionCode: 'ORNEK-1+1',
      promotionType: 'BuyXGetY',
      promotionName: '1 Alana 1 Bedava',
      description: '',
      campaignText: '1 ALANA 1 BEDAVA',
      requiredQuantity: 2,
      discountedQuantity: 1,
      discountType: 'Percentage',
      discountValue: 100,
      normalPrice: 99,
      promotionPrice: 99,
      effectiveUnitPrice: 49.5,
      discountRate: 50,
      discountAmount: 49.5,
      startDate: '2026-12-16',
      expirationDate: '2027-01-03'
    },
    ...overrides
  };
}

export function normalizePromoTopFoldMm(value: number | string | null | undefined): number {
  const numeric = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(numeric)) {
    return DEFAULT_PROMO_TOP_FOLD_MM;
  }

  return Math.min(45, Math.max(0, Math.round(numeric)));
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

  const trDateMatch = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(normalized);
  if (trDateMatch) {
    return `${trDateMatch[1]}.${trDateMatch[2]}.${trDateMatch[3]}`;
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
    return custom.slice(0, PROMO_TEXT_LIMITS.headline);
  }

  const fromCampaignText = product?.promotion?.campaignText?.trim();
  if (fromCampaignText) {
    return fromCampaignText.slice(0, PROMO_TEXT_LIMITS.headline);
  }

  const fromPromotionName = product?.promotion?.promotionName?.trim();
  if (fromPromotionName) {
    return fromPromotionName.slice(0, PROMO_TEXT_LIMITS.headline);
  }

  return fallback.slice(0, PROMO_TEXT_LIMITS.headline);
}

export function buildPromoHeadlineDisplay(rawHeadline: string): PromoHeadlineDisplay {
  const cleaned = rawHeadline.trim().replace(/\s+/g, ' ');
  const upper = cleaned.toLocaleUpperCase('tr-TR');

  if (!upper) {
    return {
      eyebrow: 'FIRSAT KAMPANYASI',
      lines: ['1 ALANA', '1 BEDAVA'],
      sizeClass: ''
    };
  }

  let eyebrow = 'FIRSAT KAMPANYASI';
  let core = upper;

  if (core.startsWith('AYNI ÜRÜNDEN ')) {
    eyebrow = 'AYNI ÜRÜNDEN';
    core = core.slice('AYNI ÜRÜNDEN '.length).trim();
  } else if (core.startsWith('AYNI URUNDEN ')) {
    eyebrow = 'AYNI ÜRÜNDEN';
    core = core.slice('AYNI URUNDEN '.length).trim();
  }

  const buyGetMatch = /^(\d+\s*ALANA)\s+(\d+\s*BEDAVA)$/.exec(core);
  if (buyGetMatch) {
    return {
      eyebrow,
      lines: [buyGetMatch[1], buyGetMatch[2]],
      sizeClass: ''
    };
  }

  const buyPayMatch = /^(\d+\s*AL)\s+(\d+\s*(?:ÖDE|ODE))$/.exec(core);
  if (buyPayMatch) {
    return {
      eyebrow,
      lines: [buyPayMatch[1], buyPayMatch[2]],
      sizeClass: ''
    };
  }

  const secondItemMatch = /^(2\.\s*(?:ÜRÜN|URUN))\s+(.+)$/.exec(core);
  if (secondItemMatch) {
    return {
      eyebrow,
      lines: [secondItemMatch[1], secondItemMatch[2]],
      sizeClass: 'is-medium'
    };
  }

  const words = core.split(' ');
  if (words.length === 2 && core.length <= 18) {
    return {
      eyebrow,
      lines: [words[0], words[1]],
      sizeClass: core.length > 14 ? 'is-medium' : ''
    };
  }

  const sizeClass: PromoHeadlineDisplay['sizeClass'] =
    core.length > 38
      ? 'is-extra-long'
      : core.length > 26
        ? 'is-long'
        : core.length > 16
          ? 'is-medium'
          : '';

  return {
    eyebrow,
    lines: [core],
    sizeClass
  };
}

export function resolvePromoSubtext(
  product: IEtiketBasimProduct | null | undefined,
  customSubtext: string | null | undefined
): string {
  const custom = customSubtext?.trim();
  if (custom) {
    return custom.slice(0, PROMO_TEXT_LIMITS.subtext);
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
    return custom.slice(0, PROMO_TEXT_LIMITS.dateRange);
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
