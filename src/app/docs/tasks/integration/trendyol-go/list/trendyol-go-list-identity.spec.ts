import { trendGoTrackBy } from './trendyol-go-list-identity';

describe('Trendyol Go list identity', () => {
  it('tracks leaf categories by categoryId', () => {
    expect(trendGoTrackBy.trendyolCategory(0, { categoryId: 123 })).toBe(123);
    expect(trendGoTrackBy.trendyolCategory(1, { categoryId: 456 })).toBe(456);
  });
});
