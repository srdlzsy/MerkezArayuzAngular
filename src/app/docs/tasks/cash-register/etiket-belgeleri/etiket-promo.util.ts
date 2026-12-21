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

export const PROMO_TOP_FOLD_OPTIONS: readonly number[] = [0, 15, 20, 25, 30, 35, 40, 45];
export const DEFAULT_PROMO_TOP_FOLD_MM = 25;
export const MAX_A4_DUAL_BRAND_TOP_FOLD_MM = 30;

export const PROMO_TEXT_LIMITS = {
  bannerTitle: 60,
  headline: 48,
  subtext: 64,
  dateRange: 36,
  eyebrow: 34,
  body: 180,
  price: 14,
  unit: 16
} as const;

export interface AnnouncementPosterPreset {
  readonly label: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly body: string;
  readonly subtext: string;
}

export const ANNOUNCEMENT_POSTER_PRESETS: readonly AnnouncementPosterPreset[] = [
  {
    label: 'Kasa Kapalı',
    eyebrow: 'BİLGİLENDİRME',
    title: 'KASAMIZ KAPALIDIR',
    body: 'LÜTFEN DİĞER KASAMIZI KULLANINIZ',
    subtext: 'ANLAYIŞINIZ İÇİN TEŞEKKÜR EDERİZ'
  },
  {
    label: 'Çalışma Saatleri',
    eyebrow: 'MAĞAZA BİLGİSİ',
    title: 'ÇALIŞMA SAATLERİMİZ',
    body: 'HER GÜN\n08:30 - 21:30',
    subtext: 'KEYİFLİ ALIŞVERİŞLER DİLERİZ'
  },
  {
    label: 'Poşet Bilgilendirme',
    eyebrow: 'ÇEVRE BİLGİLENDİRME',
    title: 'PLASTİK POŞET ÜCRETLİDİR',
    body: 'DOĞAYI KORUYALIM\nBEZ ÇANTA KULLANALIM',
    subtext: 'MEVZUAT GEREĞİ ÜCRETLENDİRİLMEKTEDİR'
  },
  {
    label: 'Temassız Ödeme',
    eyebrow: 'ÖDEME BİLGİSİ',
    title: 'TÜM KARTLAR GEÇERLİDİR',
    body: 'KREDİ KARTI, BANKA KARTI VE\nTEMASSIZ ÖDEME YAPABİLİRSİNİZ',
    subtext: 'HIZLI VE GÜVENLİ ALIŞVERİŞ'
  },
  {
    label: 'Yeni Ürün',
    eyebrow: 'REYONUMUZDA',
    title: 'YENİ ÜRÜNLERİMİZ GELDİ',
    body: 'SEÇKİN LEZZETLER VE TAZE ÇEŞİTLER\nREYONUMUZDA SİZLERİ BEKLİYOR',
    subtext: 'STOKLARLA SINIRLIDIR'
  },
  {
    label: 'Reyon Düzenlemesi',
    eyebrow: 'DİKKAT',
    title: 'REYON DÜZENLEMESİ',
    body: 'GEÇİCİ RAHATSIZLIK İÇİN\nÖZÜR DİLERİZ',
    subtext: 'ANLAYIŞINIZ İÇİN TEŞEKKÜR EDERİZ'
  }
];

export const PRICE_POSTER_RIBBON_PRESETS: readonly string[] = [
  'HAFTANIN FIRSATI',
  'ŞOK FİYAT',
  'MANAV FIRSATI',
  'GÜNÜN FIRSATI',
  'ÖZEL FİYAT',
  'BÜYÜK İNDİRİM'
];

export const POSTER_UNIT_OPTIONS: readonly string[] = ['ADET', 'KG', 'PAKET', 'LİTRE', 'KOLİ'];

export function parsePromoPrice(value: string): number | null {
  const normalized = value.trim().replace(/\s+/g, '');

  if (!normalized) {
    return null;
  }

  const groupedTurkish = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/;
  const plainNumber = /^\d+(?:[.,]\d{1,2})?$/;

  if (!groupedTurkish.test(normalized) && !plainNumber.test(normalized)) {
    return null;
  }

  const numericText = groupedTurkish.test(normalized)
    ? normalized.replaceAll('.', '').replace(',', '.')
    : normalized.replace(',', '.');
  const parsed = Number(numericText);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function validatePromoPosterPrice(priceText: string, oldPriceText: string, required: boolean): string {
  const price = parsePromoPrice(priceText);
  const oldPrice = parsePromoPrice(oldPriceText);
  if (required && price === null) {
    return 'Yazdırmak için sıfırdan büyük geçerli bir satış fiyatı girin.';
  }
  if (priceText.trim() && price === null) {
    return 'Satış fiyatını 99,90 veya 1.249,90 biçiminde girin.';
  }
  if (oldPriceText.trim() && price === null) {
    return 'Eski fiyat kullanmak için geçerli bir satış fiyatı da girin.';
  }
  if (oldPriceText.trim() && oldPrice === null) {
    return 'Eski fiyatı 149,90 veya 1.499,90 biçiminde girin.';
  }
  if (price !== null && oldPrice !== null && oldPrice <= price) {
    return 'Eski fiyat, satış fiyatından büyük olmalıdır.';
  }
  return '';
}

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

export const BRAND_DISCOUNT_RATE_PRESETS: readonly PromoHeadlinePreset[] = [
  { label: '%10', value: '%10 İNDİRİM' },
  { label: '%15', value: '%15 İNDİRİM' },
  { label: '%20', value: '%20 İNDİRİM' },
  { label: '%25', value: '%25 İNDİRİM' },
  { label: '%30', value: '%30 İNDİRİM' },
  { label: '%35', value: '%35 İNDİRİM' },
  { label: '%40', value: '%40 İNDİRİM' },
  { label: '%50', value: '%50 İNDİRİM' },
  { label: '1 Alana 1 Bedava', value: '1 ALANA 1 BEDAVA' }
];

export const BRAND_TITLE_SUFFIXES: readonly string[] = [
  'MARKALI ÜRÜNLERDE',
  'ÇEŞİTLERİNDE',
  'ÜRÜNLERİNDE'
];

export const BRAND_DISCOUNT_SUBTEXT_PRESETS: readonly PromoHeadlinePreset[] = [
  {
    label: 'Fiyatlar etiketlere yansıtılmıştır',
    value: 'FİYATLAR ETİKETLERE YANSITILMIŞTIR'
  },
  {
    label: 'Kasada indirim uygulanır',
    value: 'KASADA İNDİRİM UYGULANIR'
  },
  {
    label: 'Stoklarla sınırlıdır',
    value: 'STOKLARLA SINIRLIDIR'
  }
];

export const DEFAULT_BRAND_DISCOUNT_TITLE = 'SİNBO MARKALI ÜRÜNLERDE';
export const DEFAULT_BRAND_DISCOUNT_HEADLINE = '%40 İNDİRİM';
export const DEFAULT_BRAND_DISCOUNT_SUBTEXT = 'FİYATLAR ETİKETLERE YANSITILMIŞTIR';

export function applyBrandTitleSuffix(currentTitle: string, suffix: string): string {
  const normalizedSuffix = suffix.trim().toLocaleUpperCase('tr-TR');
  let base = currentTitle.trim().toLocaleUpperCase('tr-TR');

  for (const existingSuffix of BRAND_TITLE_SUFFIXES) {
    if (base.endsWith(` ${existingSuffix}`)) {
      base = base.slice(0, -(existingSuffix.length + 1)).trim();
      break;
    }
    if (base === existingSuffix) {
      base = '';
      break;
    }
  }

  return base ? `${base} ${normalizedSuffix}` : normalizedSuffix;
}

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
