import type { MikroDocumentCandidateDto } from '@interfaces';

export type EditorTab =
  | 'price-changes'
  | 'stock-card'
  | 'warehouse-card'
  | 'customer-card'
  | 'stock-movement'
  | 'inventory-count'
  | 'customer-movement'
  | 'company-order'
  | 'warehouse-order'
  | 'banknote-track';

export type BusyAction =
  | 'document-search'
  | 'stock-search'
  | 'stock-detail'
  | 'stock-save'
  | 'warehouse-card-search'
  | 'warehouse-card-detail'
  | 'warehouse-card-save'
  | 'customer-card-search'
  | 'customer-card-detail'
  | 'customer-card-save'
  | 'sales-price-load'
  | 'sales-price-save'
  | 'sales-price-bulk-save'
  | 'sales-price-delete'
  | 'movement-load'
  | 'movement-save'
  | 'movement-delete'
  | 'inventory-count-load'
  | 'inventory-count-save'
  | 'customer-load'
  | 'customer-save'
  | 'customer-delete'
  | 'company-order-load'
  | 'company-order-save'
  | 'company-order-delete'
  | 'warehouse-order-load'
  | 'warehouse-order-save'
  | 'warehouse-order-delete'
  | 'banknote-track-load'
  | 'banknote-track-save'
  | 'banknote-track-delete';

export type EditableRecord = Record<string, unknown>;

export interface Feedback {
  tone: 'success' | 'error' | 'info';
  title: string;
  message: string;
}

export interface FieldDefinition {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'checkbox';
  wide?: boolean;
}

export interface FieldContext {
  sectionCode: EditorTab | 'stock-sales-price' | 'stock-card-warehouse';
  scope: 'body' | 'header' | 'line';
  fields: readonly FieldDefinition[];
}

export const MIKRO_EDITOR_TABS = [
  { id: 'price-changes' as const, label: 'Fiyat Değişiklikleri', icon: 'fa-tags', group: 'cards' },
  { id: 'stock-card' as const, label: 'Stok Kartı', icon: 'fa-box', group: 'cards' },
  { id: 'warehouse-card' as const, label: 'Depo Kartı', icon: 'fa-warehouse', group: 'cards' },
  { id: 'customer-card' as const, label: 'Cari Kartı', icon: 'fa-address-card', group: 'cards' },
  { id: 'stock-movement' as const, label: 'Stok Hareketi', icon: 'fa-right-left', group: 'documents' },
  { id: 'inventory-count' as const, label: 'Sayım Sonucu', icon: 'fa-clipboard-list', group: 'documents' },
  { id: 'customer-movement' as const, label: 'Cari Hareketi', icon: 'fa-receipt', group: 'documents' },
  { id: 'company-order' as const, label: 'Firma Siparişi', icon: 'fa-file-invoice', group: 'documents' },
  { id: 'warehouse-order' as const, label: 'Depo Siparişi', icon: 'fa-truck-ramp-box', group: 'documents' },
  { id: 'banknote-track' as const, label: 'Banknot Takibi', icon: 'fa-money-bill-wave', group: 'documents' }
] as const;

export const STOCK_CARD_TEXT_FIELDS: readonly FieldDefinition[] = [
  { key: 'name', label: 'Stok Adı', wide: true },
  { key: 'shortName', label: 'Kısa Ad' },
  { key: 'foreignName', label: 'Yabancı Ad' },
  { key: 'supplierCode', label: 'Tedarikçi Kodu' },
  { key: 'unit1Name', label: 'Birim 1' },
  { key: 'unit2Name', label: 'Birim 2' },
  { key: 'unit3Name', label: 'Birim 3' },
  { key: 'unit4Name', label: 'Birim 4' },
  { key: 'categoryCode', label: 'Kategori' },
  { key: 'mainGroupCode', label: 'Ana Grup' },
  { key: 'subGroupCode', label: 'Alt Grup' },
  { key: 'brandCode', label: 'Marka' },
  { key: 'sectorCode', label: 'Sektör' },
  { key: 'rayonCode', label: 'Reyon' },
  { key: 'manufacturerCode', label: 'Üretici' },
  { key: 'responsibilityCode', label: 'Sorumluluk Merkezi' },
  { key: 'shelfCode', label: 'Raf Kodu' },
  { key: 'special1', label: 'Özel Kod 1' },
  { key: 'special2', label: 'Özel Kod 2' },
  { key: 'special3', label: 'Özel Kod 3' }
];

export const STOCK_CARD_NUMBER_FIELDS: readonly FieldDefinition[] = [
  { key: 'stockType', label: 'Stok Tipi', type: 'number' },
  { key: 'currencyType', label: 'Döviz Tipi', type: 'number' },
  { key: 'trackingType', label: 'Takip Tipi', type: 'number' },
  { key: 'retailTaxPointer', label: 'Perakende Vergi', type: 'number' },
  { key: 'wholesaleTaxPointer', label: 'Toptan Vergi', type: 'number' }
];

export const STOCK_CARD_BOOLEAN_FIELDS: readonly FieldDefinition[] = [
  { key: 'salesStopped', label: 'Satış Durduruldu' },
  { key: 'orderStopped', label: 'Sipariş Durduruldu' },
  { key: 'receivingStopped', label: 'Kabul Durduruldu' },
  { key: 'isPassive', label: 'Pasif' },
  { key: 'discountDisabled', label: 'İskonto Kapalı' }
];

export const STOCK_CARD_WAREHOUSE_FIELDS: readonly FieldDefinition[] = [
  { key: 'salesStopped', label: 'Satış Durduruldu' },
  { key: 'orderStopped', label: 'Sipariş Durduruldu' },
  { key: 'receivingStopped', label: 'Mal Kabul Durduruldu' },
  { key: 'isPassive', label: 'Pasif' },
  { key: 'discountDisabled', label: 'İskonto Kapalı' }
];

export const STOCK_SALES_PRICE_FIELDS: readonly FieldDefinition[] = [
  { key: 'priceListNo', label: 'Fiyat Liste No', type: 'number' },
  { key: 'paymentPlanNo', label: 'Ödeme Planı', type: 'number' },
  { key: 'unitPointer', label: 'Birim Ptr', type: 'number' },
  { key: 'price', label: 'Fiyat', type: 'number' },
  { key: 'currencyType', label: 'Döviz Tipi', type: 'number' },
  { key: 'changeReason', label: 'Değişim Nedeni', type: 'number' }
];

export const WAREHOUSE_CARD_TEXT_FIELDS: readonly FieldDefinition[] = [
  { key: 'name', label: 'Depo Adı', wide: true },
  { key: 'groupCode', label: 'Grup Kodu' },
  { key: 'accountingCode', label: 'Muhasebe Kodu' },
  { key: 'responsibilityCenter', label: 'Sorumluluk Merkezi' },
  { key: 'projectCode', label: 'Proje Kodu' },
  { key: 'special1', label: 'Özel Kod 1' },
  { key: 'special2', label: 'Özel Kod 2' },
  { key: 'special3', label: 'Özel Kod 3' },
  { key: 'regionCode', label: 'Bölge Kodu' },
  { key: 'street', label: 'Cadde/Sokak', wide: true },
  { key: 'neighborhood', label: 'Mahalle' },
  { key: 'avenue', label: 'Bulvar' },
  { key: 'quarter', label: 'Semt' },
  { key: 'apartmentNo', label: 'Bina No' },
  { key: 'apartmentUnitNo', label: 'Daire No' },
  { key: 'postalCode', label: 'Posta Kodu' },
  { key: 'district', label: 'İlçe' },
  { key: 'city', label: 'İl' },
  { key: 'country', label: 'Ülke' },
  { key: 'addressCode', label: 'Adres Kodu' },
  { key: 'authorizedEmail', label: 'Yetkili E-posta', wide: true },
  { key: 'phoneCountryCode', label: 'Tel Ülke' },
  { key: 'phoneAreaCode', label: 'Tel Alan' },
  { key: 'phoneNo1', label: 'Telefon 1' },
  { key: 'phoneNo2', label: 'Telefon 2' },
  { key: 'faxNo', label: 'Faks' }
];

export const WAREHOUSE_CARD_NUMBER_FIELDS: readonly FieldDefinition[] = [
  { key: 'warehouseType', label: 'Depo Tipi', type: 'number' },
  { key: 'movementType', label: 'Hareket Tipi', type: 'number' },
  { key: 'shipmentAutoPriceType', label: 'Sevk Oto Fiyat', type: 'number' },
  { key: 'shipmentAppliedPriceNo', label: 'Sevk Fiyat No', type: 'number' },
  { key: 'latitude', label: 'Enlem', type: 'number' },
  { key: 'longitude', label: 'Boylam', type: 'number' },
  { key: 'detailTrackingType', label: 'Detay Takip', type: 'number' }
];

export const WAREHOUSE_CARD_DATE_FIELDS: readonly FieldDefinition[] = [
  { key: 'lockDate', label: 'Kilit Tarihi', type: 'date' }
];

export const WAREHOUSE_CARD_BOOLEAN_FIELDS: readonly FieldDefinition[] = [
  { key: 'excludedFromInventory', label: 'Envanter Dışı' },
  { key: 'outgoingEDespatchEnabled', label: 'Giden E-Irsaliye' },
  { key: 'incomingEDespatchEnabled', label: 'Gelen E-Irsaliye' },
  { key: 'isPassive', label: 'Pasif' },
  { key: 'isHidden', label: 'Gizli' },
  { key: 'isLocked', label: 'Kilitli' }
];

export const CUSTOMER_CARD_TEXT_FIELDS: readonly FieldDefinition[] = [
  { key: 'title1', label: 'Unvan 1', wide: true },
  { key: 'title2', label: 'Unvan 2', wide: true },
  { key: 'special1', label: 'Özel Kod 1' },
  { key: 'special2', label: 'Özel Kod 2' },
  { key: 'special3', label: 'Özel Kod 3' },
  { key: 'accountingCode', label: 'Muhasebe Kodu' },
  { key: 'accountingCode1', label: 'Muhasebe Kodu 1' },
  { key: 'accountingCode2', label: 'Muhasebe Kodu 2' },
  { key: 'taxOffice', label: 'Vergi Dairesi' },
  { key: 'taxOfficeNo', label: 'Vergi Daire No' },
  { key: 'registryNo', label: 'Sicil No' },
  { key: 'taxNo', label: 'Vergi No' },
  { key: 'taxOfficeCode', label: 'Vergi Daire Kodu' },
  { key: 'parentCustomerCode', label: 'Ana Cari Kodu' },
  { key: 'sectorCode', label: 'Sektör' },
  { key: 'regionCode', label: 'Bölge' },
  { key: 'groupCode', label: 'Grup' },
  { key: 'representativeCode', label: 'Temsilci' },
  { key: 'website', label: 'Web Sitesi' },
  { key: 'email', label: 'E-posta', wide: true },
  { key: 'mobilePhone', label: 'Cep Telefonu' },
  { key: 'kepAddress', label: 'KEP Adresi', wide: true },
  { key: 'reconciliationEmail', label: 'Mutabakat E-posta', wide: true },
  { key: 'mersisNo', label: 'Mersis No' }
];

export const CUSTOMER_CARD_NUMBER_FIELDS: readonly FieldDefinition[] = [
  { key: 'movementType', label: 'Hareket Tipi', type: 'number' },
  { key: 'connectionType', label: 'Bağlantı Tipi', type: 'number' },
  { key: 'purchaseStockType', label: 'Alış Stok Tipi', type: 'number' },
  { key: 'salesStockType', label: 'Satış Stok Tipi', type: 'number' },
  { key: 'currencyType', label: 'Döviz Tipi', type: 'number' },
  { key: 'currencyType1', label: 'Döviz Tipi 1', type: 'number' },
  { key: 'currencyType2', label: 'Döviz Tipi 2', type: 'number' },
  { key: 'salesPriceListNo', label: 'Satış Fiyat Listesi', type: 'number' },
  { key: 'paymentType', label: 'Ödeme Tipi', type: 'number' },
  { key: 'paymentDay', label: 'Ödeme Günü', type: 'number' },
  { key: 'paymentPlanNo', label: 'Ödeme Planı', type: 'number' },
  { key: 'optionDay', label: 'Opsiyon Günü', type: 'number' },
  { key: 'invoiceAddressNo', label: 'Fatura Adres No', type: 'number' },
  { key: 'shippingAddressNo', label: 'Sevk Adres No', type: 'number' },
  { key: 'defaultEInvoiceType', label: 'Vars. E-Fatura Tipi', type: 'number' },
  { key: 'defaultEDespatchType', label: 'Vars. E-Irsaliye Tipi', type: 'number' },
  { key: 'defaultInputWarehouseNo', label: 'Vars. Giriş Depo', type: 'number' },
  { key: 'defaultOutputWarehouseNo', label: 'Vars. Çıkış Depo', type: 'number' }
];

export const CUSTOMER_CARD_BOOLEAN_FIELDS: readonly FieldDefinition[] = [
  { key: 'isClosed', label: 'Kapalı' },
  { key: 'isLocked', label: 'Kilitli' },
  { key: 'eInvoiceEnabled', label: 'E-Fatura' },
  { key: 'eDespatchEnabled', label: 'E-Irsaliye' },
  { key: 'retailCustomer', label: 'Perakende Cari' }
];

export const STOCK_HEADER_FIELDS: readonly FieldDefinition[] = [
  { key: 'movementDate', label: 'Hareket Tarihi', type: 'date' },
  { key: 'documentDate', label: 'Belge Tarihi', type: 'date' },
  { key: 'goodsAcceptanceDate', label: 'Mal Kabul Tarihi', type: 'date' },
  { key: 'documentNo', label: 'Belge No' },
  { key: 'customerCode', label: 'Cari Kodu' },
  { key: 'inputWarehouseNo', label: 'Giriş Depo', type: 'number' },
  { key: 'outputWarehouseNo', label: 'Çıkış Depo', type: 'number' },
  { key: 'shippingWarehouseNo', label: 'Sevk Deposu', type: 'number' },
  { key: 'description', label: 'Açıklama', wide: true },
  { key: 'movementGroupCode1', label: 'Hareket Grup 1' },
  { key: 'movementGroupCode2', label: 'Hareket Grup 2' },
  { key: 'movementGroupCode3', label: 'Hareket Grup 3' },
  { key: 'customerResponsibilityCenter', label: 'Cari Sorumluluk' },
  { key: 'stockResponsibilityCenter', label: 'Stok Sorumluluk' },
  { key: 'projectCode', label: 'Proje Kodu' }
];

export const STOCK_LINE_FIELDS: readonly FieldDefinition[] = [
  { key: 'rowNo', label: 'Satır', type: 'number' },
  { key: 'goodsAcceptanceDate', label: 'Mal Kabul Tarihi', type: 'date' },
  { key: 'stockCode', label: 'Stok Kodu' },
  { key: 'unitPointer', label: 'Birim Ptr', type: 'number' },
  { key: 'quantity', label: 'Miktar', type: 'number' },
  { key: 'secondaryQuantity', label: 'İkinci Miktar', type: 'number' },
  { key: 'amount', label: 'Tutar', type: 'number' },
  { key: 'discount1', label: 'İskonto 1', type: 'number' },
  { key: 'discount2', label: 'İskonto 2', type: 'number' },
  { key: 'discount3', label: 'İskonto 3', type: 'number' },
  { key: 'discount4', label: 'İskonto 4', type: 'number' },
  { key: 'discount5', label: 'İskonto 5', type: 'number' },
  { key: 'discount6', label: 'İskonto 6', type: 'number' },
  { key: 'expense1', label: 'Masraf 1', type: 'number' },
  { key: 'expense2', label: 'Masraf 2', type: 'number' },
  { key: 'expense3', label: 'Masraf 3', type: 'number' },
  { key: 'expense4', label: 'Masraf 4', type: 'number' },
  { key: 'expenseTaxPointer', label: 'Masraf Vergi Ptr', type: 'number' },
  { key: 'expenseTaxAmount', label: 'Masraf Vergi Tutarı', type: 'number' },
  { key: 'taxPointer', label: 'Vergi Ptr', type: 'number' },
  { key: 'taxAmount', label: 'Vergi Tutarı', type: 'number' },
  { key: 'netWeight', label: 'Net Ağırlık', type: 'number' },
  { key: 'grossWeight', label: 'Brüt Ağırlık', type: 'number' },
  { key: 'description', label: 'Açıklama', wide: true },
  { key: 'partyCode', label: 'Parti Kodu' },
  { key: 'lotNo', label: 'Lot No', type: 'number' },
  { key: 'projectCode', label: 'Proje Kodu' },
  { key: 'customerResponsibilityCenter', label: 'Cari Sorumluluk' },
  { key: 'stockResponsibilityCenter', label: 'Stok Sorumluluk' },
  { key: 'special1', label: 'Özel Kod 1' },
  { key: 'special2', label: 'Özel Kod 2' },
  { key: 'special3', label: 'Özel Kod 3' },
  { key: 'inputWarehouseNo', label: 'Giriş Depo', type: 'number' },
  { key: 'outputWarehouseNo', label: 'Çıkış Depo', type: 'number' }
];

export const INVENTORY_COUNT_HEADER_FIELDS: readonly FieldDefinition[] = [
  { key: 'documentDate', label: 'Sayım Tarihi', type: 'date' },
  { key: 'warehouseNo', label: 'Depo No', type: 'number' },
  { key: 'name', label: 'Sayım Adı', wide: true }
];

export const INVENTORY_COUNT_LINE_FIELDS: readonly FieldDefinition[] = [
  { key: 'rowNo', label: 'Satir', type: 'number' },
  { key: 'stockCode', label: 'Stok Kodu' },
  { key: 'barcode', label: 'Barkod' },
  { key: 'unitPointer', label: 'Birim Ptr', type: 'number' },
  { key: 'quantity1', label: 'Miktar 1', type: 'number' },
  { key: 'quantity2', label: 'Miktar 2', type: 'number' },
  { key: 'quantity3', label: 'Miktar 3', type: 'number' },
  { key: 'quantity4', label: 'Miktar 4', type: 'number' },
  { key: 'quantity5', label: 'Miktar 5', type: 'number' },
  { key: 'rayonCode', label: 'Reyon' },
  { key: 'corridorCode', label: 'Koridor' },
  { key: 'shelfCode', label: 'Raf' },
  { key: 'partyCode', label: 'Parti Kodu' },
  { key: 'lotNo', label: 'Lot No', type: 'number' },
  { key: 'serialNo', label: 'Seri No' },
  { key: 'special1', label: 'Özel Kod 1' },
  { key: 'special2', label: 'Özel Kod 2' },
  { key: 'special3', label: 'Özel Kod 3' }
];

export const CUSTOMER_HEADER_FIELDS: readonly FieldDefinition[] = [
  { key: 'movementDate', label: 'Hareket Tarihi', type: 'date' },
  { key: 'documentDate', label: 'Belge Tarihi', type: 'date' },
  { key: 'documentNo', label: 'Belge No', wide: true },
  { key: 'customerCode', label: 'Cari Kodu' },
  { key: 'turnoverCustomerCode', label: 'Ciro Cari Kodu' },
  { key: 'description', label: 'Açıklama', wide: true },
  { key: 'sellerCode', label: 'Satıcı Kodu' },
  { key: 'projectCode', label: 'Proje Kodu' },
  { key: 'responsibilityCenter', label: 'Sorumluluk Merkezi' }
];

export const CUSTOMER_LINE_FIELDS: readonly FieldDefinition[] = [
  { key: 'rowNo', label: 'Satır', type: 'number' },
  { key: 'customerCode', label: 'Cari Kodu' },
  { key: 'turnoverCustomerCode', label: 'Ciro Cari Kodu' },
  { key: 'quantity', label: 'Miktar', type: 'number' },
  { key: 'amount', label: 'Tutar', type: 'number' },
  { key: 'subAmount', label: 'Alt Tutar', type: 'number' },
  { key: 'dueDay', label: 'Vade Gün', type: 'number' },
  { key: 'discount1', label: 'İskonto 1', type: 'number' },
  { key: 'discount2', label: 'İskonto 2', type: 'number' },
  { key: 'discount3', label: 'İskonto 3', type: 'number' },
  { key: 'discount4', label: 'İskonto 4', type: 'number' },
  { key: 'discount5', label: 'İskonto 5', type: 'number' },
  { key: 'discount6', label: 'İskonto 6', type: 'number' },
  { key: 'expense1', label: 'Masraf 1', type: 'number' },
  { key: 'expense2', label: 'Masraf 2', type: 'number' },
  { key: 'expense3', label: 'Masraf 3', type: 'number' },
  { key: 'expense4', label: 'Masraf 4', type: 'number' },
  { key: 'tax1', label: 'Vergi 1', type: 'number' },
  { key: 'tax2', label: 'Vergi 2', type: 'number' },
  { key: 'tax3', label: 'Vergi 3', type: 'number' },
  { key: 'tax4', label: 'Vergi 4', type: 'number' },
  { key: 'tax5', label: 'Vergi 5', type: 'number' },
  { key: 'description', label: 'Açıklama', wide: true },
  { key: 'special1', label: 'Özel Kod 1' },
  { key: 'special2', label: 'Özel Kod 2' },
  { key: 'special3', label: 'Özel Kod 3' },
  { key: 'sellerCode', label: 'Satıcı Kodu' },
  { key: 'projectCode', label: 'Proje Kodu' },
  { key: 'responsibilityCenter', label: 'Sorumluluk Merkezi' }
];

export const COMPANY_ORDER_HEADER_FIELDS: readonly FieldDefinition[] = [
  { key: 'orderDate', label: 'Sipariş Tarihi', type: 'date' },
  { key: 'deliveryDate', label: 'Teslim Tarihi', type: 'date' },
  { key: 'documentDate', label: 'Belge Tarihi', type: 'date' },
  { key: 'documentNo', label: 'Belge No' },
  { key: 'customerCode', label: 'Cari Kodu' },
  { key: 'warehouseNo', label: 'Depo No', type: 'number' },
  { key: 'sellerCode', label: 'Satici Kodu' },
  { key: 'description1', label: 'Açıklama 1', wide: true },
  { key: 'description2', label: 'Açıklama 2', wide: true },
  { key: 'deliveryType', label: 'Teslim Tipi' },
  { key: 'addressNo', label: 'Adres No', type: 'number' },
  { key: 'currencyType', label: 'Döviz Tipi', type: 'number' },
  { key: 'currencyRate', label: 'Döviz Kuru', type: 'number' },
  { key: 'alternativeCurrencyRate', label: 'Alternatif Kur', type: 'number' },
  { key: 'closeReasonCode', label: 'Kapanma Nedeni' },
  { key: 'projectCode', label: 'Proje Kodu' },
  { key: 'customerResponsibilityCenter', label: 'Cari Sorumluluk' },
  { key: 'stockResponsibilityCenter', label: 'Stok Sorumluluk' }
];

export const COMPANY_ORDER_BOOLEAN_FIELDS: readonly FieldDefinition[] = [
  { key: 'canBeCalled', label: 'Cagrilabilir' },
  { key: 'isClosed', label: 'Kapalı' }
];

export const COMPANY_ORDER_LINE_FIELDS: readonly FieldDefinition[] = [
  { key: 'rowNo', label: 'Satir', type: 'number' },
  { key: 'deliveryDate', label: 'Teslim Tarihi', type: 'date' },
  { key: 'stockCode', label: 'Stok Kodu' },
  { key: 'unitPointer', label: 'Birim Ptr', type: 'number' },
  { key: 'quantity', label: 'Miktar', type: 'number' },
  { key: 'deliveredQuantity', label: 'Teslim Miktarı', type: 'number' },
  { key: 'unitPrice', label: 'Birim Fiyat', type: 'number' },
  { key: 'amount', label: 'Tutar', type: 'number' },
  { key: 'priceListNo', label: 'Fiyat Liste No', type: 'number' },
  { key: 'validUntil', label: 'Gecerlilik Tarihi', type: 'date' },
  { key: 'reservedQuantity', label: 'Rezervasyon Miktarı', type: 'number' },
  { key: 'deliveredFromReservation', label: 'Rezerveden Teslim', type: 'number' },
  { key: 'discount1', label: 'İskonto 1', type: 'number' },
  { key: 'discount2', label: 'İskonto 2', type: 'number' },
  { key: 'discount3', label: 'İskonto 3', type: 'number' },
  { key: 'discount4', label: 'İskonto 4', type: 'number' },
  { key: 'discount5', label: 'İskonto 5', type: 'number' },
  { key: 'discount6', label: 'İskonto 6', type: 'number' },
  { key: 'expense1', label: 'Masraf 1', type: 'number' },
  { key: 'expense2', label: 'Masraf 2', type: 'number' },
  { key: 'expense3', label: 'Masraf 3', type: 'number' },
  { key: 'expense4', label: 'Masraf 4', type: 'number' },
  { key: 'taxPointer', label: 'Vergi Ptr', type: 'number' },
  { key: 'taxAmount', label: 'Vergi Tutarı', type: 'number' },
  { key: 'description1', label: 'Açıklama 1', wide: true },
  { key: 'description2', label: 'Açıklama 2', wide: true },
  { key: 'special1', label: 'Özel Kod 1' },
  { key: 'special2', label: 'Özel Kod 2' },
  { key: 'special3', label: 'Özel Kod 3' },
  { key: 'packageCode', label: 'Paket Kodu' },
  { key: 'partyCode', label: 'Parti Kodu' },
  { key: 'lotNo', label: 'Lot No', type: 'number' },
  { key: 'projectCode', label: 'Proje Kodu' },
  { key: 'customerResponsibilityCenter', label: 'Cari Sorumluluk' },
  { key: 'stockResponsibilityCenter', label: 'Stok Sorumluluk' },
  { key: 'canBeCalled', label: 'Cagrilabilir', type: 'checkbox' },
  { key: 'isClosed', label: 'Kapalı', type: 'checkbox' },
  { key: 'closeReasonCode', label: 'Kapanma Nedeni' }
];

export const WAREHOUSE_ORDER_HEADER_FIELDS: readonly FieldDefinition[] = [
  { key: 'orderDate', label: 'Sipariş Tarihi', type: 'date' },
  { key: 'deliveryDate', label: 'Teslim Tarihi', type: 'date' },
  { key: 'documentDate', label: 'Belge Tarihi', type: 'date' },
  { key: 'documentNo', label: 'Belge No' },
  { key: 'inWarehouseNo', label: 'Giriş Depo', type: 'number' },
  { key: 'outWarehouseNo', label: 'Çıkış Depo', type: 'number' },
  { key: 'description', label: 'Açıklama', wide: true },
  { key: 'closeReasonCode', label: 'Kapanma Nedeni' },
  { key: 'projectCode', label: 'Proje Kodu' },
  { key: 'responsibilityCenter', label: 'Sorumluluk Merkezi' }
];

export const WAREHOUSE_ORDER_BOOLEAN_FIELDS: readonly FieldDefinition[] = [
  { key: 'isClosed', label: 'Kapalı' }
];

export const WAREHOUSE_ORDER_LINE_FIELDS: readonly FieldDefinition[] = [
  { key: 'rowNo', label: 'Satir', type: 'number' },
  { key: 'deliveryDate', label: 'Teslim Tarihi', type: 'date' },
  { key: 'stockCode', label: 'Stok Kodu' },
  { key: 'unitPointer', label: 'Birim Ptr', type: 'number' },
  { key: 'quantity', label: 'Miktar', type: 'number' },
  { key: 'deliveredQuantity', label: 'Teslim Miktarı', type: 'number' },
  { key: 'unitPrice', label: 'Birim Fiyat', type: 'number' },
  { key: 'amount', label: 'Tutar', type: 'number' },
  { key: 'priceListNo', label: 'Fiyat Liste No', type: 'number' },
  { key: 'validUntil', label: 'Gecerlilik Tarihi', type: 'date' },
  { key: 'reservedQuantity', label: 'Rezervasyon Miktarı', type: 'number' },
  { key: 'deliveredFromReservation', label: 'Rezerveden Teslim', type: 'number' },
  { key: 'description', label: 'Açıklama', wide: true },
  { key: 'special1', label: 'Özel Kod 1' },
  { key: 'special2', label: 'Özel Kod 2' },
  { key: 'special3', label: 'Özel Kod 3' },
  { key: 'inWarehouseNo', label: 'Giriş Depo', type: 'number' },
  { key: 'outWarehouseNo', label: 'Çıkış Depo', type: 'number' },
  { key: 'isClosed', label: 'Kapalı', type: 'checkbox' },
  { key: 'closeReasonCode', label: 'Kapanma Nedeni' },
  { key: 'packageCode', label: 'Paket Kodu' },
  { key: 'projectCode', label: 'Proje Kodu' },
  { key: 'responsibilityCenter', label: 'Sorumluluk Merkezi' }
];

export const BANKNOTE_TRACK_FIELDS: readonly FieldDefinition[] = [
  { key: 'banknoteTrackDate', label: 'Takip Tarihi', type: 'date' },
  { key: 'warehouseNo', label: 'Depo No', type: 'number' },
  { key: 'totalAmount', label: 'Sayım Toplamı', type: 'number' },
  { key: 'deliveryTotalAmount', label: 'Teslim Toplamı', type: 'number' },
  { key: 'deliverer', label: 'Teslim Eden' },
  { key: 'receiver', label: 'Teslim Alan' }
];

export function mikroCandidateIdentityParts(candidate: MikroDocumentCandidateDto): string[] {
  if (candidate.documentFamily === 'stock-movement') {
    return [
      `Evrak Türü: ${candidate.documentType} - ${candidate.documentTypeName}`,
      `Hareket: ${candidate.movementTypes.join(', ')} - ${candidate.movementTypeNames.join(' / ')}`,
      `Cins: ${candidate.movementKind} - ${candidate.movementKindName}`,
      `Normal / İade: ${candidate.normalReturn} - ${candidate.normalReturnName}`,
      `Çıkış Deposu: ${candidate.outputWarehouseNo ?? '-'}`,
      `Giriş Deposu: ${candidate.inputWarehouseNo ?? '-'}`
    ];
  }

  if (candidate.documentFamily === 'customer-movement') {
    return [
      `Evrak Türü: ${candidate.documentType} - ${candidate.documentTypeName}`,
      `Hareket: ${candidate.movementTypes.join(', ')} - ${candidate.movementTypeNames.join(' / ')}`,
      `Cins: ${candidate.movementKind} - ${candidate.movementKindName}`,
      `Normal / İade: ${candidate.normalReturn} - ${candidate.normalReturnName}`,
      `Cari Kodu: ${candidate.referenceCode || '-'}`
    ];
  }

  if (candidate.documentFamily === 'company-order') {
    return [
      `Sipariş Türü: ${candidate.orderType} - ${candidate.orderTypeName}`,
      `Sipariş Cinsi: ${candidate.orderKind} - ${candidate.orderKindName}`,
      `Depo: ${candidate.warehouseNo ?? '-'}`,
      `Cari Kodu: ${candidate.referenceCode || '-'}`
    ];
  }

  return [
    `Çıkış Deposu: ${candidate.outputWarehouseNo ?? '-'}`,
    `Giriş Deposu: ${candidate.inputWarehouseNo ?? '-'}`
  ];
}
export const TAB_PERMISSION_ACTIONS: Record<EditorTab, { view: string; manage: string; delete?: string }> = {
  'price-changes': { view: 'price-view', manage: 'price-manage', delete: 'price-delete' },
  'stock-card': { view: 'stock-card-view', manage: 'stock-card-manage' },
  'warehouse-card': { view: 'warehouse-card-view', manage: 'warehouse-card-manage' },
  'customer-card': { view: 'customer-card-view', manage: 'customer-card-manage' },
  'stock-movement': {
    view: 'stock-movement-view',
    manage: 'stock-movement-manage',
    delete: 'stock-movement-delete'
  },
  'inventory-count': { view: 'inventory-count-view', manage: 'inventory-count-manage' },
  'customer-movement': {
    view: 'customer-movement-view',
    manage: 'customer-movement-manage',
    delete: 'customer-movement-delete'
  },
  'company-order': {
    view: 'company-order-view',
    manage: 'company-order-manage',
    delete: 'company-order-delete'
  },
  'warehouse-order': {
    view: 'warehouse-order-view',
    manage: 'warehouse-order-manage',
    delete: 'warehouse-order-delete'
  },
  'banknote-track': {
    view: 'banknote-track-view',
    manage: 'banknote-track-manage',
    delete: 'banknote-track-delete'
  }
};

export const MIKRO_EDITOR_FIELD_CONTEXTS: readonly FieldContext[] = [
  { sectionCode: 'stock-card', scope: 'body', fields: STOCK_CARD_TEXT_FIELDS },
  { sectionCode: 'stock-card', scope: 'body', fields: STOCK_CARD_NUMBER_FIELDS },
  { sectionCode: 'stock-card', scope: 'body', fields: STOCK_CARD_BOOLEAN_FIELDS },
  { sectionCode: 'stock-card-warehouse', scope: 'body', fields: STOCK_CARD_WAREHOUSE_FIELDS },
  { sectionCode: 'stock-sales-price', scope: 'body', fields: STOCK_SALES_PRICE_FIELDS },
  { sectionCode: 'warehouse-card', scope: 'body', fields: WAREHOUSE_CARD_TEXT_FIELDS },
  { sectionCode: 'warehouse-card', scope: 'body', fields: WAREHOUSE_CARD_NUMBER_FIELDS },
  { sectionCode: 'warehouse-card', scope: 'body', fields: WAREHOUSE_CARD_DATE_FIELDS },
  { sectionCode: 'warehouse-card', scope: 'body', fields: WAREHOUSE_CARD_BOOLEAN_FIELDS },
  { sectionCode: 'customer-card', scope: 'body', fields: CUSTOMER_CARD_TEXT_FIELDS },
  { sectionCode: 'customer-card', scope: 'body', fields: CUSTOMER_CARD_NUMBER_FIELDS },
  { sectionCode: 'customer-card', scope: 'body', fields: CUSTOMER_CARD_BOOLEAN_FIELDS },
  { sectionCode: 'stock-movement', scope: 'header', fields: STOCK_HEADER_FIELDS },
  { sectionCode: 'stock-movement', scope: 'line', fields: STOCK_LINE_FIELDS },
  { sectionCode: 'inventory-count', scope: 'header', fields: INVENTORY_COUNT_HEADER_FIELDS },
  { sectionCode: 'inventory-count', scope: 'line', fields: INVENTORY_COUNT_LINE_FIELDS },
  { sectionCode: 'customer-movement', scope: 'header', fields: CUSTOMER_HEADER_FIELDS },
  { sectionCode: 'customer-movement', scope: 'line', fields: CUSTOMER_LINE_FIELDS },
  { sectionCode: 'company-order', scope: 'header', fields: COMPANY_ORDER_HEADER_FIELDS },
  { sectionCode: 'company-order', scope: 'header', fields: COMPANY_ORDER_BOOLEAN_FIELDS },
  { sectionCode: 'company-order', scope: 'line', fields: COMPANY_ORDER_LINE_FIELDS },
  { sectionCode: 'warehouse-order', scope: 'header', fields: WAREHOUSE_ORDER_HEADER_FIELDS },
  { sectionCode: 'warehouse-order', scope: 'header', fields: WAREHOUSE_ORDER_BOOLEAN_FIELDS },
  { sectionCode: 'warehouse-order', scope: 'line', fields: WAREHOUSE_ORDER_LINE_FIELDS },
  { sectionCode: 'banknote-track', scope: 'body', fields: BANKNOTE_TRACK_FIELDS }
];
