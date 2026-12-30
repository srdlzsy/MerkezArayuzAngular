import { Injectable } from '@angular/core';
import { Observable, map, of, throwError } from 'rxjs';

import {
  IBanknoteMovementsCT,
  ICashRegisterDetails,
  ICashier,
  IEtiketBasimProduct,
  IFurpaLabelDocumentListItemApiDto,
  IFurpaLabelDocumentProductApiDto,
  IFurpaLabelPriceChangedProductApiDto,
  IFurpaLabelTagApiDto,
  IFurpaBanknoteMovementItemApiDto,
  IFurpaBanknoteTrackApiDto,
  IFurpaBanknoteTypeItemApiDto,
  IFurpaCashierLookupItemApiDto,
  IFurpaCashierSearchItemApiDto,
  IFurpaCashRegistryItemApiDto,
  IFurpaCashRegisterLookupItemApiDto,
  IFurpaCashSummaryDetailItemApiDto,
  IFurpaCashSummaryListItemApiDto,
  IFurpaCashSummaryReportItemApiDto,
  IFurpaCashTurnoverDetailApiDto,
  IFurpaCashTurnoverListItemApiDto,
  IFurpaCashTurnoverOverviewApiDto,
  IFurpaCreateBanknoteTrackRequestApiDto,
  IFurpaCreateBanknoteTrackResponseApiDto,
  IFurpaCreateCashSummaryRequestApiDto,
  IFurpaCreateCashSummaryResponseApiDto,
  IFurpaDeleteCashSummaryResponseApiDto,
  IFurpaGiftCheckMovementItemApiDto,
  IFurpaGiftCheckTypeItemApiDto,
  IFurpaOnlineCashRegisterDetailApiDto,
  IFurpaPaymentTypeLookupItemApiDto,
  IManavKunyeTag,
  ManavCodeListItemDto,
  IFurpaUpdateCashSummaryBanknotesRequestApiDto,
  IFurpaUpdateCashSummaryBanknotesResponseApiDto,
  IFurpaUpdateCashSummaryDetailsRequestApiDto,
  IFurpaUpdateCashSummaryDetailsResponseApiDto,
  IGiftCheckMovementsCT,
  ILabelDocument,
  ISummariesCT,
  ISummariesDetailsCT,
  IKunyeTag,
  KasaHareketBranchDto,
  KasaHareketCashSummaryComparisonDto,
  KasaHareketCashSummaryComparisonHttpRequest,
  KasaHareketCashRegisterDto,
  KasaHareketDetailDto,
  KasaHareketDetailHttpRequest,
  KasaHareketDeleteStagingHttpRequest,
  KasaHareketImportHttpRequest,
  KasaHareketImportResultDto,
  KasaHareketMikroTransferHttpRequest,
  KasaHareketMikroTransferRangeHttpRequest,
  KasaHareketProcedureResultDto,
  KasaHareketReportHttpRequest,
  KasaHareketReportRowDto,
  KasaHareketReportSummaryDto,
  KasaHareketGunlukSatisIadeRaporuHttpRequest,
  KasaHareketGunlukSatisIadeRaporuRowDto,
  KasaHareketSalesComparisonDto,
  KasaHareketSalesComparisonHttpRequest,
  KasaHareketSatisMutabakatReportDto,
  KasaHareketDosyaBilgiDto,
  KasaHareketDosyaKopyalaResultDto,
  KasaHareketDosyaIcerikDto,
  KasaHareketKasaZDetayReportDto,
  KasaHareketBirlikKartReportDto,
  KasaHareketFisIptalReportDto,
  KasaHareketFisIptalDetailDto,
  KasaHareketGiderPusulasiReportDto,
  KasaHareketGiderPusulasiDetailDto,
  KasaHareketTrendyolReportDto,
  KasaHareketNakitReportDto,
  KasaHareketScheduledImportHttpRequest,
  KasaHareketMagazaGiderleriHttpRequest,
  KasaHareketMagazaGiderleriReportDto,
  KasaHareketTransferStatusDto,
  KasaHareketTransferStatusHttpRequest,
  KasaHareketVatMismatchReportDto,
  KasaHareketVatMismatchReportHttpRequest,
  KasaCiroBranchDto,
  KasaCiroImportHttpRequest,
  KasaCiroImportResultDto,
  // Yeni DTOs
  CashTurnoverDetailDto,
  CashTurnoverDetailHttpRequest,
  CashTurnoverListItemDto,
  CashTurnoverOverviewDto,
  CashTurnoverRouteSource,
  CashSummaryListItemDto,
  CashSummaryReportItemDto,
  CashSummaryZReportTotalDto,
  CreateCashSummaryHttpRequest,
  CreateCashSummaryResponse,
  UpdateCashSummaryDetailsHttpRequest,
  UpdateCashSummaryDetailsResponse,
  UpdateCashSummaryHeaderHttpRequest,
  UpdateCashSummaryHeaderResponse,
  UpdateCashSummaryBanknotesHttpRequest,
  UpdateCashSummaryBanknotesResponse,
  UpdateCashSummaryGiftChecksHttpRequest,
  UpdateCashSummaryGiftChecksResponse,
  DeleteCashSummaryResponse,
  CashSummaryDateHttpRequest,
  BanknoteTrackDailySummaryTotalDto,
  BirlikKartDetayRequest,
  BirlikKartDetayResponse,
  BirlikKartGuncelleResponse,
  BirlikKartSorgulamaGuncelleRequest,
  BirlikKartSorgulamaRequest,
  BirlikKartSorgulamaResponse,
  EtiketBasimAcceptanceRecordDto,
  EtiketBasimCalculationDto,
  EtiketBasimCalculationHttpRequest,
  EtiketBasimDateHttpRequest,
  EtiketBasimDepotStockReportDto,
  EtiketBasimDepotStockReportHttpRequest,
  EtiketBasimLabelDto,
  EtiketBasimReceivedProductReportDto,
  EtiketBasimReferenceSearchHttpRequest,
  EtiketBasimStockDto,
  EtiketBasimStockSearchHttpRequest,
  EtiketBasimSupplierDto,
  ManavMalKabulVeEtiketCreateMicroGoodsReceiptHttpRequest,
  ManavMalKabulVeEtiketCreateMicroGoodsReceiptResultDto,
  ManavMalKabulVeEtiketGoodsReceiptComparisonItemDto,
  ManavMalKabulVeEtiketIncomingInvoiceDto,
  ManavMalKabulVeEtiketIncomingInvoiceHttpRequest,
  ManavMalKabulVeEtiketInvoiceDetailDto,
  ManavMalKabulVeEtiketMicroGoodsReceiptDocumentDto,
  ManavMalKabulVeEtiketMicroGoodsReceiptQueryHttpRequest,
  SaveEtiketBasimAcceptanceRecordHttpRequest,
  ActivePromotionProductListHttpRequest,
  LabelPriceChangedProductListHttpRequest,
  LabelTagListHttpRequest,
  WarehouseOrderDateRangeHttpRequest,
  YeniKasaAnalizHttpRequest,
  YeniKasaSubeDto,
  YeniKasaAnomalyItemDto,
  YeniKasaCiroOzetItemDto,
  YeniKasaDashboardOzetDto,
  YeniKasaFisDetayDto,
  YeniKasaFisDetayHttpRequest,
  YeniKasaFisMutabakatItemDto,
  YeniKasaKasaOzetItemDto,
  YeniKasaPaymentMethodItemDto,
  YeniKasaSaglikOzetItemDto
} from '@interfaces';

import {
  buildProblemError,
  formatDateTimeFilter,
  toBooleanValue,
  toNumberValue,
  toStringValue
} from '../furpa-merkez-api.utils';
import { BaseApiService } from '../base-api.service';

export interface PromotionSales {
  promotionId: number;
  name: string;
  code: string;
  warehouseNo: number;
  receiptCount: number;
  gross: number;
  discount: number;
  net: number;
  averageBasket: number;
}

const ETIKET_BASIM_ROOT = 'kasa-islemleri/manav-mal-kabul-etiket';
const BIRLIK_KART_ROOT = 'kasa-islemleri/birlik-kart-sorgulama';

@Injectable({
  providedIn: 'root'
})
export class KasaIslemleriService extends BaseApiService {
  getYeniKasaSubeleri(): Observable<YeniKasaSubeDto[]> {
    return this.get<YeniKasaSubeDto[]>('kasa-islemleri/yeni-kasa-analizleri/subeler');
  }

  getYeniKasaPromosyonAnalizi(request: YeniKasaAnalizHttpRequest) {
    return this.getWithQuery<PromotionSales[]>('kasa-islemleri/yeni-kasa-analizleri/promosyon-analizi', request);
  }

  getUrunEtiketleri(
    zamanlama: string,
    warehouseNo?: number | null
  ): Observable<IEtiketBasimProduct[]> {
    const dateTimeFilter = formatDateTimeFilter(zamanlama);

    if (!dateTimeFilter) {
      return of([]);
    }

    const request: LabelPriceChangedProductListHttpRequest = {
      dateTimeFilter,
      warehouseNo: warehouseNo ?? undefined
    };

    return this.getWithQuery<
      IFurpaLabelPriceChangedProductApiDto[],
      LabelPriceChangedProductListHttpRequest
    >('kasa-islemleri/etiket-belgeleri/fiyati-degisen-urunler', request).pipe(
      map((products: IFurpaLabelPriceChangedProductApiDto[]) =>
        products.map((product) => this.toLabelProduct(product))
      )
    );
  }

  getAktifPromosyonluUrunler(
    warehouseNo?: number | null
  ): Observable<IEtiketBasimProduct[]> {
    const request: ActivePromotionProductListHttpRequest = {
      warehouseNo: warehouseNo ?? undefined
    };

    return this.getWithQuery<
      IFurpaLabelPriceChangedProductApiDto[],
      ActivePromotionProductListHttpRequest
    >('kasa-islemleri/etiket-belgeleri/aktif-promosyonlu-urunler', request).pipe(
      map((products: IFurpaLabelPriceChangedProductApiDto[]) =>
        products.map((product) => this.toLabelProduct(product))
      )
    );
  }

  private toLabelProduct(product: IFurpaLabelPriceChangedProductApiDto): IEtiketBasimProduct {
    return {
      package: '',
      packageFactor: '',
      lastUpdateDate: '',
      barcodeContent: product.barcode ?? '',
      bulkSaleTaxRate: 0,
      retailSaleTaxRate: 0,
      supplierCode: '',
      isClosedToSale: 0,
      isClosedToOrder: 0,
      isClosedToReceiving: 0,
      isPassive: false,
      unitName2: '',
      typeCode: '',
      sectorCode: '',
      shelfLife: 0,
      type: '',
      orderGuid: null,
      canBeCalled: true,
      quantity: 0,
      deliveredQuantity: 0,
      documentOrderNo: 0,
      categoryCode: '',
      ...product,
      barcode: product.barcode ?? '',
      barcodes: product.barcodes ?? [],
      oldPrice: product.oldPrice ?? 0,
      priceChangeDate: product.priceChangeDate ?? '',
      origin: product.origin ?? '',
      isDomestic: product.isDomestic ?? 0,
      unitPriceFactor: product.unitPriceFactor ?? 0,
      alternativeUnitName: product.alternativeUnitName ?? '',
      unitName: product.unitName ?? ''
    };
  }

  getSonGelenEtiketUrunleri(warehouseNo?: number | null, take = 200): Observable<IEtiketBasimProduct[]> {
    return this.getWithQuery<IFurpaLabelDocumentProductApiDto[]>(
      'kasa-islemleri/etiket-belgeleri/son-gelen-urunler',
      { warehouseNo: warehouseNo ?? undefined, take }
    );
  }

  getEtiketBelgesi(docId: number): Observable<IEtiketBasimProduct[]> {
    return this.get<IFurpaLabelDocumentProductApiDto[]>(`kasa-islemleri/etiket-belgeleri/${docId}`);
  }

  getEtiketUrunDetayi(
    productCode: string,
    warehouseNo?: number | null
  ): Observable<IEtiketBasimProduct> {
    return this.getWithQuery<IFurpaLabelDocumentProductApiDto>(
      'kasa-islemleri/etiket-belgeleri/urun-detayi',
      {
        productCode,
        warehouseNo: warehouseNo ?? undefined
      }
    );
  }

  getEklenenSonOnEtiketBelgesi(warehouseNo?: number | null): Observable<ILabelDocument[]> {
    return this.getWithQuery<IFurpaLabelDocumentListItemApiDto[]>('kasa-islemleri/etiket-belgeleri/son', {
      warehouseNo: warehouseNo ?? undefined,
      take: 10
    });
  }

  getKunyeler(tarih: string, warehouseNo?: number | null): Observable<IKunyeTag[]> {
    const request: LabelTagListHttpRequest = {
      dateToGet: tarih.slice(0, 10),
      warehouseNo: warehouseNo ?? undefined
    };

    return this.getWithQuery<IFurpaLabelTagApiDto[], LabelTagListHttpRequest>(
      'kasa-islemleri/kunye-etiket-yazdirma',
      request
    );
  }

  getManavKunyeEtiketleri(
    warehouseNo: number,
    dateToGet?: string | null
  ): Observable<IManavKunyeTag[]> {
    return this.getWithQuery<IManavKunyeTag[]>(
      'kasa-islemleri/manav-kunye-etiket-yazdirma/detayli-etiketler',
      {
        warehouseNo,
        dateToGet: dateToGet?.slice(0, 10) || undefined
      }
    );
  }

  getManavKodListesi(): Observable<ManavCodeListItemDto[]> {
    return this.get<ManavCodeListItemDto[]>(
      'kasa-islemleri/manav-kunye-etiket-yazdirma/kod-listesi'
    );
  }

  searchEtiketBasimSuppliers(
    request: EtiketBasimReferenceSearchHttpRequest
  ): Observable<EtiketBasimSupplierDto[]> {
    return this.getWithQuery<EtiketBasimSupplierDto[], EtiketBasimReferenceSearchHttpRequest>(
      `${ETIKET_BASIM_ROOT}/suppliers`,
      {
        query: request.query?.trim() || undefined,
        take: request.take ?? 20
      }
    );
  }

  getEtiketBasimSupplierByName(name: string): Observable<EtiketBasimSupplierDto> {
    return this.getWithQuery<EtiketBasimSupplierDto, { name: string }>(
      `${ETIKET_BASIM_ROOT}/suppliers/by-name`,
      { name: name.trim() }
    );
  }

  searchEtiketBasimStocks(
    request: EtiketBasimStockSearchHttpRequest
  ): Observable<EtiketBasimStockDto[]> {
    return this.getWithQuery<EtiketBasimStockDto[], EtiketBasimStockSearchHttpRequest>(
      `${ETIKET_BASIM_ROOT}/stocks`,
      {
        query: request.query?.trim() || undefined,
        prefix: request.prefix?.trim() || 'MNV',
        take: request.take ?? 20
      }
    );
  }

  getEtiketBasimStockByName(name: string): Observable<EtiketBasimStockDto> {
    return this.getWithQuery<EtiketBasimStockDto, { name: string }>(
      `${ETIKET_BASIM_ROOT}/stocks/by-name`,
      { name: name.trim() }
    );
  }

  getEtiketBasimStock(stockCode: string): Observable<EtiketBasimStockDto> {
    return this.get<EtiketBasimStockDto>(
      `${ETIKET_BASIM_ROOT}/stocks/${encodeURIComponent(stockCode.trim())}`
    );
  }

  calculateEtiketBasimAcceptanceRecord(
    request: EtiketBasimCalculationHttpRequest
  ): Observable<EtiketBasimCalculationDto> {
    return this.post<EtiketBasimCalculationDto, EtiketBasimCalculationHttpRequest>(
      `${ETIKET_BASIM_ROOT}/acceptance-records/calculate`,
      request
    );
  }

  getEtiketBasimAcceptanceRecords(
    date: string
  ): Observable<EtiketBasimAcceptanceRecordDto[]> {
    return this.getWithQuery<EtiketBasimAcceptanceRecordDto[], EtiketBasimDateHttpRequest>(
      `${ETIKET_BASIM_ROOT}/acceptance-records`,
      { date }
    );
  }

  getManavMalKabulVeEtiketIncomingInvoices(
    request: ManavMalKabulVeEtiketIncomingInvoiceHttpRequest
  ): Observable<ManavMalKabulVeEtiketIncomingInvoiceDto[]> {
    return this.getWithQuery<
      ManavMalKabulVeEtiketIncomingInvoiceDto[],
      ManavMalKabulVeEtiketIncomingInvoiceHttpRequest
    >(`${ETIKET_BASIM_ROOT}/incoming-invoices`, {
      startDate: request.startDate,
      endDate: request.endDate,
      supplierCode: request.supplierCode?.trim() || undefined,
      searchText: request.searchText?.trim() || undefined,
      includeArchived: request.includeArchived ?? false,
      take: request.take ?? 100
    });
  }

  getManavMalKabulVeEtiketIncomingInvoiceDetail(
    invoiceLookupId: string,
    supplierCode?: string | null
  ): Observable<ManavMalKabulVeEtiketInvoiceDetailDto> {
    return this.getWithQuery<ManavMalKabulVeEtiketInvoiceDetailDto, { supplierCode?: string }>(
      `${ETIKET_BASIM_ROOT}/incoming-invoices/${encodeURIComponent(invoiceLookupId.trim())}/detail`,
      { supplierCode: supplierCode?.trim() || undefined }
    );
  }

  getManavMalKabulVeEtiketIncomingInvoiceDetailByEttn(
    ettn: string,
    supplierCode?: string | null
  ): Observable<ManavMalKabulVeEtiketInvoiceDetailDto> {
    return this.getWithQuery<ManavMalKabulVeEtiketInvoiceDetailDto, { supplierCode?: string }>(
      `${ETIKET_BASIM_ROOT}/incoming-invoices/ettn/${encodeURIComponent(ettn.trim())}`,
      { supplierCode: supplierCode?.trim() || undefined }
    );
  }

  getEtiketBasimAcceptanceRecord(id: number): Observable<EtiketBasimAcceptanceRecordDto> {
    return this.get<EtiketBasimAcceptanceRecordDto>(
      `${ETIKET_BASIM_ROOT}/acceptance-records/${id}`
    );
  }

  createEtiketBasimAcceptanceRecord(
    request: SaveEtiketBasimAcceptanceRecordHttpRequest
  ): Observable<EtiketBasimAcceptanceRecordDto> {
    return this.post<
      EtiketBasimAcceptanceRecordDto,
      SaveEtiketBasimAcceptanceRecordHttpRequest
    >(`${ETIKET_BASIM_ROOT}/acceptance-records`, request);
  }

  updateEtiketBasimAcceptanceRecord(
    id: number,
    request: SaveEtiketBasimAcceptanceRecordHttpRequest
  ): Observable<EtiketBasimAcceptanceRecordDto> {
    return this.put<
      EtiketBasimAcceptanceRecordDto,
      SaveEtiketBasimAcceptanceRecordHttpRequest
    >(`${ETIKET_BASIM_ROOT}/acceptance-records/${id}`, request);
  }

  deleteEtiketBasimAcceptanceRecord(id: number): Observable<void> {
    return this.delete<void>(`${ETIKET_BASIM_ROOT}/acceptance-records/${id}`);
  }

  getEtiketBasimLabel(id: number): Observable<EtiketBasimLabelDto> {
    return this.get<EtiketBasimLabelDto>(
      `${ETIKET_BASIM_ROOT}/acceptance-records/${id}/label`
    );
  }

  previewEtiketBasimLabel(
    request: SaveEtiketBasimAcceptanceRecordHttpRequest
  ): Observable<EtiketBasimLabelDto> {
    return this.post<EtiketBasimLabelDto, SaveEtiketBasimAcceptanceRecordHttpRequest>(
      `${ETIKET_BASIM_ROOT}/labels/preview`,
      request
    );
  }

  getEtiketBasimReceivedProductsReport(
    date: string
  ): Observable<EtiketBasimReceivedProductReportDto[]> {
    return this.getWithQuery<EtiketBasimReceivedProductReportDto[], EtiketBasimDateHttpRequest>(
      `${ETIKET_BASIM_ROOT}/reports/received-products`,
      { date }
    );
  }

  getEtiketBasimDepotStockReport(
    request: EtiketBasimDepotStockReportHttpRequest
  ): Observable<EtiketBasimDepotStockReportDto[]> {
    return this.getWithQuery<
      EtiketBasimDepotStockReportDto[],
      EtiketBasimDepotStockReportHttpRequest
    >(`${ETIKET_BASIM_ROOT}/reports/depot-stock`, request);
  }

  transferEtiketBasimGoodsReceipts(
    request: ManavMalKabulVeEtiketCreateMicroGoodsReceiptHttpRequest
  ): Observable<ManavMalKabulVeEtiketCreateMicroGoodsReceiptResultDto> {
    return this.post<
      ManavMalKabulVeEtiketCreateMicroGoodsReceiptResultDto,
      ManavMalKabulVeEtiketCreateMicroGoodsReceiptHttpRequest
    >(
      `${ETIKET_BASIM_ROOT}/micro/goods-receipts`,
      request
    );
  }

  getManavMalKabulVeEtiketMicroGoodsReceipts(
    request: ManavMalKabulVeEtiketMicroGoodsReceiptQueryHttpRequest
  ): Observable<ManavMalKabulVeEtiketMicroGoodsReceiptDocumentDto[]> {
    return this.getWithQuery<
      ManavMalKabulVeEtiketMicroGoodsReceiptDocumentDto[],
      ManavMalKabulVeEtiketMicroGoodsReceiptQueryHttpRequest
    >(`${ETIKET_BASIM_ROOT}/micro/goods-receipts`, request);
  }

  getManavMalKabulVeEtiketGoodsReceiptComparison(
    request: ManavMalKabulVeEtiketMicroGoodsReceiptQueryHttpRequest
  ): Observable<ManavMalKabulVeEtiketGoodsReceiptComparisonItemDto[]> {
    return this.getWithQuery<
      ManavMalKabulVeEtiketGoodsReceiptComparisonItemDto[],
      ManavMalKabulVeEtiketMicroGoodsReceiptQueryHttpRequest
    >(`${ETIKET_BASIM_ROOT}/micro/goods-receipts/comparison`, request);
  }

  createManavMalKabulVeEtiketMicroGoodsReceipt(
    request: ManavMalKabulVeEtiketCreateMicroGoodsReceiptHttpRequest
  ): Observable<ManavMalKabulVeEtiketCreateMicroGoodsReceiptResultDto> {
    return this.transferEtiketBasimGoodsReceipts(request);
  }

  getIcmaller(dateToGet: string): Observable<ISummariesCT[]> {
    return this.getWithQuery<IFurpaCashSummaryListItemApiDto[]>('kasa-islemleri/kasa-sayimlari', {
      dateToGet
    }).pipe(
      map((items: IFurpaCashSummaryListItemApiDto[]) =>
        items.map((item: IFurpaCashSummaryListItemApiDto) => this.mapSummary(item))
      )
    );
  }

  getIcmalRaporu(dateToGet: string, warehouseNo?: number | null): Observable<IFurpaCashSummaryReportItemApiDto[]> {
    return this.getWithQuery<IFurpaCashSummaryReportItemApiDto[]>('kasa-islemleri/kasa-sayimlari/rapor', {
      dateToGet,
      warehouseNo: warehouseNo ?? undefined
    });
  }

  getIcmalDetaylari(
    documentSerie: string,
    documentOrderNo: number,
    warehouseNo?: number | null
  ): Observable<ISummariesDetailsCT[]> {
    return this.getWithQuery<IFurpaCashSummaryDetailItemApiDto[]>(
      `kasa-islemleri/kasa-sayimlari/${encodeURIComponent(documentSerie)}/${documentOrderNo}/detaylar`,
      {
        warehouseNo: warehouseNo ?? undefined
      }
    ).pipe(
      map((items: IFurpaCashSummaryDetailItemApiDto[]) =>
        items.map((item: IFurpaCashSummaryDetailItemApiDto) => this.mapSummaryDetail(item))
      )
    );
  }

  getKayitliIcmalZReportToplami(
    documentSerie: string,
    documentOrderNo: number,
    warehouseNo?: number | null
  ): Observable<CashSummaryZReportTotalDto> {
    return this.getWithQuery<CashSummaryZReportTotalDto>(
      `kasa-islemleri/kasa-sayimlari/${encodeURIComponent(documentSerie)}/${documentOrderNo}/z-rapor-toplam`,
      {
        warehouseNo: warehouseNo ?? undefined
      }
    );
  }

  getNakitHareketDetayi(
    documentSerie: string,
    documentOrderNo: number,
    warehouseNo?: number | null
  ): Observable<IBanknoteMovementsCT[]> {
    return this.getWithQuery<IFurpaBanknoteMovementItemApiDto[]>(
      `kasa-islemleri/kasa-sayimlari/${encodeURIComponent(documentSerie)}/${documentOrderNo}/banknot-hareketleri`,
      {
        warehouseNo: warehouseNo ?? undefined
      }
    ).pipe(
      map((items: IFurpaBanknoteMovementItemApiDto[]) =>
        items.map((item: IFurpaBanknoteMovementItemApiDto) => this.mapBanknote(item))
      )
    );
  }

  getBanknotTakipleri(
    dateToGet: string,
    warehouseNo?: number | null,
    search?: string | null,
    endDate?: string | null
  ): Observable<IFurpaBanknoteTrackApiDto[]> {
    const normalizedEndDate = endDate?.trim() || undefined;
    return this.getWithQuery<IFurpaBanknoteTrackApiDto[]>(
      'kasa-islemleri/banknot-takipleri',
      {
        dateToGet,
        endDate:
          normalizedEndDate && normalizedEndDate !== dateToGet.trim()
            ? normalizedEndDate
            : undefined,
        warehouseNo: warehouseNo ?? undefined,
        search: search?.trim() || undefined
      }
    );
  }

  getBanknotTakipDetayi(banknoteTrackId: string): Observable<IFurpaBanknoteTrackApiDto> {
    return this.get<IFurpaBanknoteTrackApiDto>(
      `kasa-islemleri/banknot-takipleri/${encodeURIComponent(banknoteTrackId)}`
    );
  }

  getBanknotSayimToplami(
    dateToGet: string,
    warehouseNo?: number | null
  ): Observable<BanknoteTrackDailySummaryTotalDto> {
    return this.getWithQuery<BanknoteTrackDailySummaryTotalDto, CashSummaryDateHttpRequest>(
      'kasa-islemleri/banknot-takipleri/sayim-toplami',
      {
        dateToGet,
        warehouseNo: warehouseNo ?? undefined
      }
    );
  }

  getHediyeCekiHareketDetaylari(
    documentSerie: string,
    documentOrderNo: number,
    warehouseNo?: number | null
  ): Observable<IGiftCheckMovementsCT[]> {
    return this.getWithQuery<IFurpaGiftCheckMovementItemApiDto[]>(
      `kasa-islemleri/kasa-sayimlari/${encodeURIComponent(documentSerie)}/${documentOrderNo}/hediye-ceki-hareketleri`,
      {
        warehouseNo: warehouseNo ?? undefined
      }
    ).pipe(
      map((items: IFurpaGiftCheckMovementItemApiDto[]) =>
        items.map((item: IFurpaGiftCheckMovementItemApiDto) => this.mapGiftCheck(item))
      )
    );
  }

  getKasiyerVeMudur(cashierCode: string, managerCode: string): Observable<ICashier[]> {
    return this.getWithQuery<IFurpaCashierLookupItemApiDto[]>('kasa-islemleri/kasa-sayimlari/kasiyerler/ikili', {
      cashierCode,
      managerCode
    }).pipe(
      map((items: IFurpaCashierLookupItemApiDto[]) =>
        items.map((item: IFurpaCashierLookupItemApiDto) => this.mapCashier(item))
      )
    );
  }

  searchKasiyerler(filterString: string): Observable<IFurpaCashierSearchItemApiDto[]> {
    return this.getWithQuery<IFurpaCashierSearchItemApiDto[]>('kasa-islemleri/kasa-sayimlari/kasiyerler', {
      filterString
    });
  }

  getKasalar(branchNo: number): Observable<IFurpaCashRegistryItemApiDto[]> {
    return this.getWithQuery<IFurpaCashRegistryItemApiDto[]>('kasa-islemleri/kasa-sayimlari/kasalar', {
      branchNo
    });
  }

  getZRaporuToplamDeger(
    documentSerie: string | null | undefined,
    warehouseNo: number,
    zNo: number,
    cashNo: number
  ): Observable<number | null> {
    return this.getWithQuery<unknown>('kasa-islemleri/kasa-sayimlari/z-rapor-toplam', {
      documentSerie: documentSerie?.trim() || undefined,
      warehouseNo,
      zReportNo: zNo,
      cashNo
    }).pipe(map((value: unknown) => this.mapNullableNumber(value)));
  }

  getKasaKayitDetayi(cashNo: number, branchNo?: number): Observable<ICashRegisterDetails | null> {
    return this.getWithQuery<IFurpaCashRegisterLookupItemApiDto>('kasa-islemleri/kasa-sayimlari/kasa-detayi', {
      cashNo,
      branchNo
    }).pipe(map((item: IFurpaCashRegisterLookupItemApiDto) => this.mapCashRegister(item)));
  }

  getKasaKayitDetayiByCashRegisterNo(cashRegisterNo: string): Observable<ICashRegisterDetails | null> {
    return this.getWithQuery<IFurpaCashRegisterLookupItemApiDto>('kasa-islemleri/kasa-sayimlari/kasa-detayi', {
      cashRegisterNo
    }).pipe(map((item: IFurpaCashRegisterLookupItemApiDto) => this.mapCashRegister(item)));
  }

  getBanknotTipleri(): Observable<IFurpaBanknoteTypeItemApiDto[]> {
    return this.get<IFurpaBanknoteTypeItemApiDto[]>('kasa-islemleri/kasa-sayimlari/banknot-tipleri');
  }

  getHediyeCekiTipleri(): Observable<IFurpaGiftCheckTypeItemApiDto[]> {
    return this.get<IFurpaGiftCheckTypeItemApiDto[]>('kasa-islemleri/kasa-sayimlari/hediye-ceki-tipleri');
  }

  getBankaOdemeTipleri(cashNo: number, branchNo: number): Observable<IFurpaPaymentTypeLookupItemApiDto[]> {
    return this.getWithQuery<IFurpaPaymentTypeLookupItemApiDto[]>(
      'kasa-islemleri/kasa-sayimlari/odeme-tipleri/banka',
      {
        cashNo,
        branchNo
      }
    );
  }

  getYemekCekiOdemeTipleri(): Observable<IFurpaPaymentTypeLookupItemApiDto[]> {
    return this.get<IFurpaPaymentTypeLookupItemApiDto[]>(
      'kasa-islemleri/kasa-sayimlari/odeme-tipleri/yemek-ceki'
    );
  }

  getOnlineOdemeTipleri(): Observable<IFurpaPaymentTypeLookupItemApiDto[]> {
    return this.get<IFurpaPaymentTypeLookupItemApiDto[]>(
      'kasa-islemleri/kasa-sayimlari/odeme-tipleri/online'
    );
  }

  getMasrafPusulasiOdemeTipleri(): Observable<IFurpaPaymentTypeLookupItemApiDto[]> {
    return this.get<IFurpaPaymentTypeLookupItemApiDto[]>(
      'kasa-islemleri/kasa-sayimlari/odeme-tipleri/masraf-pusulasi'
    );
  }

  getMagazaMasrafiOdemeTipleri(): Observable<IFurpaPaymentTypeLookupItemApiDto[]> {
    return this.get<IFurpaPaymentTypeLookupItemApiDto[]>(
      'kasa-islemleri/kasa-sayimlari/odeme-tipleri/magaza-masrafi'
    );
  }

  getOnlineKasaDetaylari(): Observable<IFurpaOnlineCashRegisterDetailApiDto[]> {
    return this.get<IFurpaOnlineCashRegisterDetailApiDto[]>(
      'kasa-islemleri/kasa-sayimlari/online-kasa-detaylari'
    );
  }

  createBanknoteTrack(
    request: IFurpaCreateBanknoteTrackRequestApiDto
  ): Observable<IFurpaCreateBanknoteTrackResponseApiDto> {
    return this.post<
      IFurpaCreateBanknoteTrackResponseApiDto,
      IFurpaCreateBanknoteTrackRequestApiDto
    >('kasa-islemleri/banknot-takipleri', request);
  }

  getKasaCiroAktarimiSubeleri(): Observable<KasaCiroBranchDto[]> {
    return this.get<KasaCiroBranchDto[]>(
      'kasa-islemleri/kasa-ciro-aktarimi/subeler'
    );
  }

  importKasaCiroMetin(
    request: KasaCiroImportHttpRequest
  ): Observable<KasaCiroImportResultDto> {
    return this.post<KasaCiroImportResultDto, KasaCiroImportHttpRequest>(
      'kasa-islemleri/kasa-ciro-aktarimi/metin/aktar',
      request
    );
  }

  getKasaHareketSubeleri(): Observable<KasaHareketBranchDto[]> {
    return this.get<KasaHareketBranchDto[]>(
      'kasa-islemleri/kasa-hareket-aktarimi/subeler'
    );
  }

  getKasaHareketKasalar(branchNo: number): Observable<KasaHareketCashRegisterDto[]> {
    return this.get<KasaHareketCashRegisterDto[]>(
      `kasa-islemleri/kasa-hareket-aktarimi/subeler/${branchNo}/kasalar`
    );
  }

  importKasaHareketleri(
    request: KasaHareketImportHttpRequest
  ): Observable<KasaHareketImportResultDto> {
    return this.post<KasaHareketImportResultDto, KasaHareketImportHttpRequest>(
      'kasa-islemleri/kasa-hareket-aktarimi/hareketler/aktar',
      request
    );
  }

  importKasaHareketIptalBelgeleri(
    request: KasaHareketImportHttpRequest
  ): Observable<KasaHareketImportResultDto> {
    return this.post<KasaHareketImportResultDto, KasaHareketImportHttpRequest>(
      'kasa-islemleri/kasa-hareket-aktarimi/iptal-belgeleri/aktar',
      request
    );
  }

  runKasaHareketZamanliAktarim(
    request: KasaHareketScheduledImportHttpRequest
  ): Observable<KasaHareketImportResultDto> {
    return this.post<
      KasaHareketImportResultDto,
      KasaHareketScheduledImportHttpRequest
    >('kasa-islemleri/kasa-hareket-aktarimi/zamanli-aktarim/calistir', request);
  }

  deleteKasaHareketStaging(
    request: KasaHareketDeleteStagingHttpRequest
  ): Observable<KasaHareketProcedureResultDto> {
    return this.deleteWithBody<
      KasaHareketProcedureResultDto,
      KasaHareketDeleteStagingHttpRequest
    >('kasa-islemleri/kasa-hareket-aktarimi/staging', request);
  }

  transferKasaHareketToMikro(
    request: KasaHareketMikroTransferHttpRequest
  ): Observable<KasaHareketProcedureResultDto> {
    return this.post<KasaHareketProcedureResultDto, KasaHareketMikroTransferHttpRequest>(
      'kasa-islemleri/kasa-hareket-aktarimi/mikro/aktar',
      request
    );
  }

  deleteKasaHareketFromMikro(
    request: KasaHareketMikroTransferHttpRequest
  ): Observable<KasaHareketProcedureResultDto> {
    return this.deleteWithBody<
      KasaHareketProcedureResultDto,
      KasaHareketMikroTransferHttpRequest
    >('kasa-islemleri/kasa-hareket-aktarimi/mikro', request);
  }

  transferKasaHareketRangeToMikro(
    request: KasaHareketMikroTransferRangeHttpRequest
  ): Observable<KasaHareketProcedureResultDto> {
    return this.post<
      KasaHareketProcedureResultDto,
      KasaHareketMikroTransferRangeHttpRequest
    >('kasa-islemleri/kasa-hareket-aktarimi/mikro/aralik-aktar', request);
  }

  getKasaHareketTransferStatus(
    request: KasaHareketTransferStatusHttpRequest
  ): Observable<KasaHareketTransferStatusDto> {
    return this.getWithQuery<KasaHareketTransferStatusDto, KasaHareketTransferStatusHttpRequest>(
      'kasa-islemleri/kasa-hareket-aktarimi/durum',
      request
    );
  }

  getKasaHareketKdvUyumsuzlukRaporu(
    request: KasaHareketVatMismatchReportHttpRequest
  ): Observable<KasaHareketVatMismatchReportDto> {
    return this.getWithQuery<
      KasaHareketVatMismatchReportDto,
      KasaHareketVatMismatchReportHttpRequest
    >('kasa-islemleri/kasa-hareket-aktarimi/kdv-uyumsuzluk-raporu', request);
  }

  exportKasaHareketKdvUyumsuzlukRaporu(
    request: KasaHareketVatMismatchReportHttpRequest
  ): Observable<Blob> {
    return this.getBlobWithQuery<KasaHareketVatMismatchReportHttpRequest>(
      'kasa-islemleri/kasa-hareket-aktarimi/kdv-uyumsuzluk-raporu/excel',
      request
    );
  }

  getKasaHareketRaporu(
    request: KasaHareketReportHttpRequest
  ): Observable<KasaHareketReportRowDto[]> {
    return this.getWithQuery<KasaHareketReportRowDto[], KasaHareketReportHttpRequest>(
      'kasa-islemleri/kasa-hareket-aktarimi/rapor',
      request
    );
  }

  getKasaHareketRaporOzeti(
    request: KasaHareketReportHttpRequest
  ): Observable<KasaHareketReportSummaryDto> {
    return this.getWithQuery<KasaHareketReportSummaryDto, KasaHareketReportHttpRequest>(
      'kasa-islemleri/kasa-hareket-aktarimi/rapor/ozet',
      request
    );
  }

  getKasaHareketGunlukSatisIadeRaporu(
    request: KasaHareketGunlukSatisIadeRaporuHttpRequest
  ): Observable<KasaHareketGunlukSatisIadeRaporuRowDto[]> {
    return this.getWithQuery<
      KasaHareketGunlukSatisIadeRaporuRowDto[],
      KasaHareketGunlukSatisIadeRaporuHttpRequest
    >('kasa-islemleri/kasa-hareket-aktarimi/gunluk-satis-iade-raporu', request);
  }

  getKasaHareketSatisKarsilastirma(
    request: KasaHareketSalesComparisonHttpRequest
  ): Observable<KasaHareketSalesComparisonDto> {
    return this.getWithQuery<
      KasaHareketSalesComparisonDto,
      KasaHareketSalesComparisonHttpRequest
    >('kasa-islemleri/kasa-hareket-aktarimi/satis-karsilastirma', request);
  }

  getKasaHareketSatisMutabakatRaporu(
    request: KasaHareketSalesComparisonHttpRequest
  ): Observable<KasaHareketSatisMutabakatReportDto> {
    return this.getWithQuery<
      KasaHareketSatisMutabakatReportDto,
      KasaHareketSalesComparisonHttpRequest
    >('kasa-islemleri/kasa-hareket-aktarimi/satis-mutabakat-raporu', request);
  }

  exportKasaHareketSatisMutabakatRaporu(
    request: KasaHareketSalesComparisonHttpRequest
  ): Observable<Blob> {
    return this.getBlobWithQuery<KasaHareketSalesComparisonHttpRequest>(
      'kasa-islemleri/kasa-hareket-aktarimi/satis-mutabakat-raporu/excel',
      request
    );
  }

  getKasaHareketDosyaBilgisi(request: {
    branchNo: number;
    cashRegisterNo: number;
    date?: string;
  }): Observable<KasaHareketDosyaBilgiDto> {
    return this.getWithQuery<
      KasaHareketDosyaBilgiDto,
      { branchNo: number; cashRegisterNo: number; date?: string }
    >('kasa-islemleri/kasa-hareket-aktarimi/hareket-dosyasi/bilgi', request);
  }

  kopyalaKasaHareketDosyasi(request: {
    branchNo: number;
    cashRegisterNo: number;
    date?: string;
    overwrite?: boolean;
  }): Observable<KasaHareketDosyaKopyalaResultDto> {
    return this.post<
      KasaHareketDosyaKopyalaResultDto,
      { branchNo: number; cashRegisterNo: number; date?: string; overwrite?: boolean }
    >('kasa-islemleri/kasa-hareket-aktarimi/hareket-dosyasi/kopyala', request);
  }

  getKasaHareketDosyaIcerigi(request: {
    branchNo: number;
    cashRegisterNo: number;
    date?: string;
    targetLocation?: string;
    maxLines?: number;
  }): Observable<KasaHareketDosyaIcerikDto> {
    return this.getWithQuery<
      KasaHareketDosyaIcerikDto,
      { branchNo: number; cashRegisterNo: number; date?: string; targetLocation?: string; maxLines?: number }
    >('kasa-islemleri/kasa-hareket-aktarimi/hareket-dosyasi/icerik', request);
  }

  getKasaHareketKasaZDetay(request: {
    date: string;
    branchNo?: number;
    source?: string;
  }): Observable<KasaHareketKasaZDetayReportDto> {
    return this.getWithQuery<
      KasaHareketKasaZDetayReportDto,
      { date: string; branchNo?: number; source?: string }
    >('kasa-islemleri/kasa-hareket-aktarimi/kasa-z-detay', request);
  }

  exportKasaHareketKasaZDetay(request: {
    date: string;
    branchNo?: number;
    source?: string;
  }): Observable<Blob> {
    return this.getBlobWithQuery<{ date: string; branchNo?: number; source?: string }>(
      'kasa-islemleri/kasa-hareket-aktarimi/kasa-z-detay/excel',
      request
    );
  }

  getKasaHareketBirlikKartRaporu(request: {
    date: string;
    branchNo?: number;
    source?: string;
  }): Observable<KasaHareketBirlikKartReportDto> {
    return this.getWithQuery<
      KasaHareketBirlikKartReportDto,
      { date: string; branchNo?: number; source?: string }
    >('kasa-islemleri/kasa-hareket-aktarimi/birlik-kart-raporu', request);
  }

  exportKasaHareketBirlikKartRaporu(request: {
    date: string;
    branchNo?: number;
    source?: string;
  }): Observable<Blob> {
    return this.getBlobWithQuery<{ date: string; branchNo?: number; source?: string }>(
      'kasa-islemleri/kasa-hareket-aktarimi/birlik-kart-raporu/excel',
      request
    );
  }

  getKasaHareketFisIptalRaporu(request: {
    startDate: string;
    endDate: string;
    branchNo?: number;
    source?: string;
  }): Observable<KasaHareketFisIptalReportDto> {
    return this.getWithQuery<
      KasaHareketFisIptalReportDto,
      { startDate: string; endDate: string; branchNo?: number; source?: string }
    >('kasa-islemleri/kasa-hareket-aktarimi/belge-iptal-raporu', request);
  }

  exportKasaHareketFisIptalRaporu(request: {
    startDate: string;
    endDate: string;
    branchNo?: number;
    source?: string;
  }): Observable<Blob> {
    return this.getBlobWithQuery<{ startDate: string; endDate: string; branchNo?: number; source?: string }>(
      'kasa-islemleri/kasa-hareket-aktarimi/belge-iptal-raporu/excel',
      request
    );
  }

  getKasaHareketFisIptalDetay(
    documentId: string,
    source?: string
  ): Observable<KasaHareketFisIptalDetailDto> {
    return this.getWithQuery<KasaHareketFisIptalDetailDto, { documentId: string; source?: string }>(
      'kasa-islemleri/kasa-hareket-aktarimi/belge-iptal-raporu/detay',
      { documentId, source }
    );
  }

  getKasaHareketGiderPusulasiRaporu(request: {
    startDate: string;
    endDate: string;
    branchNo?: number;
    source?: string;
  }): Observable<KasaHareketGiderPusulasiReportDto> {
    return this.getWithQuery<
      KasaHareketGiderPusulasiReportDto,
      { startDate: string; endDate: string; branchNo?: number; source?: string }
    >('kasa-islemleri/kasa-hareket-aktarimi/gider-pusulasi-raporu', request);
  }

  exportKasaHareketGiderPusulasiRaporu(request: {
    startDate: string;
    endDate: string;
    branchNo?: number;
    source?: string;
  }): Observable<Blob> {
    return this.getBlobWithQuery<{ startDate: string; endDate: string; branchNo?: number; source?: string }>(
      'kasa-islemleri/kasa-hareket-aktarimi/gider-pusulasi-raporu/excel',
      request
    );
  }

  getKasaHareketGiderPusulasiDetay(
    documentId: string,
    source?: string
  ): Observable<KasaHareketGiderPusulasiDetailDto> {
    return this.getWithQuery<KasaHareketGiderPusulasiDetailDto, { documentId: string; source?: string }>(
      'kasa-islemleri/kasa-hareket-aktarimi/gider-pusulasi-raporu/detay',
      { documentId, source }
    );
  }

  getKasaHareketTrendyolRaporu(request: {
    date?: string;
    startDate?: string;
    endDate?: string;
    branchNo?: number;
    source?: string;
  }): Observable<KasaHareketTrendyolReportDto> {
    return this.getWithQuery<
      KasaHareketTrendyolReportDto,
      { date?: string; startDate?: string; endDate?: string; branchNo?: number; source?: string }
    >('kasa-islemleri/kasa-hareket-aktarimi/trendyol-raporu', request);
  }

  exportKasaHareketTrendyolRaporu(request: {
    date?: string;
    startDate?: string;
    endDate?: string;
    branchNo?: number;
    source?: string;
  }): Observable<Blob> {
    return this.getBlobWithQuery<{ date?: string; startDate?: string; endDate?: string; branchNo?: number; source?: string }>(
      'kasa-islemleri/kasa-hareket-aktarimi/trendyol-raporu/excel',
      request
    );
  }

  getKasaHareketNakitRaporu(request: {
    date: string;
    branchNo?: number;
    source?: string;
  }): Observable<KasaHareketNakitReportDto> {
    return this.getWithQuery<
      KasaHareketNakitReportDto,
      { date: string; branchNo?: number; source?: string }
    >('kasa-islemleri/kasa-hareket-aktarimi/nakit-raporu', request);
  }

  exportKasaHareketNakitRaporu(request: {
    date: string;
    branchNo?: number;
    source?: string;
  }): Observable<Blob> {
    return this.getBlobWithQuery<{ date: string; branchNo?: number; source?: string }>(
      'kasa-islemleri/kasa-hareket-aktarimi/nakit-raporu/excel',
      request
    );
  }

  getKasaHareketMagazaGiderleriRaporu(
    request: KasaHareketMagazaGiderleriHttpRequest
  ): Observable<KasaHareketMagazaGiderleriReportDto> {
    return this.getWithQuery<
      KasaHareketMagazaGiderleriReportDto,
      KasaHareketMagazaGiderleriHttpRequest
    >('kasa-islemleri/kasa-hareket-aktarimi/magaza-giderleri-raporu', request);
  }

  exportKasaHareketMagazaGiderleriRaporu(
    request: KasaHareketMagazaGiderleriHttpRequest
  ): Observable<Blob> {
    return this.getBlobWithQuery<KasaHareketMagazaGiderleriHttpRequest>(
      'kasa-islemleri/kasa-hareket-aktarimi/magaza-giderleri-raporu/excel',
      request
    );
  }

  exportKasaHareketRaporu(request: KasaHareketReportHttpRequest): Observable<Blob> {
    return this.getBlobWithQuery<KasaHareketReportHttpRequest>(
      'kasa-islemleri/kasa-hareket-aktarimi/rapor/excel',
      request
    );
  }

  getKasaHareketIcmalKarsilastirma(
    request: KasaHareketCashSummaryComparisonHttpRequest
  ): Observable<KasaHareketCashSummaryComparisonDto> {
    return this.getWithQuery<
      KasaHareketCashSummaryComparisonDto,
      KasaHareketCashSummaryComparisonHttpRequest
    >('kasa-islemleri/kasa-hareket-aktarimi/icmal-karsilastirma', request);
  }

  exportKasaHareketIcmalKarsilastirma(
    request: KasaHareketCashSummaryComparisonHttpRequest
  ): Observable<Blob> {
    return this.getBlobWithQuery<KasaHareketCashSummaryComparisonHttpRequest>(
      'kasa-islemleri/kasa-hareket-aktarimi/icmal-karsilastirma/excel',
      request
    );
  }

  getKasaHareketIcmalKarsilastirmaDetay(
    request: KasaHareketDetailHttpRequest
  ): Observable<KasaHareketDetailDto> {
    return this.getWithQuery<KasaHareketDetailDto, KasaHareketDetailHttpRequest>(
      'kasa-islemleri/kasa-hareket-aktarimi/icmal-karsilastirma/detay',
      request
    );
  }


  getTeraziDosyasi(): Observable<null> {
    return this.tetikle('operations/scalesfile');
  }

  getUrunDosyasi(): Observable<null> {
    return this.tetikle('operations/productbarcodeplunofile');
  }

  getKasiyerDosyasi(): Observable<null> {
    return this.tetikle('operations/cashierfile');
  }

  getPromosyonDosyasi(): Observable<null> {
    return this.tetikle('operations/promofile');
  }

  getMusteriDosyasi(): Observable<null> {
    return throwError(() => buildProblemError('Musteri dosyasi endpointi paylasilan dokumanda tanimli degil.'));
  }

  private tetikle(path: string): Observable<null> {
    return this.http
      .get(this.buildUrl(path), {
        responseType: 'text'
      })
      .pipe(map(() => null));
  }

 
  private mapSummary(item: IFurpaCashSummaryListItemApiDto): ISummariesCT {
    return {
      warehouse:
        `${toStringValue(item.warehouseName)} ${toNumberValue(item.warehouseNo)}`.trim(),
      documentSerie: toStringValue(item.documentSerie),
      documentOrderNo: toNumberValue(item.documentOrderNo),
      cashNo: toNumberValue(item.cashNo),
      zReportNo: toNumberValue(item.zReportNo),
      reportNo: item.reportNo,
      cashierNo: toNumberValue(item.cashierNo),
      managerNo: toNumberValue(item.managerNo),
      summaryDate: new Date(toStringValue(item.summaryDate)),
      total: toNumberValue(item.total)
    };
  }

  private mapSummaryDetail(item: IFurpaCashSummaryDetailItemApiDto): ISummariesDetailsCT {
    const typeName = toStringValue(item.typeName);
    const paymentName = toStringValue(item.paymentName);
    const paymentTypeNo = toNumberValue(item.paymentTypeNo, Number.NaN);

    return {
      typeName: typeName || paymentName,
      paymentName,
      paymentTypeID: toNumberValue(item.paymentTypeId, Number.isFinite(paymentTypeNo) ? paymentTypeNo : 0),
      paymentTypeNo: Number.isFinite(paymentTypeNo) ? paymentTypeNo : null,
      accountCode: toStringValue(item.accountCode),
      slipNumber: toNumberValue(item.slipNumber),
      amount: toNumberValue(item.amount),
      terminalId: toStringValue(item.terminalId),
      source: toStringValue(item.source),
      category: toStringValue(item.category),
      description: toStringValue(item.description),
      paymentTypeKey: toStringValue(item.paymentTypeKey)
    };
  }

  private mapBanknote(item: IFurpaBanknoteMovementItemApiDto): IBanknoteMovementsCT {
    return {
      value: toNumberValue(item.value),
      banknoteTypeID: toNumberValue(item.banknoteType),
      banknoteTypeName: toStringValue(item.banknoteTypeName),
      quantity: toNumberValue(item.quantity),
      total: toNumberValue(item.total)
    };
  }

  private mapGiftCheck(item: IFurpaGiftCheckMovementItemApiDto): IGiftCheckMovementsCT {
    return {
      value: toNumberValue(item.value),
      giftCheckTypeID: toNumberValue(item.giftCheckType),
      giftCheckTypeName: toStringValue(item.giftCheckTypeName),
      quantity: toNumberValue(item.quantity),
      total: toNumberValue(item.total)
    };
  }

  private mapCashier(item: IFurpaCashierLookupItemApiDto): ICashier {
    const cashierName = toStringValue(item.cashierName);
    const nameParts = cashierName.split(' ').filter(Boolean);

    return {
      kasiyerId: 0,
      olusturanKullanici: '',
      olusturmaTarihi: '',
      guncelleyenKullanici: '',
      guncellemeTarihi: '',
      kasiyerKodu: toStringValue(item.cashierCode),
      kasiyerAdi: nameParts.shift() ?? cashierName,
      kasiyerSoyadi: nameParts.join(' '),
      kasiyerSifre: toStringValue(item.cashierPassword),
      kasiyerYetki: toStringValue(item.cashierAuthorization),
      kasiyerDurumu: toBooleanValue(item.cashierState),
      adres: '',
      telefon: ''
    };
  }

  private mapCashRegister(item: IFurpaCashRegisterLookupItemApiDto | null | undefined): ICashRegisterDetails | null {
    if (!item) {
      return null;
    }

    return {
      cashRegisterNo: toStringValue(item.cashRegisterNo),
      cashFinanceNumber: toStringValue(item.cashFinanceNumber),
      bank: toStringValue(item.bank),
      terminalId: toStringValue(item.terminalId),
      merchantNo: toStringValue(item.merchantNo),
      cashNo: toNumberValue(item.cashNo),
      cashType: 0
    };
  }

  private mapNullableNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    const numericValue = toNumberValue(value, Number.NaN);
    return Number.isFinite(numericValue) ? numericValue : null;
  }

  // ========================================
  // Yeni API v1.0 metodları (FurpaMerkezApi)
  // ========================================

  /**
   * Kasa Sayımları Listele
   * @param dateToGet Sorgu tarihi (ISO 8601)
   * @param warehouseNo Depo numarası (opsiyonel)
   */
  getCashSummaries(
    dateToGet: string,
    warehouseNo?: number
  ): Observable<CashSummaryListItemDto[]> {
    const request: CashSummaryDateHttpRequest = { dateToGet };
    if (warehouseNo) {
      request.warehouseNo = warehouseNo;
    }
    return this.getWithQuery<CashSummaryListItemDto[]>(
      'kasa-islemleri/kasa-sayimlari',
      request
    );
  }

  /**
   * Kasa Sayımları Raporu
   * @param dateToGet Sorgu tarihi (ISO 8601)
   * @param warehouseNo Depo numarası (opsiyonel)
   */
  getCashSummariesReport(
    dateToGet: string,
    warehouseNo?: number
  ): Observable<CashSummaryReportItemDto[]> {
    const params: CashSummaryDateHttpRequest = { dateToGet };
    if (warehouseNo) {
      params['warehouseNo'] = warehouseNo;
    }
    return this.getWithQuery<CashSummaryReportItemDto[]>(
      'kasa-islemleri/kasa-sayimlari/rapor',
      params
    );
  }

  /**
   * Yeni Kasa Sayımı Oluştur
   * @param request Kasa sayımı oluşturma isteği
   */
  createCashSummary(
    request: CreateCashSummaryHttpRequest
  ): Observable<CreateCashSummaryResponse> {
    return this.post<CreateCashSummaryResponse, CreateCashSummaryHttpRequest>(
      'kasa-islemleri/kasa-sayimlari',
      request
    );
  }

  /**
   * Kasa Sayımı Detaylarını Güncelle
   * @param documentSerie Belge serisi (örn: "KS110")
   * @param documentOrderNo Sayım numarası
   * @param request Güncelleme isteği
   */
  sorgulaBirlikKart(
    request: BirlikKartSorgulamaRequest
  ): Observable<BirlikKartSorgulamaResponse> {
    return this.post<BirlikKartSorgulamaResponse, BirlikKartSorgulamaRequest>(
      `${BIRLIK_KART_ROOT}/sorgula`,
      request
    );
  }

  getBirlikKartDetay(
    request: BirlikKartDetayRequest
  ): Observable<BirlikKartDetayResponse> {
    return this.post<BirlikKartDetayResponse, BirlikKartDetayRequest>(
      `${BIRLIK_KART_ROOT}/detay`,
      request
    );
  }

  updateBirlikKart(
    request: BirlikKartSorgulamaGuncelleRequest
  ): Observable<BirlikKartGuncelleResponse> {
    return this.post<BirlikKartGuncelleResponse, BirlikKartSorgulamaGuncelleRequest>(
      `${BIRLIK_KART_ROOT}/guncelle`,
      request
    );
  }

  updateCashSummaryDetails(
    documentSerie: string,
    documentOrderNo: number,
    request: UpdateCashSummaryDetailsHttpRequest
  ): Observable<UpdateCashSummaryDetailsResponse> {
    return this.put<UpdateCashSummaryDetailsResponse, UpdateCashSummaryDetailsHttpRequest>(
      `kasa-islemleri/kasa-sayimlari/${encodeURIComponent(documentSerie)}/${documentOrderNo}/detaylar`,
      request
    );
  }

  updateCashSummaryHeader(
    documentSerie: string,
    documentOrderNo: number,
    request: UpdateCashSummaryHeaderHttpRequest
  ): Observable<UpdateCashSummaryHeaderResponse> {
    return this.put<UpdateCashSummaryHeaderResponse, UpdateCashSummaryHeaderHttpRequest>(
      `kasa-islemleri/kasa-sayimlari/${encodeURIComponent(documentSerie)}/${documentOrderNo}/baslik`,
      request
    );
  }

  /**
   * Kasa Sayımı Banknotlarını Güncelle
   * @param documentSerie Belge serisi
   * @param documentOrderNo Sayım numarası
   * @param request Güncelleme isteği
   */
  updateCashSummaryBanknotes(
    documentSerie: string,
    documentOrderNo: number,
    request: UpdateCashSummaryBanknotesHttpRequest
  ): Observable<UpdateCashSummaryBanknotesResponse> {
    return this.put<UpdateCashSummaryBanknotesResponse, UpdateCashSummaryBanknotesHttpRequest>(
      `kasa-islemleri/kasa-sayimlari/${encodeURIComponent(documentSerie)}/${documentOrderNo}/banknot-hareketleri`,
      request
    );
  }

  updateCashSummaryGiftChecks(
    documentSerie: string,
    documentOrderNo: number,
    request: UpdateCashSummaryGiftChecksHttpRequest
  ): Observable<UpdateCashSummaryGiftChecksResponse> {
    return this.put<UpdateCashSummaryGiftChecksResponse, UpdateCashSummaryGiftChecksHttpRequest>(
      `kasa-islemleri/kasa-sayimlari/${encodeURIComponent(documentSerie)}/${documentOrderNo}/hediye-ceki-hareketleri`,
      request
    );
  }

  /**
   * Kasa Sayımını Sil
   * @param documentSerie Belge serisi
   * @param documentOrderNo Sayım numarası
   * @param warehouseNo Depo numarası (opsiyonel)
   */
  deleteCashSummary(
    documentSerie: string,
    documentOrderNo: number,
    warehouseNo?: number
  ): Observable<DeleteCashSummaryResponse> {
    const params = warehouseNo ? `?warehouseNo=${warehouseNo}` : '';
    return this.delete<DeleteCashSummaryResponse>(
      `kasa-islemleri/kasa-sayimlari/${encodeURIComponent(documentSerie)}/${documentOrderNo}${params}`
    );
  }

  /**
   * Kasa cirolarini tarih araliginda vardiya ve kasiyer bazli listeler.
   */
  getCashTurnovers(
    request: WarehouseOrderDateRangeHttpRequest,
    source: CashTurnoverRouteSource = 'new'
  ): Observable<CashTurnoverListItemDto[]> {
    return this.getWithQuery<IFurpaCashTurnoverListItemApiDto[]>(
      this.getCashTurnoverListPath(source),
      {
        startDate: request.startDate,
        endDate: request.endDate,
        warehouseNo: request.warehouseNo
      }
    );
  }

  /**
   * Tarih araligindaki kasa cirolarini sube bazli ozetler.
   */
  getCashTurnoverOverview(
    request: WarehouseOrderDateRangeHttpRequest,
    source: CashTurnoverRouteSource = 'new'
  ): Observable<CashTurnoverOverviewDto> {
    return this.getWithQuery<IFurpaCashTurnoverOverviewApiDto>(
      this.getCashTurnoverOverviewPath(source),
      {
        startDate: request.startDate,
        endDate: request.endDate,
        warehouseNo: request.warehouseNo
      }
    );
  }

  /**
   * Secili tarih, vardiya ve kasiyer icin ciro detay kirilimini getirir.
   */
  getCashTurnoverDetail(
    request: CashTurnoverDetailHttpRequest,
    source: CashTurnoverRouteSource = 'new'
  ): Observable<CashTurnoverDetailDto> {
    return this.getWithQuery<IFurpaCashTurnoverDetailApiDto>(
      this.getCashTurnoverDetailPath(source),
      {
        businessDate: request.businessDate,
        shiftNo: request.shiftNo,
        cashierCode: request.cashierCode,
        warehouseNo: request.warehouseNo
      }
    );
  }

  getKasaCirolari(
    request: WarehouseOrderDateRangeHttpRequest,
    source: CashTurnoverRouteSource = 'new'
  ): Observable<CashTurnoverListItemDto[]> {
    return this.getCashTurnovers(request, source);
  }

  getKasaCiroOzeti(
    request: WarehouseOrderDateRangeHttpRequest,
    source: CashTurnoverRouteSource = 'new'
  ): Observable<CashTurnoverOverviewDto> {
    return this.getCashTurnoverOverview(request, source);
  }

  getKasaCiroDetay(
    businessDate: string,
    shiftNo: number,
    cashierCode: string,
    warehouseNo?: number,
    source: CashTurnoverRouteSource = 'new'
  ): Observable<CashTurnoverDetailDto> {
    return this.getCashTurnoverDetail({
      businessDate,
      shiftNo,
      cashierCode,
      warehouseNo
    }, source);
  }

  getYeniKasaCiroOzeti(
    request: YeniKasaAnalizHttpRequest
  ): Observable<YeniKasaCiroOzetItemDto[]> {
    return this.getWithQuery<YeniKasaCiroOzetItemDto[], YeniKasaAnalizHttpRequest>(
      'kasa-islemleri/yeni-kasa-analizleri/ciro-ozeti',
      request
    );
  }

  getYeniKasaKasaOzeti(
    request: YeniKasaAnalizHttpRequest
  ): Observable<YeniKasaKasaOzetItemDto[]> {
    return this.getWithQuery<YeniKasaKasaOzetItemDto[], YeniKasaAnalizHttpRequest>(
      'kasa-islemleri/yeni-kasa-analizleri/kasa-ozeti',
      request
    );
  }

  getYeniKasaFisMutabakat(
    request: YeniKasaAnalizHttpRequest
  ): Observable<YeniKasaFisMutabakatItemDto[]> {
    return this.getWithQuery<YeniKasaFisMutabakatItemDto[], YeniKasaAnalizHttpRequest>(
      'kasa-islemleri/yeni-kasa-analizleri/fis-mutabakat',
      request
    );
  }

  getYeniKasaAnomaliler(
    request: YeniKasaAnalizHttpRequest
  ): Observable<YeniKasaAnomalyItemDto[]> {
    return this.getWithQuery<YeniKasaAnomalyItemDto[], YeniKasaAnalizHttpRequest>(
      'kasa-islemleri/yeni-kasa-analizleri/anomaliler',
      request
    );
  }

  getYeniKasaOdemeTipleri(
    request: YeniKasaAnalizHttpRequest
  ): Observable<YeniKasaPaymentMethodItemDto[]> {
    return this.getWithQuery<YeniKasaPaymentMethodItemDto[], YeniKasaAnalizHttpRequest>(
      'kasa-islemleri/yeni-kasa-analizleri/odeme-tipleri',
      request
    );
  }

  getYeniKasaDashboardOzeti(request: YeniKasaAnalizHttpRequest): Observable<YeniKasaDashboardOzetDto> {
    const { take, onlyProblematic, ...filters } = request;
    return this.getWithQuery<YeniKasaDashboardOzetDto, YeniKasaAnalizHttpRequest>(
      'kasa-islemleri/yeni-kasa-analizleri/dashboard-ozet',
      filters
    );
  }

  getYeniKasaSaglikOzeti(
    request: YeniKasaAnalizHttpRequest
  ): Observable<YeniKasaSaglikOzetItemDto[]> {
    return this.getWithQuery<YeniKasaSaglikOzetItemDto[], YeniKasaAnalizHttpRequest>(
      'kasa-islemleri/yeni-kasa-analizleri/saglik-ozeti',
      request
    );
  }

  getYeniKasaFisDetay(
    request: YeniKasaFisDetayHttpRequest
  ): Observable<YeniKasaFisDetayDto> {
    return this.getWithQuery<YeniKasaFisDetayDto, YeniKasaFisDetayHttpRequest>(
      'kasa-islemleri/yeni-kasa-analizleri/fis-detay',
      request
    );
  }

  private getCashTurnoverListPath(source: CashTurnoverRouteSource): string {
    switch (source) {
      case 'old':
        return 'kasa-islemleri/kasa-cirolari/eski';
      case 'total':
        return 'kasa-islemleri/kasa-cirolari/toplam';
      case 'new':
      default:
        return 'kasa-islemleri/kasa-cirolari';
    }
  }

  private getCashTurnoverOverviewPath(source: CashTurnoverRouteSource): string {
    switch (source) {
      case 'old':
        return 'kasa-islemleri/kasa-cirolari/eski/ozet';
      case 'total':
        return 'kasa-islemleri/kasa-cirolari/toplam/ozet';
      case 'new':
      default:
        return 'kasa-islemleri/kasa-cirolari/ozet';
    }
  }

  private getCashTurnoverDetailPath(source: CashTurnoverRouteSource): string {
    switch (source) {
      case 'old':
        return 'kasa-islemleri/kasa-cirolari/eski/detay';
      case 'total':
        return 'kasa-islemleri/kasa-cirolari/toplam/detay';
      case 'new':
      default:
        return 'kasa-islemleri/kasa-cirolari/detay';
    }
  }
}
