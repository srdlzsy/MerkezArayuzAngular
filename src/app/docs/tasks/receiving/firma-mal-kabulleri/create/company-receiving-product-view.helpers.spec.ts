import type { IFurpaProductSearchItemApiDto } from '@interfaces';

import {
  companyReceivingProductSourceDetails,
  companyReceivingProductTypeLabel,
  hasCompanyReceivingOperationWarning
} from './company-receiving-product-view.helpers';

describe('company receiving product view helpers', () => {
  it('shows mixed procurement as a warehouse product with supplier detail', () => {
    const product = createProduct({
      procurementType: 'Mixed',
      hasPurchaseRequirement: true,
      sourceWarehouses: [{ warehouseNo: 50, warehouseName: 'Merkez Depo' }]
    });

    expect(companyReceivingProductTypeLabel(product)).toBe('Depo urunu');
    expect(companyReceivingProductSourceDetails(product)).toEqual([
      'Kaynak: Merkez Depo (50)',
      'Firma tedarik baglantisi mevcut'
    ]);
  });

  it('shows a product without a warehouse route as a company product', () => {
    expect(companyReceivingProductTypeLabel(createProduct({ procurementType: 'Company' }))).toBe('Firma urunu');
  });

  it('keeps warn decisions visible without treating zero acceptance as a duplicate warning', () => {
    expect(hasCompanyReceivingOperationWarning(createProduct({
      operationDecisionCode: 'COMPANY_RECEIVING_SOURCE_WAREHOUSE_REQUIRED',
      operationDecision: 'Uyari: urun depo urunudur.'
    }))).toBeTrue();

    expect(hasCompanyReceivingOperationWarning(createProduct({
      operationDecisionCode: 'COMPANY_RECEIVING_ZERO_ACCEPTANCE_REQUIRED',
      operationDecision: 'Fiili kabul 0 olmali.'
    }))).toBeFalse();
  });
});

function createProduct(overrides: Partial<IFurpaProductSearchItemApiDto> = {}): IFurpaProductSearchItemApiDto {
  return {
    warehouseNo: 116,
    barcode: '8690000000001',
    stockCode: '000219',
    stockName: 'PALET',
    price: 0,
    priceTypeCode: 0,
    purchasePrice: null,
    purchaseGrossPrice: null,
    purchasePriceSource: null,
    purchaseSupplierCode: null,
    unitName: 'ADET',
    unitMultiplier: 1,
    matchedUnitMultiplier: 1,
    secondaryUnitName: '',
    secondaryUnitMultiplier: 0,
    salesBlockCode: null,
    orderBlockCode: null,
    goodsAcceptanceBlockCode: null,
    isSalesBlocked: false,
    isOrderBlocked: false,
    isGoodsAcceptanceBlocked: false,
    productManagerCode: '',
    modelCode: '99',
    procurementType: 'Company',
    sourceWarehouses: [],
    hasPurchaseRequirement: true,
    requestedBarcode: null,
    lookupBarcode: null,
    isVariableWeightBarcode: false,
    embeddedQuantity: null,
    embeddedQuantityUnit: null,
    isBarcodeCheckDigitValid: null,
    ...overrides
  };
}
