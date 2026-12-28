import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  BanknoteTrackDetailDto,
  BanknoteTrackPatchHttpRequest,
  BanknoteTrackUpdateResponse,
  CompanyOrderDocumentDeleteHttpRequest,
  CompanyOrderDocumentDto,
  CompanyOrderDocumentLookupHttpRequest,
  CompanyOrderDocumentUpdateResponse,
  CustomerAddressDto,
  CustomerAddressPatchHttpRequest,
  CustomerAddressUpdateResponse,
  CustomerCardDetailDto,
  CustomerCardListItemDto,
  CustomerCardPatchHttpRequest,
  CustomerCardSearchHttpRequest,
  CustomerCardUpdateResponse,
  CustomerMovementDocumentDto,
  CustomerMovementDocumentDeleteHttpRequest,
  CustomerMovementDocumentLookupHttpRequest,
  CustomerMovementDocumentUpdateResponse,
  InventoryCountDocumentDto,
  InventoryCountDocumentLookupHttpRequest,
  InventoryCountDocumentSearchHttpRequest,
  InventoryCountDocumentUpdateResponse,
  MikroDocumentFieldCatalogDto,
  MikroDocumentCandidateDto,
  MikroDocumentSearchHttpRequest,
  MikroDocumentDeleteResponse,
  StockCardDetailDto,
  StockCardListItemDto,
  StockCardPatchHttpRequest,
  StockCardSearchHttpRequest,
  StockCardUpdateResponse,
  StockCardWarehouseBulkPatchHttpRequest,
  StockCardWarehouseBulkUpdateResponse,
  StockCardWarehousePatchHttpRequest,
  StockCardWarehouseSettingsDto,
  StockCardWarehouseUpdateResponse,
  StockSalesPriceDto,
  StockSalesPriceBulkUpsertHttpRequest,
  StockSalesPriceBulkUpsertResponse,
  StockSalesPriceDeleteHttpRequest,
  StockSalesPriceUpsertHttpRequest,
  StockSalesPriceUpsertResponse,
  StockMovementDocumentDto,
  StockMovementDocumentDeleteHttpRequest,
  StockMovementDocumentLookupHttpRequest,
  StockMovementDocumentUpdateResponse,
  UpdateCompanyOrderDocumentHttpRequest,
  UpdateCustomerMovementDocumentHttpRequest,
  UpdateInventoryCountDocumentHttpRequest,
  UpdateStockMovementDocumentHttpRequest,
  UpdateWarehouseOrderDocumentHttpRequest,
  WarehouseCardDetailDto,
  WarehouseCardListItemDto,
  WarehouseCardPatchHttpRequest,
  WarehouseCardSearchHttpRequest,
  WarehouseCardUpdateResponse,
  WarehouseOrderDocumentDeleteHttpRequest,
  WarehouseOrderDocumentDto,
  WarehouseOrderDocumentLookupHttpRequest,
  WarehouseOrderDocumentUpdateResponse
} from '@interfaces';

import { BaseApiService } from '../base-api.service';

export interface PriceOptions {
  warehouses: { warehouseNo: number; name: string; region: string }[];
  lists: { priceListNo: number; name: string }[];
}
export interface PriceInput { stockCode: string; price: number }
export interface PriceChangeRequest {
  products: PriceInput[];
  warehouseNos: number[];
  priceListNo: number;
  paymentPlanNo: number;
  unitPointer: number;
  currencyType: number;
  changeReason: number;
  reason: string;
  previewVersion?: string;
}
export interface PriceChangeLine {
  salesPrice: StockSalesPriceDto;
  stockName: string;
  previousPrice: number | null;
  previousCurrency: number | null;
  created: boolean;
  changed: boolean;
  blockedReason: string | null;
}
export interface PriceChangeResult {
  items: PriceChangeLine[];
  previewVersion: string;
  changedCount: number;
  serie: string | null;
  orderNo: number | null;
}
export interface PriceHistoryItem {
  serie: string; orderNo: number; lineNo: number; createdAt: string; warehouseNo: number;
  priceListNo: number; paymentPlanNo: number; unitPointer: number; oldPrice: number | null;
  newPrice: number | null; oldCurrencyType: number | null; currencyType: number | null; changeReason: number | null;
  applied: boolean; cancelled: boolean; createdBy: number | null;
}

const ROOT = 'duzeltme-islemleri/mikro-evrak-duzenleme';

@Injectable({
  providedIn: 'root'
})
export class DuzeltmeIslemleriService extends BaseApiService {
  getFieldCatalog(): Observable<MikroDocumentFieldCatalogDto> {
    return this.get<MikroDocumentFieldCatalogDto>(`${ROOT}/alan-haritasi`);
  }

  findDocuments(query: MikroDocumentSearchHttpRequest): Observable<MikroDocumentCandidateDto[]> {
    return this.getWithQuery<MikroDocumentCandidateDto[]>(`${ROOT}/evrak-eslesmeleri`, query);
  }

  searchStockCards(query: StockCardSearchHttpRequest): Observable<StockCardListItemDto[]> {
    return this.getWithQuery<StockCardListItemDto[]>(`${ROOT}/stok-kartlari`, query);
  }

  getStockCard(stockCode: string): Observable<StockCardDetailDto> {
    return this.get<StockCardDetailDto>(
      `${ROOT}/stok-kartlari/${encodeURIComponent(stockCode)}`
    );
  }

  updateStockCard(
    stockCode: string,
    request: StockCardPatchHttpRequest
  ): Observable<StockCardUpdateResponse> {
    return this.put<StockCardUpdateResponse, StockCardPatchHttpRequest>(
      `${ROOT}/stok-kartlari/${encodeURIComponent(stockCode)}`,
      request
    );
  }

  searchWarehouseCards(
    query: WarehouseCardSearchHttpRequest
  ): Observable<WarehouseCardListItemDto[]> {
    return this.getWithQuery<WarehouseCardListItemDto[]>(`${ROOT}/depolar`, query);
  }

  getWarehouseCard(warehouseNo: number): Observable<WarehouseCardDetailDto> {
    return this.get<WarehouseCardDetailDto>(`${ROOT}/depolar/${warehouseNo}`);
  }

  updateWarehouseCard(
    warehouseNo: number,
    request: WarehouseCardPatchHttpRequest
  ): Observable<WarehouseCardUpdateResponse> {
    return this.put<WarehouseCardUpdateResponse, WarehouseCardPatchHttpRequest>(
      `${ROOT}/depolar/${warehouseNo}`,
      request
    );
  }

  searchCustomerCards(
    query: CustomerCardSearchHttpRequest
  ): Observable<CustomerCardListItemDto[]> {
    return this.getWithQuery<CustomerCardListItemDto[]>(`${ROOT}/cariler`, query);
  }

  getCustomerCard(customerCode: string): Observable<CustomerCardDetailDto> {
    return this.get<CustomerCardDetailDto>(
      `${ROOT}/cariler/${encodeURIComponent(customerCode)}`
    );
  }

  updateCustomerCard(
    customerCode: string,
    request: CustomerCardPatchHttpRequest
  ): Observable<CustomerCardUpdateResponse> {
    return this.put<CustomerCardUpdateResponse, CustomerCardPatchHttpRequest>(
      `${ROOT}/cariler/${encodeURIComponent(customerCode)}`,
      request
    );
  }

  getCustomerAddresses(customerCode: string): Observable<CustomerAddressDto[]> {
    return this.get<CustomerAddressDto[]>(
      `${ROOT}/cariler/${encodeURIComponent(customerCode)}/adresler`
    );
  }

  updateCustomerAddress(
    customerCode: string,
    addressNo: number,
    request: CustomerAddressPatchHttpRequest
  ): Observable<CustomerAddressUpdateResponse> {
    return this.put<CustomerAddressUpdateResponse, CustomerAddressPatchHttpRequest>(
      `${ROOT}/cariler/${encodeURIComponent(customerCode)}/adresler/${addressNo}`,
      request
    );
  }

  getBanknoteTrack(
    banknoteTrackId: string,
    warehouseNo?: number | null
  ): Observable<BanknoteTrackDetailDto> {
    return this.getWithQuery<BanknoteTrackDetailDto>(
      `${ROOT}/banknot-takipleri/${encodeURIComponent(banknoteTrackId)}`,
      { warehouseNo: warehouseNo ?? undefined }
    );
  }

  updateBanknoteTrack(
    banknoteTrackId: string,
    request: BanknoteTrackPatchHttpRequest,
    warehouseNo?: number | null
  ): Observable<BanknoteTrackUpdateResponse> {
    return this.http.put<BanknoteTrackUpdateResponse>(
      this.buildUrl(`${ROOT}/banknot-takipleri/${encodeURIComponent(banknoteTrackId)}`),
      request,
      { params: this.buildParams({ warehouseNo: warehouseNo ?? undefined }) }
    );
  }

  deleteBanknoteTrack(
    banknoteTrackId: string,
    warehouseNo?: number | null
  ): Observable<MikroDocumentDeleteResponse> {
    return this.http.delete<MikroDocumentDeleteResponse>(
      this.buildUrl(`${ROOT}/banknot-takipleri/${encodeURIComponent(banknoteTrackId)}`),
      { params: this.buildParams({ warehouseNo: warehouseNo ?? undefined }) }
    );
  }

  getStockCardWarehouseSettings(
    stockCode: string,
    warehouseNo?: number | null
  ): Observable<StockCardWarehouseSettingsDto[]> {
    return this.getWithQuery<StockCardWarehouseSettingsDto[]>(
      `${ROOT}/stok-kartlari/${encodeURIComponent(stockCode)}/depolar`,
      { warehouseNo: warehouseNo ?? undefined }
    );
  }

  updateStockCardWarehouseSettings(
    stockCode: string,
    warehouseNo: number,
    request: StockCardWarehousePatchHttpRequest
  ): Observable<StockCardWarehouseUpdateResponse> {
    return this.put<StockCardWarehouseUpdateResponse, StockCardWarehousePatchHttpRequest>(
      `${ROOT}/stok-kartlari/${encodeURIComponent(stockCode)}/depolar/${warehouseNo}`,
      request
    );
  }

  bulkUpdateStockCardWarehouseSettings(
    stockCode: string,
    request: StockCardWarehouseBulkPatchHttpRequest
  ): Observable<StockCardWarehouseBulkUpdateResponse> {
    return this.put<StockCardWarehouseBulkUpdateResponse, StockCardWarehouseBulkPatchHttpRequest>(
      `${ROOT}/stok-kartlari/${encodeURIComponent(stockCode)}/depolar/toplu`,
      request
    );
  }

  deleteStockCardWarehouseSettings(
    stockCode: string,
    warehouseNo: number
  ): Observable<MikroDocumentDeleteResponse> {
    return this.delete<MikroDocumentDeleteResponse>(
      `${ROOT}/stok-kartlari/${encodeURIComponent(stockCode)}/depolar/${warehouseNo}`
    );
  }

  getPriceOptions() {
    return this.get<PriceOptions>(`${ROOT}/fiyat-degisiklikleri/secenekler`);
  }

  getPriceHistory(code: string, priceListNo: number, warehouseNo?: number) {
    return this.getWithQuery<PriceHistoryItem[]>(
      `${ROOT}/fiyat-degisiklikleri/gecmis/${encodeURIComponent(code)}`, { priceListNo, warehouseNo });
  }

  changePrices(body: PriceChangeRequest, preview: boolean) {
    return this.post<PriceChangeResult, PriceChangeRequest>(
      `${ROOT}/fiyat-degisiklikleri${preview ? '/onizleme' : ''}`, body);
  }

  getStockSalesPrices(
    stockCode: string,
    warehouseNo?: number | null
  ): Observable<StockSalesPriceDto[]> {
    return this.getWithQuery<StockSalesPriceDto[]>(
      `${ROOT}/stok-kartlari/${encodeURIComponent(stockCode)}/satis-fiyatlari`,
      { warehouseNo: warehouseNo ?? undefined }
    );
  }

  upsertStockSalesPrice(
    stockCode: string,
    warehouseNo: number,
    request: StockSalesPriceUpsertHttpRequest & { previewVersion: string }
  ): Observable<StockSalesPriceUpsertResponse> {
    return this.put<StockSalesPriceUpsertResponse, StockSalesPriceUpsertHttpRequest>(
      `${ROOT}/stok-kartlari/${encodeURIComponent(stockCode)}/satis-fiyatlari/${warehouseNo}`,
      request
    );
  }

  bulkUpsertStockSalesPrice(
    stockCode: string,
    request: StockSalesPriceBulkUpsertHttpRequest & { previewVersion: string }
  ): Observable<StockSalesPriceBulkUpsertResponse> {
    return this.put<StockSalesPriceBulkUpsertResponse, StockSalesPriceBulkUpsertHttpRequest>(
      `${ROOT}/stok-kartlari/${encodeURIComponent(stockCode)}/satis-fiyatlari/toplu`,
      request
    );
  }

  deleteStockSalesPrice(
    stockCode: string,
    warehouseNo: number,
    request: StockSalesPriceDeleteHttpRequest & { expectedGuid: string; expectedUpdatedAt: string }
  ): Observable<MikroDocumentDeleteResponse> {
    return this.http.delete<MikroDocumentDeleteResponse>(
      this.buildUrl(
        `${ROOT}/stok-kartlari/${encodeURIComponent(stockCode)}/satis-fiyatlari/${warehouseNo}`
      ),
      {
        params: this.buildParams(request)
      }
    );
  }

  getStockMovementDocument(
    query: StockMovementDocumentLookupHttpRequest
  ): Observable<StockMovementDocumentDto> {
    return this.getWithQuery<StockMovementDocumentDto>(`${ROOT}/stok-hareketleri`, query);
  }

  findStockMovementDocuments(
    query: StockMovementDocumentLookupHttpRequest
  ): Observable<StockMovementDocumentDto[]> {
    return this.getWithQuery<StockMovementDocumentDto[]>(
      `${ROOT}/stok-hareketleri/eslesmeler`,
      query
    );
  }

  updateStockMovementDocument(
    request: UpdateStockMovementDocumentHttpRequest
  ): Observable<StockMovementDocumentUpdateResponse> {
    return this.put<
      StockMovementDocumentUpdateResponse,
      UpdateStockMovementDocumentHttpRequest
    >(`${ROOT}/stok-hareketleri`, request);
  }

  deleteStockMovementDocument(
    query: StockMovementDocumentDeleteHttpRequest
  ): Observable<MikroDocumentDeleteResponse> {
    return this.http.delete<MikroDocumentDeleteResponse>(
      this.buildUrl(`${ROOT}/stok-hareketleri`),
      {
        params: this.buildParams(query)
      }
    );
  }

  getInventoryCountDocument(
    query: InventoryCountDocumentLookupHttpRequest
  ): Observable<InventoryCountDocumentDto> {
    return this.getWithQuery<InventoryCountDocumentDto>(`${ROOT}/sayim-sonuclari`, query);
  }

  findInventoryCountDocuments(
    query: InventoryCountDocumentSearchHttpRequest
  ): Observable<InventoryCountDocumentDto[]> {
    return this.getWithQuery<InventoryCountDocumentDto[]>(
      `${ROOT}/sayim-sonuclari/eslesmeler`,
      query
    );
  }

  updateInventoryCountDocument(
    request: UpdateInventoryCountDocumentHttpRequest
  ): Observable<InventoryCountDocumentUpdateResponse> {
    return this.put<InventoryCountDocumentUpdateResponse, UpdateInventoryCountDocumentHttpRequest>(
      `${ROOT}/sayim-sonuclari`,
      request
    );
  }

  getCustomerMovementDocument(
    query: CustomerMovementDocumentLookupHttpRequest
  ): Observable<CustomerMovementDocumentDto> {
    return this.getWithQuery<CustomerMovementDocumentDto>(`${ROOT}/cari-hareketleri`, query);
  }

  findCustomerMovementDocuments(
    query: CustomerMovementDocumentLookupHttpRequest
  ): Observable<CustomerMovementDocumentDto[]> {
    return this.getWithQuery<CustomerMovementDocumentDto[]>(
      `${ROOT}/cari-hareketleri/eslesmeler`,
      query
    );
  }

  updateCustomerMovementDocument(
    request: UpdateCustomerMovementDocumentHttpRequest
  ): Observable<CustomerMovementDocumentUpdateResponse> {
    return this.put<
      CustomerMovementDocumentUpdateResponse,
      UpdateCustomerMovementDocumentHttpRequest
    >(`${ROOT}/cari-hareketleri`, request);
  }

  deleteCustomerMovementDocument(
    query: CustomerMovementDocumentDeleteHttpRequest
  ): Observable<MikroDocumentDeleteResponse> {
    return this.http.delete<MikroDocumentDeleteResponse>(
      this.buildUrl(`${ROOT}/cari-hareketleri`),
      {
        params: this.buildParams(query)
      }
    );
  }

  getCompanyOrderDocument(
    query: CompanyOrderDocumentLookupHttpRequest
  ): Observable<CompanyOrderDocumentDto> {
    return this.getWithQuery<CompanyOrderDocumentDto>(`${ROOT}/firma-siparisleri`, query);
  }

  findCompanyOrderDocuments(
    query: CompanyOrderDocumentLookupHttpRequest
  ): Observable<CompanyOrderDocumentDto[]> {
    return this.getWithQuery<CompanyOrderDocumentDto[]>(
      `${ROOT}/firma-siparisleri/eslesmeler`,
      query
    );
  }

  updateCompanyOrderDocument(
    request: UpdateCompanyOrderDocumentHttpRequest
  ): Observable<CompanyOrderDocumentUpdateResponse> {
    return this.put<CompanyOrderDocumentUpdateResponse, UpdateCompanyOrderDocumentHttpRequest>(
      `${ROOT}/firma-siparisleri`,
      request
    );
  }

  deleteCompanyOrderDocument(
    query: CompanyOrderDocumentDeleteHttpRequest
  ): Observable<MikroDocumentDeleteResponse> {
    return this.http.delete<MikroDocumentDeleteResponse>(
      this.buildUrl(`${ROOT}/firma-siparisleri`),
      {
        params: this.buildParams(query)
      }
    );
  }

  getWarehouseOrderDocument(
    query: WarehouseOrderDocumentLookupHttpRequest
  ): Observable<WarehouseOrderDocumentDto> {
    return this.getWithQuery<WarehouseOrderDocumentDto>(`${ROOT}/depo-siparisleri`, query);
  }

  findWarehouseOrderDocuments(
    query: WarehouseOrderDocumentLookupHttpRequest
  ): Observable<WarehouseOrderDocumentDto[]> {
    return this.getWithQuery<WarehouseOrderDocumentDto[]>(
      `${ROOT}/depo-siparisleri/eslesmeler`,
      query
    );
  }

  updateWarehouseOrderDocument(
    request: UpdateWarehouseOrderDocumentHttpRequest
  ): Observable<WarehouseOrderDocumentUpdateResponse> {
    return this.put<WarehouseOrderDocumentUpdateResponse, UpdateWarehouseOrderDocumentHttpRequest>(
      `${ROOT}/depo-siparisleri`,
      request
    );
  }

  deleteWarehouseOrderDocument(
    query: WarehouseOrderDocumentDeleteHttpRequest
  ): Observable<MikroDocumentDeleteResponse> {
    return this.http.delete<MikroDocumentDeleteResponse>(
      this.buildUrl(`${ROOT}/depo-siparisleri`),
      {
        params: this.buildParams(query)
      }
    );
  }
}
