import { duplicateOrderLineMessage, orderSearchKey } from './warehouse-order-lines';

describe('warehouse order lines', () => {
  const line = { stokKodu: '031720', modelKodu: '', aciklama: '', quantity: 24 };

  it('identifies repeated stock using the original draft row numbers', () => {
    const message = duplicateOrderLineMessage([
      line,
      { ...line, quantity: 0 },
      { ...line, stokKodu: ' 031720 ', quantity: 12 },
    ]);
    expect(message).toContain('031720');
    expect(message).toContain('1. ve 3.');
  });

  it('preserves distinct codes and business details', () => {
    expect(duplicateOrderLineMessage([
      line, { ...line, stokKodu: '31720' }, { ...line, aciklama: 'Ek' },
      { ...line, modelKodu: 'A' }, { ...line, quantity: 0 },
    ])).toBe('');
  });

  it('does not hide different units when listing alternate barcodes', () => {
    expect(orderSearchKey(' ab ', 'adet')).toBe(orderSearchKey('AB', ' ADET '));
    expect(orderSearchKey('ab', 'ADET')).not.toBe(orderSearchKey('AB', 'KOLI'));
  });
});
