import type {
  ITrendyolGoBrandMappingApiDto,
  ITrendyolGoCatalogPreviewItemApiDto,
  ITrendyolGoCategoryMappingApiDto,
  ITrendyolGoDirectPriceStockItemApiDto,
  ITrendyolGoMikroLookupItemApiDto,
  ITrendyolGoPriceStockPreviewItemApiDto,
  ITrendyolGoProductBrandOverrideApiDto,
  ITrendyolGoProductCategoryOverrideApiDto
} from '@interfaces';
import type { TrendyolGoStoreMappingDto } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';
import type {
  ITrendyolGoBatchItemRowView,
  ITrendyolGoClaimCardView,
  ITrendyolGoOrderLineView,
  ITrendyolGoStoreProductView
} from './trendyol-go-batch.helpers';

export function indexStores(stores: readonly TrendyolGoStoreMappingDto[]): {
  byId: Map<number, TrendyolGoStoreMappingDto>;
  byWarehouseNo: Map<number, TrendyolGoStoreMappingDto>;
} {
  const byId = new Map<number, TrendyolGoStoreMappingDto>();
  const byWarehouseNo = new Map<number, TrendyolGoStoreMappingDto>();
  for (const store of stores) {
    byId.set(store.storeId, store);
    if (!byWarehouseNo.has(store.warehouseNo)) byWarehouseNo.set(store.warehouseNo, store);
  }
  return { byId, byWarehouseNo };
}

export const trendGoTrackBy = {
  store: (_: number, store: TrendyolGoStoreMappingDto): number => store.storeId,
  orderLine: (index: number, line: ITrendyolGoOrderLineView): string => `${line.barcode || line.name || 'line'}-${index}`,
  claim: (index: number, claim: ITrendyolGoClaimCardView): string => claim.claimId || claim.orderNumber || `claim-${index}`,
  claimItem: (index: number, item: ITrendyolGoClaimCardView['items'][number]): string => item.claimLineItemId || `${item.barcode}-${index}`,
  storeProduct: (index: number, prod: ITrendyolGoStoreProductView): string => prod.barcode || prod.stockCode || `prod-${index}`,
  priceStockPreviewItem: (index: number, item: ITrendyolGoPriceStockPreviewItemApiDto): string => item.barcode || item.stockCode || `ps-${index}`,
  string: (_: number, value: string): string => value,
  brandOption: (_: number, brand: { id: number }): number => brand.id,
  mikroLookup: (_: number, item: ITrendyolGoMikroLookupItemApiDto): string => item.code,
  brandMapping: (_: number, item: ITrendyolGoBrandMappingApiDto): string => item.mikroBrandCode,
  categoryMapping: (_: number, item: ITrendyolGoCategoryMappingApiDto): string => String(item.id || `${item.mikroCategoryCode}|${item.mikroMainGroupCode ?? ''}`),
  productOverride: (_: number, item: ITrendyolGoProductCategoryOverrideApiDto): string => item.stockCode,
  productBrandOverride: (_: number, item: ITrendyolGoProductBrandOverrideApiDto): string => item.stockCode,
  trendyolCategory: (_: number, category: { categoryId: number }): number => category.categoryId,
  quickMappingGroup: (_: number, group: { key: string }): string => group.key,
  directItem: (_: number, item: ITrendyolGoDirectPriceStockItemApiDto): string => item.barcode,
  catalogItem: (index: number, item: ITrendyolGoCatalogPreviewItemApiDto): string => item.barcode || item.stockCode || `catalog-${index}`,
  batchDetailItem: (index: number, item: ITrendyolGoBatchItemRowView): string => `${item.barcode || item.stockCode || 'row'}-${index}`
};
