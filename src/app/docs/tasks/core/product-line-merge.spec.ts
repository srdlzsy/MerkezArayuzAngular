import { productLineConflict } from './product-line-merge';

describe('productLineConflict', () => {
  it('accepts equivalent piece units and preserves measured units', () => {
    expect(productLineConflict({ birim: ' ad ' }, 'ADET')).toBeNull();
    expect(productLineConflict({ birim: 'TANE' }, 'ad')).toBeNull();
    expect(productLineConflict({ birim: 'kg' }, 'KG')).toBeNull();
  });

  it('rejects mixed units and unresolved quantities', () => {
    expect(productLineConflict({ birim: 'KG' }, 'AD')).toContain('Birim');
    expect(productLineConflict({ birim: '' }, 'AD')).toContain('Birim');
    expect(productLineConflict({ birim: 'AD' }, undefined)).toContain('Birim');
  });

  it('keeps known prices separate and permits filling a missing price', () => {
    expect(productLineConflict({ birim: 'AD', birimFiyati: 35 }, 'AD', 40)).toContain('fiyat');
    expect(productLineConflict({ birim: 'AD', birimFiyati: 35 }, 'AD', 35)).toBeNull();
    expect(productLineConflict({ birim: 'AD', birimFiyati: null }, 'AD', 40)).toBeNull();
  });
});
