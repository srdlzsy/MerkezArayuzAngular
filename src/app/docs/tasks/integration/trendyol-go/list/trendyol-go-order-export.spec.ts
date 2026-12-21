import { buildTrendyolGoOrderCardView } from './trendyol-go-batch.helpers';
import { buildTrendyolGoOrderExport } from './trendyol-go-order-export';

describe('Trendyol Go order export scope', () => {
  const store = { storeId: 1, storeName: 'Selected', warehouseNo: 110 };
  it('does not assign an unknown different store to the currently selected warehouse', () => {
    const card = buildTrendyolGoOrderCardView({ orderNumber: 'ORDER', storeId: 2 });
    const result = buildTrendyolGoOrderExport([card], [store], store, false, '2026-12-21');
    expect(result.rows[0].warehouseNo).toBeNull();
    expect(result.rows[0].storeName).toBe('Mağaza #2');
    expect(result.columns.length).toBe(17);
  });
  it('uses the captured warehouse for older records that omit a store id', () => {
    const card = buildTrendyolGoOrderCardView({ orderNumber: 'ORDER' });
    const result = buildTrendyolGoOrderExport([card], [store], store, false, '2026-12-21');
    expect(result.rows[0].warehouseNo).toBe(110);
    expect(result.fileName).toContain('depo-110');
  });
});
