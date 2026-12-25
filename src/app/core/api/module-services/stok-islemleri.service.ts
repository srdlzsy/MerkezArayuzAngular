import { Injectable } from '@angular/core';
import { Observable, map, throwError } from 'rxjs';

import {
  IFurpaCreateStockReceiptRequestApiDto,
  IFurpaCreateStockReceiptResponseApiDto,
  IFurpaCreateInventoryCountRequestApiDto,
  IFurpaCreateInventoryCountResponseApiDto,
  IFurpaCreateVirmanRequestApiDto,
  IFurpaCreateVirmanResponseApiDto,
  IFurpaInventoryCountDetailApiDto,
  IFurpaInventoryCountListItemApiDto,
  IOfflineOperationResponseApiDto,
  IFurpaStockReceiptDetailApiDto,
  IFurpaStockReceiptListItemApiDto,
  IFurpaVirmanDetailApiDto,
  IFurpaVirmanListItemApiDto,
  // Detail/line aliases
  IFurpaStockReceiptItemApiDto,
  IFurpaVirmanItemApiDto,
  // Yeni DTOs
  StockReceiptListItemDto,
  InventoryCountListItemDto,
  LabelDocumentListItemDto,
  VirmanListItemDto,
  VirmanConversionSuggestionDto,
  CreateInventoryCountHttpRequest,
  CreateVirmanHttpRequest,
  StockAnomalyDetailDto,
  StockAnomalyListHttpRequest,
  StockAnomalyListResponse,
  StockAnomalyProductManagerLookupDto,
  StockAnomalyProductManagerLookupHttpRequest,
  StockAnomalyScanHttpRequest,
  StockAnomalyScanResponse,
  StockAnomalyStatusUpdateHttpRequest,
  ExpiryShelfListHttpRequest,
  ExpiryShelfListResponse,
  ExpiryShelfSuggestionDto,
  ExpiryShelfCreateHttpRequest,
  ExpiryShelfActionHttpRequest,
  ExpiryShelfCheckDto,
} from '@interfaces';

import {
  buildProblemError,
  getDefaultDateRange,
  parseDateRangeToken,
} from '../furpa-merkez-api.utils';
import { BaseApiService } from '../base-api.service';
import type {
  CreateMeatBreakdownRequest,
  MeatBreakdownDocumentDetailDto,
  MeatBreakdownPreviewDto,
  MeatBreakdownPreviewRequest,
  MeatBreakdownReportDto,
  MeatBreakdownSourceSummaryDto,
  MeatBreakdownTemplateDto,
  SaveMeatBreakdownTemplateRequest,
} from '../../../docs/tasks/inventory/et-parcalama/et-parcalama.models';

@Injectable({
  providedIn: 'root',
})
export class StokIslemleriService extends BaseApiService {
  getSubeIciListe(
    controllerName: string,
    zamanlama: string,
    warehouseNo?: number,
  ): Observable<IFurpaStockReceiptListItemApiDto[]> {
    const endpoint = this.resolveSubeIciEndpoint(controllerName);

    if (!endpoint) {
      return throwError(() =>
        buildProblemError(
          `${controllerName} icin dokumanda desteklenen stok endpointi bulunamadi.`,
        ),
      );
    }

    const range = parseDateRangeToken(zamanlama) ?? getDefaultDateRange();

    return this.getWithQuery<IFurpaStockReceiptListItemApiDto[]>(endpoint, {
      WarehouseNo: warehouseNo,
      StartDate: range.startDate,
      EndDate: range.endDate,
    });
  }

  getSubeIciDetay(
    controllerName: string,
    seri: string,
    sira: number,
    warehouseNo?: number,
  ): Observable<IFurpaStockReceiptDetailApiDto> {
    const endpoint = this.resolveSubeIciEndpoint(controllerName);

    if (!endpoint) {
      return throwError(() =>
        buildProblemError(
          `${controllerName} icin dokumanda desteklenen stok detay endpointi bulunamadi.`,
        ),
      );
    }

    return this.getWithQuery<IFurpaStockReceiptDetailApiDto>(
      `${endpoint}/${encodeURIComponent(seri)}/${sira}`,
      { warehouseNo },
    );
  }

  createSubeIci(
    controllerName: string,
    request: IFurpaCreateStockReceiptRequestApiDto,
  ): Observable<IFurpaCreateStockReceiptResponseApiDto> {
    const endpoint = this.resolveSubeIciEndpoint(controllerName);

    if (!endpoint) {
      return throwError(() =>
        buildProblemError(`${controllerName} icin create endpointi dokumanda desteklenmiyor.`),
      );
    }

    return this.post<IFurpaCreateStockReceiptResponseApiDto, IFurpaCreateStockReceiptRequestApiDto>(
      endpoint,
      request,
    );
  }

  getVirmanListe(
    _controllerName: string,
    zamanlama: string,
    warehouseNo?: number,
  ): Observable<IFurpaVirmanListItemApiDto[]> {
    const range = parseDateRangeToken(zamanlama) ?? getDefaultDateRange();

    return this.getWithQuery<IFurpaVirmanListItemApiDto[]>('stok-islemleri/virmanlar', {
      WarehouseNo: warehouseNo,
      StartDate: range.startDate,
      EndDate: range.endDate,
    });
  }

  getVirmanDetay(
    _controllerName: string,
    seri: string,
    sira: number,
    warehouseNo?: number,
  ): Observable<IFurpaVirmanDetailApiDto> {
    return this.getWithQuery<IFurpaVirmanDetailApiDto>(
      `stok-islemleri/virmanlar/${encodeURIComponent(seri)}/${sira}`,
      { warehouseNo },
    );
  }

  getVirmanConversionSuggestion(
    sourceStockCode: string,
    sourceQuantity: number,
  ): Observable<VirmanConversionSuggestionDto> {
    return this.getWithQuery<VirmanConversionSuggestionDto>(
      'stok-islemleri/virmanlar/donusum-onerisi',
      {
        SourceStockCode: sourceStockCode,
        SourceQuantity: sourceQuantity,
      },
    );
  }

  createVirman(
    _controllerName: string,
    request: IFurpaCreateVirmanRequestApiDto,
  ): Observable<IFurpaCreateVirmanResponseApiDto> {
    return this.post<IFurpaCreateVirmanResponseApiDto, IFurpaCreateVirmanRequestApiDto>(
      'stok-islemleri/virmanlar',
      request,
    );
  }

  getSayimSonuclari(
    zamanlama: string,
    warehouseNo?: number,
  ): Observable<IFurpaInventoryCountListItemApiDto[]> {
    const range = parseDateRangeToken(zamanlama) ?? getDefaultDateRange();

    return this.getWithQuery<IFurpaInventoryCountListItemApiDto[]>(
      'stok-islemleri/sayim-sonuclari',
      {
        WarehouseNo: warehouseNo,
        StartDate: range.startDate,
        EndDate: range.endDate,
      },
    );
  }

  getSayimSonucuDetay(
    evrakNo: number,
    tarih: string,
    warehouseNo?: number,
  ): Observable<IFurpaInventoryCountDetailApiDto> {
    return this.getWithQuery<IFurpaInventoryCountDetailApiDto>(
      'stok-islemleri/sayim-sonuclari/' + evrakNo,
      {
        documentDate: tarih,
        warehouseNo,
      },
    );
  }

  createSayimSonucu(
    request: IFurpaCreateInventoryCountRequestApiDto,
  ): Observable<IFurpaCreateInventoryCountResponseApiDto> {
    return this.post<
      IFurpaCreateInventoryCountResponseApiDto,
      IFurpaCreateInventoryCountRequestApiDto
    >('stok-islemleri/sayim-sonuclari', request);
  }

  getSayimSonucuOfflineStatus(
    clientRequestId: string,
  ): Observable<IOfflineOperationResponseApiDto<IFurpaCreateInventoryCountResponseApiDto>> {
    return this.get<IOfflineOperationResponseApiDto<IFurpaCreateInventoryCountResponseApiDto>>(
      `stok-islemleri/sayim-sonuclari/offline-sync/${encodeURIComponent(clientRequestId)}`,
    );
  }

  getZayiatFisiOfflineStatus(
    clientRequestId: string,
  ): Observable<IOfflineOperationResponseApiDto<IFurpaCreateStockReceiptResponseApiDto>> {
    return this.get<IOfflineOperationResponseApiDto<IFurpaCreateStockReceiptResponseApiDto>>(
      `stok-islemleri/zayiat-fisleri/offline-sync/${encodeURIComponent(clientRequestId)}`,
    );
  }

  getMasrafFisiOfflineStatus(
    clientRequestId: string,
  ): Observable<IOfflineOperationResponseApiDto<IFurpaCreateStockReceiptResponseApiDto>> {
    return this.get<IOfflineOperationResponseApiDto<IFurpaCreateStockReceiptResponseApiDto>>(
      `stok-islemleri/masraf-fisleri/offline-sync/${encodeURIComponent(clientRequestId)}`,
    );
  }

  getVirmanOfflineStatus(
    clientRequestId: string,
  ): Observable<IOfflineOperationResponseApiDto<IFurpaCreateVirmanResponseApiDto>> {
    return this.get<IOfflineOperationResponseApiDto<IFurpaCreateVirmanResponseApiDto>>(
      `stok-islemleri/virmanlar/offline-sync/${encodeURIComponent(clientRequestId)}`,
    );
  }

  getStokRaporlari<TResponse = unknown>(_queryPath = ''): Observable<TResponse> {
    return throwError(() =>
      buildProblemError('Stok raporlari endpointi bu dokumanda tanimli degil.'),
    );
  }

  private resolveSubeIciEndpoint(controllerName: string): string | null {
    switch (controllerName) {
      case 'FireDepoCikisFisleri':
        return 'stok-islemleri/zayiat-fisleri';
      case 'SarfDepoCikisFisleri':
        return 'stok-islemleri/masraf-fisleri';
      default:
        return null;
    }
  }

  // ========================================
  // Yeni API v1.0 metodları (FurpaMerkezApi)
  // ========================================

  /**
   * Zayiat Fişleri Listele
   * @param warehouseNo Depo numarası
   * @param startDate Başlangıç tarihi (ISO 8601)
   * @param endDate Bitiş tarihi (ISO 8601)
   */
  getZayiatFisleri(
    warehouseNo: number,
    startDate: string,
    endDate: string,
  ): Observable<StockReceiptListItemDto[]> {
    return this.getWithQuery<StockReceiptListItemDto[]>('stok-islemleri/zayiat-fisleri', {
      WarehouseNo: warehouseNo,
      StartDate: startDate,
      EndDate: endDate,
    });
  }

  /**
   * Yeni Zayiat Fişi Oluştur
   * @param request Zayiat fişi oluşturma isteği
   */
  createZayiatFisi(
    request: IFurpaCreateStockReceiptRequestApiDto,
  ): Observable<IFurpaCreateStockReceiptResponseApiDto> {
    return this.post<IFurpaCreateStockReceiptResponseApiDto, IFurpaCreateStockReceiptRequestApiDto>(
      'stok-islemleri/zayiat-fisleri',
      request,
    );
  }

  /**
   * Sayım Sonuçları Listele
   * @param warehouseNo Depo numarası
   * @param startDate Başlangıç tarihi (ISO 8601)
   * @param endDate Bitiş tarihi (ISO 8601)
   */
  getSayimSonucları(
    warehouseNo: number,
    startDate: string,
    endDate: string,
  ): Observable<InventoryCountListItemDto[]> {
    return this.getWithQuery<InventoryCountListItemDto[]>('stok-islemleri/sayim-sonuclari', {
      WarehouseNo: warehouseNo,
      StartDate: startDate,
      EndDate: endDate,
    });
  }

  /**
   * Yeni Sayım Sonucu Oluştur
   * @param request Sayım sonucu oluşturma isteği
   */
  createSayimSonucuV2(
    request: CreateInventoryCountHttpRequest,
  ): Observable<IFurpaCreateInventoryCountResponseApiDto> {
    return this.post<IFurpaCreateInventoryCountResponseApiDto, CreateInventoryCountHttpRequest>(
      'stok-islemleri/sayim-sonuclari',
      request,
    );
  }

  /**
   * Etiket Belgeleri Listele
   * @param warehouseNo Depo numarası
   * @param take Gösterilecek sayı
   */
  getEtiketBelgeleri(
    warehouseNo: number,
    take: number = 10,
  ): Observable<LabelDocumentListItemDto[]> {
    return this.getWithQuery<LabelDocumentListItemDto[]>('kasa-islemleri/etiket-belgeleri', {
      warehouseNo,
      take: Math.min(take, 100),
    });
  }

  /**
   * Virman Fişleri Listele
   * @param warehouseNo Depo numarası
   * @param startDate Başlangıç tarihi (ISO 8601)
   * @param endDate Bitiş tarihi (ISO 8601)
   */
  getVirmanFisleri(
    warehouseNo: number,
    startDate: string,
    endDate: string,
  ): Observable<VirmanListItemDto[]> {
    return this.getWithQuery<VirmanListItemDto[]>('stok-islemleri/virmanlar', {
      WarehouseNo: warehouseNo,
      StartDate: startDate,
      EndDate: endDate,
    });
  }

  /**
   * Yeni Virman Fişi Oluştur
   * @param request Virman fişi oluşturma isteği
   */
  createVirmanFisi(request: CreateVirmanHttpRequest): Observable<IFurpaCreateVirmanResponseApiDto> {
    return this.post<IFurpaCreateVirmanResponseApiDto, CreateVirmanHttpRequest>(
      'stok-islemleri/virmanlar',
      request,
    );
  }

  getStockAnomalies(request: StockAnomalyListHttpRequest): Observable<StockAnomalyListResponse> {
    return this.getWithQuery<StockAnomalyListResponse, StockAnomalyListHttpRequest>(
      'stok-islemleri/stok-anomali-merkezi',
      request,
    );
  }

  getStockAnomalyProductManagers(
    request: StockAnomalyProductManagerLookupHttpRequest,
  ): Observable<StockAnomalyProductManagerLookupDto[]> {
    return this.getWithQuery<
      StockAnomalyProductManagerLookupDto[],
      StockAnomalyProductManagerLookupHttpRequest
    >('stok-islemleri/stok-anomali-merkezi/satin-almacilar', request);
  }

  getStockAnomalyDetail(id: string): Observable<StockAnomalyDetailDto> {
    return this.get<StockAnomalyDetailDto>(
      `stok-islemleri/stok-anomali-merkezi/${encodeURIComponent(id)}`,
    );
  }

  scanStockAnomalies(request: StockAnomalyScanHttpRequest): Observable<StockAnomalyScanResponse> {
    return this.post<StockAnomalyScanResponse, StockAnomalyScanHttpRequest>(
      'stok-islemleri/stok-anomali-merkezi/tara',
      request,
    );
  }

  updateStockAnomalyStatus(
    id: string,
    request: StockAnomalyStatusUpdateHttpRequest,
  ): Observable<StockAnomalyDetailDto> {
    return this.post<StockAnomalyDetailDto, StockAnomalyStatusUpdateHttpRequest>(
      `stok-islemleri/stok-anomali-merkezi/${encodeURIComponent(id)}/durum`,
      request,
    );
  }

  getExpiryShelfChecks(request: ExpiryShelfListHttpRequest): Observable<ExpiryShelfListResponse> {
    return this.getWithQuery<ExpiryShelfListResponse, ExpiryShelfListHttpRequest>(
      'stok-islemleri/skt-raf-kontrolu',
      request,
    );
  }

  searchExpiryShelfSuggestions(request: {
    warehouseNo?: number | null;
    search?: string | null;
    onlyExpiryFlagged?: boolean;
    take?: number;
  }): Observable<ExpiryShelfSuggestionDto[]> {
    return this.getWithQuery<ExpiryShelfSuggestionDto[], typeof request>(
      'stok-islemleri/skt-raf-kontrolu/oneriler',
      request,
    );
  }

  createExpiryShelfCheck(request: ExpiryShelfCreateHttpRequest): Observable<ExpiryShelfCheckDto> {
    return this.post<ExpiryShelfCheckDto, ExpiryShelfCreateHttpRequest>(
      'stok-islemleri/skt-raf-kontrolu',
      request,
    );
  }

  getExpiryShelfHistory(request: {
    warehouseNo?: number | null;
    stockCode: string;
    take?: number;
  }): Observable<ExpiryShelfCheckDto[]> {
    return this.getWithQuery<ExpiryShelfCheckDto[], typeof request>(
      'stok-islemleri/skt-raf-kontrolu/gecmis', request,
    );
  }

  addExpiryShelfAction(
    checkId: string,
    request: ExpiryShelfActionHttpRequest,
  ): Observable<ExpiryShelfCheckDto> {
    return this.post<ExpiryShelfCheckDto, ExpiryShelfActionHttpRequest>(
      `stok-islemleri/skt-raf-kontrolu/${encodeURIComponent(checkId)}/aksiyonlar`,
      request,
    );
  }

  getMeatBreakdownTemplates(request?: {
    warehouseNo?: number | null;
    includeInactive?: boolean;
  }): Observable<MeatBreakdownTemplateDto[]> {
    return this.getWithQuery<MeatBreakdownTemplateDto[]>(
      'stok-islemleri/et-parcalama/sablonlar',
      {
        warehouseNo: request?.warehouseNo ?? undefined,
        includeInactive: request?.includeInactive ?? false,
      },
    );
  }

  saveMeatBreakdownTemplate(
    request: SaveMeatBreakdownTemplateRequest,
  ): Observable<MeatBreakdownTemplateDto> {
    return this.post<MeatBreakdownTemplateDto, SaveMeatBreakdownTemplateRequest>(
      'stok-islemleri/et-parcalama/sablonlar',
      request,
    );
  }

  getMeatBreakdownSourceSummary(request: {
    sourceStockCode: string;
    warehouseNo?: number | null;
  }): Observable<MeatBreakdownSourceSummaryDto> {
    return this.getWithQuery<MeatBreakdownSourceSummaryDto>(
      'stok-islemleri/et-parcalama/kaynak-ozet',
      {
        sourceStockCode: request.sourceStockCode,
        warehouseNo: request.warehouseNo ?? undefined,
      },
    );
  }

  previewMeatBreakdown(
    request: MeatBreakdownPreviewRequest,
  ): Observable<MeatBreakdownPreviewDto> {
    return this.post<MeatBreakdownPreviewDto, MeatBreakdownPreviewRequest>(
      'stok-islemleri/et-parcalama/onizleme',
      request,
    );
  }

  createMeatBreakdown(
    request: CreateMeatBreakdownRequest,
  ): Observable<MeatBreakdownDocumentDetailDto> {
    return this.post<MeatBreakdownDocumentDetailDto, CreateMeatBreakdownRequest>(
      'stok-islemleri/et-parcalama',
      request,
    );
  }

  getMeatBreakdownReport(request: {
    warehouseNo?: number | null;
    startDate?: string | null;
    endDate?: string | null;
    sourceStockCode?: string | null;
  }): Observable<MeatBreakdownReportDto> {
    return this.getWithQuery<MeatBreakdownReportDto>('stok-islemleri/et-parcalama', {
      warehouseNo: request.warehouseNo ?? undefined,
      startDate: request.startDate ?? undefined,
      endDate: request.endDate ?? undefined,
      sourceStockCode: request.sourceStockCode?.trim() || undefined,
    });
  }

  getMeatBreakdownDetail(
    documentSerie: string,
    documentOrderNo: number,
    warehouseNo?: number | null,
  ): Observable<MeatBreakdownDocumentDetailDto> {
    return this.getWithQuery<MeatBreakdownDocumentDetailDto>(
      `stok-islemleri/et-parcalama/${encodeURIComponent(documentSerie)}/${documentOrderNo}`,
      {
        warehouseNo: warehouseNo ?? undefined,
      },
    );
  }
}
