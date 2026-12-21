import { filterDocumentLines } from './mikro-editor-list-helpers';

describe('Mikro editor line filtering', () => {
  it('preserves original line indexes after filtering', () => {
    const lines = [
      { stockCode: 'A', stockName: 'Elma' },
      { stockCode: 'B', stockName: 'Üzüm' },
      { stockCode: 'C', stockName: 'Armut' }
    ];

    expect(filterDocumentLines(lines, 'üzüm')).toEqual([{ line: lines[1], index: 1 }]);
    expect(filterDocumentLines(lines, '')).toEqual(lines.map((line, index) => ({ line, index })));
  });
});
