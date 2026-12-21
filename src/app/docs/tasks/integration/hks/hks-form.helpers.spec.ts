import { hksAt, hksClone, hksEntries, hksFormValue, hksInputType, hksLabel, hksSet } from './hks-form.helpers';

describe('HKS form helpers', () => {
  it('preserves the generated request shape while editing nested arrays', () => {
    const request = hksClone([{ BildirimMalBilgileri: { MalinMiktari: 0 }, UniqueId: '' }]);
    hksSet(request, [0, 'BildirimMalBilgileri', 'MalinMiktari'], hksFormValue(0, '12.5'));
    hksSet(request, [0, 'UniqueId'], 'id-1');
    expect(hksAt(request, [0, 'BildirimMalBilgileri', 'MalinMiktari'])).toBe(12.5);
    expect(request[0].UniqueId).toBe('id-1');
  });

  it('identifies dates, booleans and ordinary text', () => {
    expect(hksInputType('2026-12-21T00:00:00')).toBe('date');
    expect(hksInputType(false)).toBe('checkbox');
    expect(hksInputType('000219')).toBe('text');
    expect(hksFormValue('2026-12-21T00:00:00', '2026-12-22')).toBe('2026-12-22T00:00:00');
  });

  it('shows human labels instead of SOAP method names', () => {
    expect(hksLabel('BildirimServisReferansKunyeler')).toBe('Referans kunyeler');
    expect(hksLabel('MalinMiktari')).toBe('Miktar');
    expect(hksEntries(null)).toEqual([]);
  });
});
