import type { TrendyolGoStoreMappingDto } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';
import type { ITrendyolGoOrderCardView } from './trendyol-go-batch.helpers';

export function buildTrendyolGoOrderExport(
  cards: readonly ITrendyolGoOrderCardView[], stores: readonly TrendyolGoStoreMappingDto[],
  selectedStore: TrendyolGoStoreMappingDto | null, allStores: boolean, stamp: string
) {
  const rows = cards.flatMap(card => {
    const store = stores.find(item => item.storeId === card.storeId) ??
      (!card.storeId && !allStores ? selectedStore : null);
    const common = {
      warehouseNo: store?.warehouseNo ?? null,
      storeName: store?.storeName || (card.storeId ? `Mağaza #${card.storeId}` : '-'),
      orderNumber: card.orderNumber, packageId: card.packageId || '-', status: card.statusLabel,
      orderDate: card.orderDate, customerName: card.customerName,
      delivery: [card.deliveryModel, card.scheduleTypeLabel, card.eta].filter(Boolean).join(' · ') || '-',
      orderTotal: card.totalPriceNumber ?? 0
    };
    if (!card.lines.length) return [{ ...common, productName: '-', brandName: '-', barcode: '-',
      stockCode: '-', quantity: 0, unitPrice: 0, lineTotal: 0, lineStatus: '-' }];
    return card.lines.map(line => ({ ...common,
      productName: line.name, brandName: line.brandName, barcode: line.barcode,
      stockCode: line.stockCode, quantity: line.quantityNumber, unitPrice: line.unitPriceNumber ?? 0,
      lineTotal: line.totalPriceNumber ?? 0, lineStatus: line.status
    }));
  });
  const suffix = allStores ? '-tum-subeler' : selectedStore?.warehouseNo ? `-depo-${selectedStore.warehouseNo}` : '';
  return {
    fileName: `trendyol-go-siparisler${suffix}-${stamp}`,
    sheetName: 'Siparis Kalemleri', rows,
    columns: [
      { label: 'Depo No', value: 'warehouseNo', type: 'number' },
      { label: 'Şube', value: 'storeName', type: 'text' },
      { label: 'Sipariş No', value: 'orderNumber', type: 'text' },
      { label: 'Paket No', value: 'packageId', type: 'text' },
      { label: 'Durum', value: 'status', type: 'text' },
      { label: 'Sipariş Tarihi', value: 'orderDate', type: 'text' },
      { label: 'Müşteri', value: 'customerName', type: 'text' },
      { label: 'Teslimat', value: 'delivery', type: 'text' },
      { label: 'Sipariş Tutarı (TL)', value: 'orderTotal', type: 'number', format: '#,##0.00' },
      { label: 'Ürün Adı', value: 'productName', type: 'text' },
      { label: 'Marka', value: 'brandName', type: 'text' },
      { label: 'Barkod', value: 'barcode', type: 'text' },
      { label: 'Stok Kodu', value: 'stockCode', type: 'text' },
      { label: 'Adet', value: 'quantity', type: 'number', format: '#,##0.###' },
      { label: 'Birim Fiyat (TL)', value: 'unitPrice', type: 'number', format: '#,##0.00' },
      { label: 'Satır Tutarı (TL)', value: 'lineTotal', type: 'number', format: '#,##0.00' },
      { label: 'Kalem Durumu', value: 'lineStatus', type: 'text' }
    ] as const
  };
}
