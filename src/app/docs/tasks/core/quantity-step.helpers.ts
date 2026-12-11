const DECIMAL_QUANTITY_UNITS = new Set<string>([
  'KG',
  'KILO',
  'KILOGRAM',
  'KGR',
  'GR',
  'GRAM',
  'GRM',
  'G',
  'MG',
  'TON',
  'T',
  'LT',
  'LTR',
  'LITRE',
  'L',
  'ML',
  'CL',
  'DL',
  'CC',
  'MT',
  'MTR',
  'METRE',
  'M',
  'CM',
  'MM',
  'KM',
  'M2',
  'CM2',
  'METREKARE',
  'M3',
  'DM3',
  'CM3',
  'METREKUP'
]);

const TURKISH_ASCII_MAP: Readonly<Record<string, string>> = {
  Ç: 'C',
  Ğ: 'G',
  İ: 'I',
  Ö: 'O',
  Ş: 'S',
  Ü: 'U'
};

export type QuantityInputStep = '1' | '0.001';
export type QuantityInputMin = '0' | '1' | '0.001';
export type QuantityInputMode = 'numeric' | 'decimal';

export function normalizeQuantityUnitName(unitName: string | null | undefined): string {
  const trimmed = unitName?.trim();

  if (!trimmed) {
    return '';
  }

  return trimmed
    .toLocaleUpperCase('tr-TR')
    .replace(/[ÇĞİÖŞÜ]/g, (char) => TURKISH_ASCII_MAP[char] ?? char)
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isDecimalQuantityUnit(unitName: string | null | undefined): boolean {
  const normalized = normalizeQuantityUnitName(unitName);

  if (!normalized) {
    return false;
  }

  return DECIMAL_QUANTITY_UNITS.has(normalized);
}

function hasFractionalNumber(value: number | null | undefined): boolean {
  return typeof value === 'number' && Number.isFinite(value) && !Number.isInteger(value);
}

export function resolveQuantityInputStep(
  unitName: string | null | undefined,
  referenceQuantity?: number | null
): QuantityInputStep {
  const normalized = normalizeQuantityUnitName(unitName);

  if (!normalized || isDecimalQuantityUnit(normalized) || hasFractionalNumber(referenceQuantity)) {
    return '0.001';
  }

  return '1';
}

export function resolveQuantityInputMin(
  unitName: string | null | undefined,
  allowZero: boolean,
  referenceQuantity?: number | null
): QuantityInputMin {
  if (allowZero) {
    return '0';
  }

  return resolveQuantityInputStep(unitName, referenceQuantity) === '1' ? '1' : '0.001';
}

export function resolveQuantityInputMode(
  unitName: string | null | undefined,
  referenceQuantity?: number | null
): QuantityInputMode {
  return resolveQuantityInputStep(unitName, referenceQuantity) === '1' ? 'numeric' : 'decimal';
}
