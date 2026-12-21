export type TrendyolGoView = 'orders' | 'claims' | 'price-stock' | 'store-products' |
  'catalog-sync' | 'workflows' | 'management' | 'advanced';

export const TRENDYOL_GO_TABS: readonly {
  view: TrendyolGoView; label: string; icon: string; group: 'operations' | 'management';
}[] = [
  { view: 'orders', label: 'Siparişler', icon: 'fa-bag-shopping', group: 'operations' },
  { view: 'claims', label: 'İadeler', icon: 'fa-rotate-left', group: 'operations' },
  { view: 'store-products', label: 'Mağaza Ürünleri', icon: 'fa-store', group: 'operations' },
  { view: 'price-stock', label: 'Fiyat ve Stok', icon: 'fa-tags', group: 'operations' },
  { view: 'workflows', label: 'İşlem Takibi', icon: 'fa-layer-group', group: 'operations' },
  { view: 'catalog-sync', label: 'Katalog', icon: 'fa-boxes-stacked', group: 'management' },
  { view: 'management', label: 'Ayarlar ve Eşleştirmeler', icon: 'fa-gear', group: 'management' },
  { view: 'advanced', label: 'Teknik İşlemler', icon: 'fa-sliders', group: 'management' }
];

export const VIEW_PERMISSION_ACTIONS: Record<TrendyolGoView, { view: string; manage: string }> = {
  orders: { view: 'orders-view', manage: 'orders-manage' },
  claims: { view: 'claims-view', manage: 'claims-manage' },
  'price-stock': { view: 'price-stock-view', manage: 'price-stock-manage' },
  'store-products': { view: 'store-products-view', manage: 'store-products-manage' },
  'catalog-sync': { view: 'catalog-view', manage: 'catalog-manage' },
  workflows: { view: 'workflows-view', manage: 'workflows-manage' },
  management: { view: 'management-view', manage: 'management-manage' },
  advanced: { view: 'advanced-view', manage: 'advanced-manage' }
};
