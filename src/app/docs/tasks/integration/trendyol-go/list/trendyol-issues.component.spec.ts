import {issueGroups,retryTargets} from './trendyol-issues.component';
import type {TrendyolIssueRow} from '../../../../../core/api/module-services/entegrasyon-islemleri.service';

describe('Trendyol hata merkezi', () => {
  const row: TrendyolIssueRow = {storeId:1,warehouseNo:101,stockCode:'001',barcode:'B1',
    cause:'CATALOG_PRODUCT_NOT_FOUND',state:'Ready',targetBarcode:'B2',kind:'PriceStock'};

  it('groups stores and separates different actions', () => {
    const groups=issueGroups([row,{...row,storeId:2,warehouseNo:102},{...row,state:'Locked'}]);
    expect(groups.length).toBe(2);
    expect(groups[0].stores.size).toBe(2);
  });

  it('only retries verified prices once per destination and barcode', () => {
    const targets=retryTargets([row,row,{...row,storeId:2},{...row,storeId:3,kind:'StockOnly'},
      {...row,storeId:4,state:'Locked'}, {...row,storeId:5,state:'Unknown'},{...row,storeId:6,kind:'SaleStatus'}]);
    expect([...targets.keys()]).toEqual([1,2]);
    expect([...targets.get(1)!]).toEqual(['B2']);
  });
});
