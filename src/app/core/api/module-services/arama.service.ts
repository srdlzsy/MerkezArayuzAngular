import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';

import {
  BarcodeResolutionHttpRequest,
  BarcodeResolutionDto,
  CustomerLookupItemDto,
  IEtiketBasimProduct,
  IFurpaProductSearchItemApiDto,
  ProductCustomerSuggestionHttpRequest,
  ProductCustomerSuggestionItemDto,
  ProductCustomerSuggestionsDto,
  ProductLastTagDto,
  ProductLookupItemDto,
  ProductSearchHttpRequest,
  SourceWarehouseLookupItemDto,
  VarYokLookupItemDto,
  WarehouseLookupItemDto,
  WarehouseSearchHttpRequest,
} from '@interfaces';

import { toBooleanValue, toStringValue } from '../furpa-merkez-api.utils';
import { BaseApiService } from '../base-api.service';

export interface CariBulResultDto {
  isFound: boolean;
  barcode: string;
  warehouseNo: number;
  resolutionSource: string;
  stockCode: string | null;
  stockName: string | null;
  matchedBarcode: string | null;
  primaryBarcode: string | null;
  caseBarcode: string | null;
  unitsPerCase: number | null;
  unitMultiplier: number | null;
  defaultSupplierCode: string | null;
  defaultSupplierName: string | null;
  suggestions: ProductCustomerSuggestionItemDto[];
}

@Injectable({
  providedIn: 'root',
})
export class AramaService extends BaseApiService {
  private buildProductSearchQuery(
    query: string,
  ): Partial<Pick<ProductSearchHttpRequest, 'barcode' | 'stockCode' | 'stockName'>> {
    const normalizedQuery = query.trim();

    if (/^\d{2,}$/.test(normalizedQuery)) {
      return {
        stockName: normalizedQuery,
      };
    }

    if (/^[0-9._-]{2,}$/.test(normalizedQuery)) {
      return {
        stockCode: normalizedQuery,
      };
    }

    return {
      stockName: normalizedQuery,
    };
  }

  private normalizeOptionalText(value?: string | null): string | undefined {
    const normalizedValue = value?.trim();
    return normalizedValue ? normalizedValue : undefined;
  }

  private normalizeProductCustomerSuggestionRequest(
    requestOrTake?: ProductCustomerSuggestionHttpRequest | number | null,
    take?: number,
  ): ProductCustomerSuggestionHttpRequest {
    if (typeof requestOrTake === 'object' && requestOrTake !== null) {
      return {
        warehouseNo: requestOrTake.warehouseNo,
        take: requestOrTake.take,
      };
    }

    if (typeof requestOrTake === 'number' && take === undefined) {
      return {
        take: requestOrTake,
      };
    }

    return {
      warehouseNo: typeof requestOrTake === 'number' ? requestOrTake : undefined,
      take,
    };
  }

  /**
   * Ürün ara
   * @param warehouseNo Depo numarası
   * @param barcode Barkod
   * @param stockCode Ürün kodu
   * @param stockName Ürün adı
   * @param supplierCode Tedarikçi kodu
   * @param companyCode Firma kodu
   * @param take Gösterilecek sayı (varsayılan: 150)
   */
  searchProducts(
    warehouseNo?: number,
    barcode?: string,
    stockCode?: string,
    stockName?: string,
    supplierCode?: string,
    companyCode?: string,
    take: number = 150,
    includeDelisted?: boolean,
    sourceWarehouseNo?: number,
    operationType?: string,
  ): Observable<ProductLookupItemDto[]> {
    const normalizedBarcode = this.normalizeOptionalText(barcode);
    const normalizedStockCode = this.normalizeOptionalText(stockCode);
    const normalizedStockName = this.normalizeOptionalText(stockName);
    const normalizedSupplierCode = this.normalizeOptionalText(supplierCode);
    const normalizedCompanyCode = this.normalizeOptionalText(companyCode);

    if (
      !normalizedBarcode &&
      !normalizedStockCode &&
      !normalizedStockName &&
      !normalizedSupplierCode &&
      !normalizedCompanyCode
    ) {
      return of([]);
    }

    if (
      normalizedStockName &&
      normalizedStockName.length < 2 &&
      !normalizedBarcode &&
      !normalizedStockCode
    ) {
      return of([]);
    }

    const request: ProductSearchHttpRequest = {
      warehouseNo,
      sourceWarehouseNo,
      barcode: normalizedBarcode,
      stockCode: normalizedStockCode,
      stockName: normalizedStockName,
      supplierCode: normalizedSupplierCode,
      companyCode: normalizedCompanyCode,
      includeDelisted,
      operationType: this.normalizeOptionalText(operationType),
      take,
    };

    return this.getWithQuery<ProductLookupItemDto[]>('arama-islemleri/urunler', {
      ...request,
      take: Math.min(take, 150),
    });
  }

  searchStock(
    query: string,
    take: number = 20,
    includeDelisted?: boolean,
    sourceWarehouseNo?: number,
    warehouseNo?: number,
    operationType?: string,
  ): Observable<ProductLookupItemDto[]> {
    const filters = this.buildProductSearchQuery(query);
    return this.searchProducts(
      warehouseNo,
      filters.barcode,
      filters.stockCode,
      filters.stockName,
      undefined,
      undefined,
      take,
      includeDelisted,
      sourceWarehouseNo,
      operationType,
    );
  }

  searchPrices(
    query: string,
    warehouseNo?: number,
    take: number = 20,
    includeDelisted?: boolean,
    sourceWarehouseNo?: number,
  ): Observable<ProductLookupItemDto[]> {
    const filters = this.buildProductSearchQuery(query);

    if (!filters.barcode && !filters.stockCode && !filters.stockName) {
      return of([]);
    }

    return this.getWithQuery<ProductLookupItemDto[]>('arama-islemleri/fiyat-gor', {
      warehouseNo,
      sourceWarehouseNo,
      barcode: filters.barcode,
      stockCode: filters.stockCode,
      stockName: filters.stockName,
      includeDelisted,
      take: Math.min(take, 100),
    });
  }

  searchVarYok(
    query: string,
    warehouseNo?: number,
    take: number = 20,
    includeDelisted?: boolean,
  ): Observable<VarYokLookupItemDto[]> {
    const filters = this.buildProductSearchQuery(query);

    if (!filters.barcode && !filters.stockCode && !filters.stockName) {
      return of([]);
    }

    return this.getWithQuery<VarYokLookupItemDto[]>('arama-islemleri/var-yok', {
      warehouseNo,
      barcode: filters.barcode,
      stockCode: filters.stockCode,
      stockName: filters.stockName,
      includeDelisted,
      take: Math.min(take, 100),
    });
  }

  getByFilterForLabel(
    query: string,
    take: number = 20,
    includeDelisted?: boolean,
  ): Observable<ProductLookupItemDto[]> {
    return this.searchStock(query, take, includeDelisted);
  }

  /**
   * Cari/Müşteri ara
   * @param searchText Arama metni
   * @param take Gösterilecek sayı (varsayılan: 20)
   */
  searchCustomers(searchText: string, take: number = 20): Observable<CustomerLookupItemDto[]> {
    const normalizedSearchText = searchText.trim();

    if (normalizedSearchText.length < 2) {
      return of([]);
    }

    return this.getWithQuery<CustomerLookupItemDto[]>('arama-islemleri/cariler', {
      searchText: normalizedSearchText,
      take: Math.min(take, 100),
    });
  }

  searchCustomerAccount(
    searchText: string,
    take: number = 20,
  ): Observable<CustomerLookupItemDto[]> {
    return this.searchCustomers(searchText, take);
  }

  /**
   * Depo ara
   * @param searchText Arama metni
   * @param take Gösterilecek sayı (varsayılan: 50)
   */
  searchWarehouses(
    searchText?: string,
    take: number = 50,
    warehouseNo?: number,
  ): Observable<WarehouseLookupItemDto[]> {
    const normalizedSearchText = this.normalizeOptionalText(searchText);

    if (normalizedSearchText && normalizedSearchText.length < 2 && warehouseNo === undefined) {
      return of([]);
    }

    const request: WarehouseSearchHttpRequest = {
      searchText: normalizedSearchText,
      warehouseNo,
      take: Math.min(take, 100),
    };

    return this.getWithQuery<WarehouseLookupItemDto[]>('arama-islemleri/depolar', request);
  }

  searchWarehouse(
    searchText?: string,
    take: number = 50,
    warehouseNo?: number,
  ): Observable<WarehouseLookupItemDto[]> {
    return this.searchWarehouses(searchText, take, warehouseNo);
  }

  /**
   * Tüm depoları listele
   * @param take Gösterilecek sayı
   */
  listAllWarehouses(
    take: number = 100,
    warehouseNo?: number,
  ): Observable<WarehouseLookupItemDto[]> {
    return this.searchWarehouses(undefined, take, warehouseNo);
  }

  listWarehouses(take: number = 100, warehouseNo?: number): Observable<WarehouseLookupItemDto[]> {
    return this.listAllWarehouses(take, warehouseNo);
  }

  searchSourceWarehouses(
    searchText?: string,
    take: number = 100,
  ): Observable<SourceWarehouseLookupItemDto[]> {
    const normalizedSearchText = this.normalizeOptionalText(searchText);

    if (normalizedSearchText && normalizedSearchText.length < 2) {
      return of([]);
    }

    return this.getWithQuery<SourceWarehouseLookupItemDto[]>('arama-islemleri/depolar/kaynaklar', {
      searchText: normalizedSearchText,
      take: Math.min(take, 100),
    });
  }

  /**
   * Belirli müşteri için ürün ara
   * @param customerCode Müşteri kodu
   * @param searchText Arama metni
   * @param take Gösterilecek sayı
   */
  searchProductsByCustomer(
    customerCode: string,
    searchText: string,
    take: number = 20,
    includeDelisted?: boolean,
    operationType?: string,
    warehouseNo?: number,
  ): Observable<ProductLookupItemDto[]> {
    const filters = this.buildProductSearchQuery(searchText);

    return this.searchProducts(
      warehouseNo,
      filters.barcode,
      filters.stockCode,
      filters.stockName,
      undefined,
      this.normalizeOptionalText(customerCode),
      take,
      includeDelisted,
      undefined,
      this.normalizeOptionalText(operationType),
    );
  }

  searchStockByCustomerCode(
    searchText: string,
    customerCode: string,
    take: number = 20,
    includeDelisted?: boolean,
    operationType?: string,
    warehouseNo?: number,
  ): Observable<ProductLookupItemDto[]> {
    return this.searchProductsByCustomer(
      customerCode,
      searchText,
      take,
      includeDelisted,
      operationType,
      warehouseNo,
    );
  }

  resolveBarcode(
    barcode: string,
    warehouseNoOrRequest?: number | BarcodeResolutionHttpRequest,
    screenCode?: string,
  ): Observable<BarcodeResolutionDto> {
    const request: BarcodeResolutionHttpRequest =
      typeof warehouseNoOrRequest === 'object'
        ? {
            warehouseNo: warehouseNoOrRequest.warehouseNo,
            operationType: this.normalizeOptionalText(warehouseNoOrRequest.operationType),
            targetWarehouseNo: warehouseNoOrRequest.targetWarehouseNo,
            sourceWarehouseNo: warehouseNoOrRequest.sourceWarehouseNo,
            supplierCode: this.normalizeOptionalText(warehouseNoOrRequest.supplierCode),
            companyCode: this.normalizeOptionalText(warehouseNoOrRequest.companyCode),
            isRefund: warehouseNoOrRequest.isRefund,
            screenCode: this.normalizeOptionalText(warehouseNoOrRequest.screenCode),
          }
        : {
            warehouseNo: warehouseNoOrRequest,
            screenCode: this.normalizeOptionalText(screenCode),
          };

    return this.getWithQuery<BarcodeResolutionDto>(
      `arama-islemleri/barkodlar/${encodeURIComponent(barcode.trim())}/cozumle`,
      request,
    );
  }

  getProductCustomerSuggestions(
    stockCode: string,
    requestOrTake?: ProductCustomerSuggestionHttpRequest | number | null,
    take?: number,
  ): Observable<ProductCustomerSuggestionsDto> {
    const request = this.normalizeProductCustomerSuggestionRequest(requestOrTake, take);

    return this.getWithQuery<ProductCustomerSuggestionsDto>(
      `arama-islemleri/urunler/${encodeURIComponent(stockCode.trim())}/cari-onerileri`,
      {
        warehouseNo: request.warehouseNo ?? undefined,
        take: Math.min(Math.max(request.take ?? 10, 1), 25),
      },
    );
  }

  getProductLastTag(stockCode: string, warehouseNo?: number): Observable<ProductLastTagDto | null> {
    return this.getWithQuery<ProductLastTagDto | null>(
      `arama-islemleri/urunler/${encodeURIComponent(stockCode.trim())}/son-kunye`,
      {
        warehouseNo,
      },
    );
  }

  /**
   * Barkoddan cari/firma bul
   * Barkodu stokla eslestirir, varsayilan tedarikciyi, aktif satinalma sarti carilerini
   * ve yakin gecmis stok hareketlerinden cari onerilerini doner.
   * @param barcode Barkod (zorunlu)
   * @param warehouseNo Depo numarasi (opsiyonel)
   * @param take Gosterilecek sayi (varsayilan: 10, max: 25)
   */
  searchCustomerByBarcode(
    barcode: string,
    warehouseNo?: number,
    take: number = 10,
  ): Observable<CariBulResultDto> {
    const normalizedBarcode = barcode.trim();

    if (!normalizedBarcode) {
      return of({
        isFound: false,
        barcode: '',
        warehouseNo: warehouseNo || 0,
        resolutionSource: 'not-found',
        stockCode: null,
        stockName: null,
        matchedBarcode: null,
        primaryBarcode: null,
        caseBarcode: null,
        unitsPerCase: null,
        unitMultiplier: null,
        defaultSupplierCode: null,
        defaultSupplierName: null,
        suggestions: [],
      });
    }

    return this.getWithQuery<CariBulResultDto>('arama-islemleri/cari-bul', {
      barcode: normalizedBarcode,
      warehouseNo,
      take: Math.min(Math.max(take, 1), 25),
    });
  }
}
