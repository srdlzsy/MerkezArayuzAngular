import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import type {
  CompanyReceivingEDespatchPreviewDto,
  IFurpaAcceptWarehouseReceivingRequestApiDto,
  IFurpaAcceptWarehouseReceivingResponseApiDto,
  IFurpaCompanyMovementDetailApiDto,
  IFurpaCompanyMovementListItemApiDto,
  IFurpaCreateCompanyReceiptRequestApiDto,
  IFurpaCreateCompanyReceiptResponseApiDto,
  IFurpaGoodsAcceptanceDifferenceApiDto,
  IFurpaGoodsAcceptanceDifferenceListQueryApiDto,
  IFurpaGoodsAcceptanceDifferenceScopeApiDto,
  IOfflineOperationResponseApiDto,
  SafeWriteReviewResultDto,
  IFurpaWarehouseReceiptListItemApiDto,
  IFurpaWarehouseReceiptDetailApiDto,
  WarehouseReceivingEDespatchPreviewDto,
  WarehouseOrderDateRangeHttpRequest
} from '@interfaces';

import {
  getDefaultDateRange,
  parseDateRangeToken
} from '../furpa-merkez-api.utils';
import { BaseApiService } from '../base-api.service';
import type { DocumentHtmlResponse } from '../document-html-response';

@Injectable({
  providedIn: 'root'
})
export class MalKabulIslemleriService extends BaseApiService {
  listCompanyReceipts(
    request: WarehouseOrderDateRangeHttpRequest
  ): Observable<IFurpaCompanyMovementListItemApiDto[]> {
    return this.getWithQuery<IFurpaCompanyMovementListItemApiDto[]>(
      'mal-kabul-islemleri/firma-mal-kabulleri',
      {
        WarehouseNo: request.warehouseNo,
        StartDate: request.startDate,
        EndDate: request.endDate
      }
    );
  }

  getCompanyReceiptDetail(
    documentSerie: string,
    documentOrderNo: number,
    warehouseNo?: number
  ): Observable<IFurpaCompanyMovementDetailApiDto> {
    return this.getWithQuery<IFurpaCompanyMovementDetailApiDto>(
      `mal-kabul-islemleri/firma-mal-kabulleri/${encodeURIComponent(documentSerie)}/${documentOrderNo}`,
      { warehouseNo }
    );
  }

  createCompanyReceipt(
    request: IFurpaCreateCompanyReceiptRequestApiDto
  ): Observable<IFurpaCreateCompanyReceiptResponseApiDto> {
    return this.post<IFurpaCreateCompanyReceiptResponseApiDto, IFurpaCreateCompanyReceiptRequestApiDto>(
      'mal-kabul-islemleri/firma-mal-kabulleri',
      request
    );
  }

  getCompanyReceiptByEttn(
    ettn: string,
    warehouseNo?: number,
    documentKind: 'auto' | 'e-despatch' | 'e-invoice' = 'auto'
  ): Observable<CompanyReceivingEDespatchPreviewDto> {
    return this.getWithQuery<CompanyReceivingEDespatchPreviewDto>(
      `mal-kabul-islemleri/firma-mal-kabulleri/resmi-belge/ettn/${encodeURIComponent(ettn)}`,
      {
        warehouseNo,
        documentKind
      }
    );
  }

  getCompanyReceiptOfflineStatus(
    clientRequestId: string
  ): Observable<IOfflineOperationResponseApiDto<IFurpaCreateCompanyReceiptResponseApiDto>> {
    return this.get<
      IOfflineOperationResponseApiDto<IFurpaCreateCompanyReceiptResponseApiDto>
    >(
      `mal-kabul-islemleri/firma-mal-kabulleri/offline-sync/${encodeURIComponent(clientRequestId)}`
    );
  }

  recheckCompanyReceiptSafeWrite(
    clientRequestId: string
  ): Observable<SafeWriteReviewResultDto<IFurpaCreateCompanyReceiptResponseApiDto>> {
    return this.post<SafeWriteReviewResultDto<IFurpaCreateCompanyReceiptResponseApiDto>, undefined>(
      `mal-kabul-islemleri/firma-mal-kabulleri/offline-sync/${encodeURIComponent(clientRequestId)}/yeniden-dogrula`,
      undefined
    );
  }

  listWarehouseReceipts(
    request: WarehouseOrderDateRangeHttpRequest
  ): Observable<IFurpaWarehouseReceiptListItemApiDto[]> {
    return this.getWithQuery<IFurpaWarehouseReceiptListItemApiDto[]>(
      'mal-kabul-islemleri/depo-mal-kabulleri',
      {
        WarehouseNo: request.warehouseNo,
        StartDate: request.startDate,
        EndDate: request.endDate
      }
    );
  }

  getWarehouseReceiptDetail(
    documentSerie: string,
    documentOrderNo: number,
    warehouseNo?: number
  ): Observable<IFurpaWarehouseReceiptDetailApiDto> {
    return this.getWithQuery<IFurpaWarehouseReceiptDetailApiDto>(
      `mal-kabul-islemleri/depo-mal-kabulleri/${encodeURIComponent(documentSerie)}/${documentOrderNo}`,
      { warehouseNo }
    );
  }

  getWarehouseReceiptByEttn(
    ettn: string,
    warehouseNo?: number
  ): Observable<WarehouseReceivingEDespatchPreviewDto> {
    return this.getWithQuery<WarehouseReceivingEDespatchPreviewDto>(
      `mal-kabul-islemleri/depo-mal-kabulleri/e-irsaliye/ettn/${encodeURIComponent(ettn)}`,
      {
        warehouseNo
      }
    );
  }

  getWarehouseReceiptEDespatchPdf(
    documentSerie: string,
    documentOrderNo: number,
    warehouseNo?: number
  ): Observable<Blob> {
    return this.getBlobWithQuery(
      `mal-kabul-islemleri/depo-mal-kabulleri/${encodeURIComponent(documentSerie)}/${documentOrderNo}/e-irsaliye/pdf`,
      { warehouseNo }
    );
  }

  getWarehouseReceiptEDespatchHtml(
    documentSerie: string,
    documentOrderNo: number,
    warehouseNo?: number
  ): Observable<DocumentHtmlResponse> {
    return this.getWithQuery<DocumentHtmlResponse>(
      `mal-kabul-islemleri/depo-mal-kabulleri/${encodeURIComponent(documentSerie)}/${documentOrderNo}/e-irsaliye/html`,
      { warehouseNo }
    );
  }

  acceptWarehouseReceipt(
    documentSerie: string,
    documentOrderNo: number,
    request: IFurpaAcceptWarehouseReceivingRequestApiDto
  ): Observable<IFurpaAcceptWarehouseReceivingResponseApiDto> {
    return this.post<IFurpaAcceptWarehouseReceivingResponseApiDto, IFurpaAcceptWarehouseReceivingRequestApiDto>(
      `mal-kabul-islemleri/depo-mal-kabulleri/${encodeURIComponent(documentSerie)}/${documentOrderNo}/kabul`,
      request
    );
  }

  retryWarehouseReceivingDifferenceReturn(
    documentSerie: string,
    documentOrderNo: number,
    warehouseNo: number
  ): Observable<IFurpaAcceptWarehouseReceivingResponseApiDto> {
    return this.postWithQuery<IFurpaAcceptWarehouseReceivingResponseApiDto>(
      `mal-kabul-islemleri/depo-mal-kabulleri/${encodeURIComponent(documentSerie)}/${documentOrderNo}/fark-iadesi/yeniden-dene`,
      { warehouseNo }
    );
  }

  listGoodsAcceptanceDifferences(
    request: IFurpaGoodsAcceptanceDifferenceListQueryApiDto
  ): Observable<IFurpaGoodsAcceptanceDifferenceApiDto[]> {
    return this.getWithQuery<IFurpaGoodsAcceptanceDifferenceApiDto[]>(
      'mal-kabul-islemleri/mal-kabul-farklari',
      {
        WarehouseNo: request.warehouseNo,
        StartDate: request.startDate,
        EndDate: request.endDate,
        scope: request.scope
      }
    );
  }

  getToptanGirisIrsaliyeleri(
    zamanlama: string,
    warehouseNo?: number
  ): Observable<IFurpaCompanyMovementListItemApiDto[]> {
    const range = parseDateRangeToken(zamanlama) ?? getDefaultDateRange();
    return this.listCompanyReceipts({ warehouseNo, startDate: range.startDate, endDate: range.endDate });
  }

  getToptanGirisFaturalari(
    zamanlama: string,
    warehouseNo?: number
  ): Observable<IFurpaCompanyMovementListItemApiDto[]> {
    return this.getToptanGirisIrsaliyeleri(zamanlama, warehouseNo);
  }

  getPerakendeGirisFaturalari(
    zamanlama: string,
    warehouseNo?: number
  ): Observable<IFurpaCompanyMovementListItemApiDto[]> {
    return this.getToptanGirisIrsaliyeleri(zamanlama, warehouseNo);
  }

  getDepoDagitimMalKabulFisleri(
    zamanlama: string,
    warehouseNo?: number
  ): Observable<IFurpaWarehouseReceiptListItemApiDto[]> {
    return this.getDepolarArasiNakliyeMalKabulFisleri(zamanlama, warehouseNo);
  }

  getDepolarArasiNakliyeMalKabulFisleri(
    zamanlama: string,
    warehouseNo?: number
  ): Observable<IFurpaWarehouseReceiptListItemApiDto[]> {
    const range = parseDateRangeToken(zamanlama) ?? getDefaultDateRange();
    return this.listWarehouseReceipts({ warehouseNo, startDate: range.startDate, endDate: range.endDate });
  }

  getMalKabulFarklari(
    zamanlama: string,
    scope: IFurpaGoodsAcceptanceDifferenceScopeApiDto = 'accepted',
    warehouseNo?: number
  ): Observable<IFurpaGoodsAcceptanceDifferenceApiDto[]> {
    const range = parseDateRangeToken(zamanlama) ?? getDefaultDateRange();

    return this.listGoodsAcceptanceDifferences({
      warehouseNo,
      startDate: range.startDate,
      endDate: range.endDate,
      scope
    });
  }

  getDepoDagitimMalKabulFisDetay(
    seri: string,
    sira: number,
    warehouseNo?: number
  ): Observable<IFurpaWarehouseReceiptDetailApiDto> {
    return this.getDepolarArasiNakliyeMalKabulFisDetay(seri, sira, warehouseNo);
  }

  getDepolarArasiNakliyeMalKabulFisDetay(
    seri: string,
    sira: number,
    warehouseNo?: number
  ): Observable<IFurpaWarehouseReceiptDetailApiDto> {
    return this.getWarehouseReceiptDetail(seri, sira, warehouseNo);
  }

  getDepolarArasiNakliyeMalKabulFisDetayApi(
    seri: string,
    sira: number,
    warehouseNo?: number
  ): Observable<IFurpaWarehouseReceiptDetailApiDto> {
    return this.getDepolarArasiNakliyeMalKabulFisDetay(seri, sira, warehouseNo);
  }

  kabulEtDepoDagitimMalKabulFisi(
    seri: string,
    sira: number,
    request: IFurpaAcceptWarehouseReceivingRequestApiDto
  ): Observable<IFurpaAcceptWarehouseReceivingResponseApiDto> {
    return this.acceptWarehouseReceipt(seri, sira, request);
  }

  kabulEtDepolarArasiNakliyeMalKabulFisi(
    seri: string,
    sira: number,
    request: IFurpaAcceptWarehouseReceivingRequestApiDto
  ): Observable<IFurpaAcceptWarehouseReceivingResponseApiDto> {
    return this.acceptWarehouseReceipt(seri, sira, request);
  }

  getGiderPusulasiGirisFisleri(
    zamanlama: string,
    warehouseNo?: number
  ): Observable<IFurpaCompanyMovementListItemApiDto[]> {
    return this.getToptanGirisIrsaliyeleri(zamanlama, warehouseNo);
  }

  getGiderPusulasiGirisFisDetay(
    seri: string,
    sira: number
  ): Observable<IFurpaCompanyMovementDetailApiDto> {
    return this.getCompanyReceiptDetail(seri, sira);
  }

  getHaldenAlisGirisFaturalari(
    zamanlama: string,
    warehouseNo?: number
  ): Observable<IFurpaCompanyMovementListItemApiDto[]> {
    return this.getToptanGirisIrsaliyeleri(zamanlama, warehouseNo);
  }

  createToptanGirisIrsaliyesi(
    request: IFurpaCreateCompanyReceiptRequestApiDto
  ): Observable<IFurpaCreateCompanyReceiptResponseApiDto> {
    return this.createCompanyReceipt(request);
  }
}
