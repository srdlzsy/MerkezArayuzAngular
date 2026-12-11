import {
  isDecimalQuantityUnit,
  normalizeQuantityUnitName,
  resolveQuantityInputMin,
  resolveQuantityInputMode,
  resolveQuantityInputStep
} from './quantity-step.helpers';

describe('quantity-step.helpers', () => {
  it('normalizes Turkish unit names and removes punctuation', () => {
    expect(normalizeQuantityUnitName('  adet  ')).toBe('ADET');
    expect(normalizeQuantityUnitName('KİLO')).toBe('KILO');
    expect(normalizeQuantityUnitName('kg.')).toBe('KG');
    expect(normalizeQuantityUnitName('LİTRE')).toBe('LITRE');
    expect(normalizeQuantityUnitName('')).toBe('');
    expect(normalizeQuantityUnitName(null)).toBe('');
  });

  it('uses integer step and numeric mode for count units', () => {
    for (const unit of ['ADET', 'adet', 'AD', 'KOLİ', 'PAKET', 'KASA', 'KUTU', 'DEMET', 'BAĞ']) {
      expect(isDecimalQuantityUnit(unit)).toBeFalse();
      expect(resolveQuantityInputStep(unit, 10)).toBe('1');
      expect(resolveQuantityInputMode(unit, 10)).toBe('numeric');
      expect(resolveQuantityInputMin(unit, true, 10)).toBe('0');
      expect(resolveQuantityInputMin(unit, false, 10)).toBe('1');
    }
  });

  it('uses 0.001 step and decimal mode for weight, volume, and length units', () => {
    for (const unit of ['KG', 'kg.', 'KİLO', 'KILOGRAM', 'GR', 'GRAM', 'LT', 'LİTRE', 'ML', 'MT', 'METRE', 'M2', 'M3', 'TON']) {
      expect(isDecimalQuantityUnit(unit)).toBeTrue();
      expect(resolveQuantityInputStep(unit, 10)).toBe('0.001');
      expect(resolveQuantityInputMode(unit, 10)).toBe('decimal');
      expect(resolveQuantityInputMin(unit, true, 10)).toBe('0');
      expect(resolveQuantityInputMin(unit, false, 10)).toBe('0.001');
    }
  });

  it('falls back to 0.001 when unit is empty or reference quantity is already fractional', () => {
    expect(resolveQuantityInputStep('', 10)).toBe('0.001');
    expect(resolveQuantityInputStep(undefined, 10)).toBe('0.001');
    expect(resolveQuantityInputStep('ADET', 10.5)).toBe('0.001');
    expect(resolveQuantityInputMin('ADET', false, 10.5)).toBe('0.001');
    expect(resolveQuantityInputMode('ADET', 10.5)).toBe('decimal');
  });
});
