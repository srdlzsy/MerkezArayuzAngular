import { Injectable } from '@angular/core';
import type {
  IAxataInboundAtfCompanyReceivingBatchRequestApiDto,
  IAxataInboundAtfCompanyReceivingBatchResponseApiDto,
  IAxataInboundAtfCompanyReceivingRequestApiDto,
  IAxataInboundAtfCompanyReceivingResponseApiDto,
  IAxataIntegrationAuditApiDto,
  IAxataIntegrationAuditQueryApiDto,
  IAxataManualIncomingCompanyReceivingBatchRequestApiDto,
  IAxataManualIncomingCompanyReceivingBatchResponseApiDto,
  IAxataManualIncomingCompanyReceivingRequestApiDto,
  IAxataManualIncomingCompanyReceivingResponseApiDto,
  IAxataManualIncomingInventoryCountBatchRequestApiDto,
  IAxataManualIncomingInventoryCountBatchResponseApiDto,
  IAxataManualIncomingInventoryCountRequestApiDto,
  IAxataManualIncomingInventoryCountResponseApiDto,
  IAxataManualIncomingWarehouseReceivingAcceptRequestApiDto,
  IAxataManualIncomingWarehouseReceivingAcceptResponseApiDto,
  IAxataManualIncomingWarehouseReceivingBatchRequestApiDto,
  IAxataManualIncomingWarehouseReceivingBatchResponseApiDto,
  IAxataManualIncomingWarehouseReceivingDetailApiDto,
  IAxataManualIncomingWarehouseReceivingListItemApiDto,
  IAxataManualOutboundDeliveryBatchResponseApiDto,
  IAxataOutboundDeliveryDocumentImportExecuteRequestApiDto,
  IAxataOutboundDeliveryImportExecuteApiDto,
  IAxataOutboundDeliveryImportExecuteRequestApiDto,
  IAxataOutboundDeliveryImportPreviewApiDto,
  IAxataOutboundDeliveriesByDateApiDto,
  IAxataOutboundDeliveriesByDateHttpRequestApiDto,
  IAxataOutboundDeliveryQueuePreviewApiDto,
  IAxataOutboundDeliveryQueuePreviewHttpRequestApiDto,
  IAxataProductSynchronizationDispatchRequestApiDto,
  IAxataProductSynchronizationExecuteApiDto,
  IAxataProductSynchronizationPreviewApiDto,
  IAxataProductSynchronizationPreviewQueryApiDto,
  IAxataSynchronizationConnectionTestApiDto,
  IAxataSynchronizationExecuteRequestApiDto,
  IAxataSynchronizationExecuteTaskRequestApiDto,
  IAxataSynchronizationFetchProfilesOverviewApiDto,
  IAxataSynchronizationJobApiDto,
  IAxataSynchronizationJobDetailApiDto,
  IAxataSynchronizationManualDispatchApiDto,
  IAxataSynchronizationManualDispatchBatchApiDto,
  IAxataSynchronizationManualDocumentBatchApiDto,
  IAxataSynchronizationManualDocumentBatchExecuteRequestApiDto,
  IAxataSynchronizationManualDocumentBatchRequestApiDto,
  IAxataSynchronizationManualDocumentApiDto,
  IAxataSynchronizationManualDocumentCandidatesApiDto,
  IAxataSynchronizationManualDocumentCandidatesQueryApiDto,
  IAxataSynchronizationManualDocumentExecuteRequestApiDto,
  IAxataSynchronizationManualDocumentRequestApiDto,
  IAxataSynchronizationPanelApiDto,
  IAxataSynchronizationPanelQueryApiDto,
  IAxataSynchronizationWorkbenchApiDto,
  IAxataOutboundDeliveryBatchRequestApiDto,
  IAxataOutboundDeliveryRequestApiDto,
  IAxataOutboundDeliveryResponseApiDto,
  IAxataSynchronizationOverviewApiDto,
  IAxataSynchronizationPreviewApiDto,
  ICashRegisterBranchMappingHttpRequestApiDto,
  ICashRegisterBranchMappingApiDto,
  ICashRegisterBranchMappingListHttpRequestApiDto,
  IBranchInvoiceDetailApiDto,
  IBranchInvoiceListItemApiDto,
  IExpenseNoteDetailApiDto,
  IExpenseNoteListItemApiDto,
  IImportPosDocumentsHttpRequestApiDto,
  IImportZReportsHttpRequestApiDto,
  IModuleActionScaffoldResponseApiDto,
  IPosAccountingBatchResultApiDto,
  IPosAccountingDateRangeHttpRequestApiDto,
  IPosAccountingImportResultApiDto,
  IPosAccountingDeleteHttpRequestApiDto,
  IPosAccountingModuleActionScaffoldResponseApiDto,
  IPosAccountingOverviewApiDto,
  IPosAccountingTransferHttpRequestApiDto,
  IUpdatePosAccountingDocumentHttpRequestApiDto,
  IZReportDetailApiDto,
  IZReportListItemApiDto,
  IUyumsoftConnectedServiceOverviewApiDto,
  IUyumsoftOperationDefinitionApiDto,
  IUyumsoftOperationRequestApiDto,
  IUyumsoftOperationResponseApiDto,
  ITrendyolGoConnectionStatusApiDto,
  ITrendyolGoAdministrationOverviewApiDto,
  ITrendyolGoRuntimeSettingsApiDto,
  ITrendyolGoRuntimeSettingsUpdateApiDto,
  ITrendyolGoStoreSettingApiDto,
  ITrendyolGoStoreSettingUpdateApiDto,
  ITrendyolGoCategorySyncResultApiDto,
  ITrendyolGoCategoryMappingApiDto,
  ITrendyolGoCategoryMappingUpdateApiDto,
  ITrendyolGoBrandMappingApiDto,
  ITrendyolGoBrandMappingUpdateApiDto,
  ITrendyolGoProductCategoryOverrideApiDto,
  ITrendyolGoProductCategoryOverrideUpdateApiDto,
  ITrendyolGoProductCategoryOverridesUpdateApiDto,
  ITrendyolGoProductBrandOverrideApiDto,
  ITrendyolGoProductBrandOverridesUpdateApiDto,
  ITrendyolGoBarcodeProductInfoApiDto,
  ITrendyolGoMikroCatalogLookupsApiDto,
  ITrendyolGoMikroProductInfoApiDto,
  ITrendyolGoPriceStockPreviewApiDto,
  ITrendyolGoPriceStockRefreshStatusApiDto,
  ITrendyolGoPriceStockDispatchApiDto,
  ITrendyolGoPriceStockDispatchHttpRequestApiDto,
  ITrendyolGoDirectPriceStockPreviewApiDto,
  ITrendyolGoDirectPriceStockDispatchHttpRequestApiDto,
  ITrendyolGoDirectPriceStockDispatchResultApiDto,
  ITrendyolGoCatalogPreviewApiDto,
  ITrendyolGoCatalogDispatchApiDto,
  ITrendyolGoCatalogDispatchHttpRequestApiDto,
  ITrendyolGoAutoCreateCatalogHttpRequestApiDto,
  ITrendyolGoCatalogAutoCreateResultApiDto,
  ITrendyolGoBatchWorkflowApiDto,
  ITrendyolGoBranchPosSyncTaskApiDto,
  ITrendyolGoWorkflowStatusApiDto,
  ITrendyolGoBranchConnectionResult,
  ITrendyolGoBatchItemsRequestApiDto,
  ITrendyolGoBrandsQueryApiDto,
  ITrendyolGoClaimsQueryApiDto,
  ITrendyolGoInvoiceRequestApiDto,
  ITrendyolGoInvoiceLinkRequestApiDto,
  ITrendyolGoJsonApiDto,
  ITrendyolGoOrdersQueryApiDto,
  ITrendyolGoProductsQueryApiDto,
  ITrendyolGoStoreMappingApiDto
} from '@interfaces';

import { BaseApiService } from '../base-api.service';

export type AxataSynchronizationOverviewDto = IAxataSynchronizationOverviewApiDto;
export type AxataSynchronizationTaskPreviewDto = IAxataSynchronizationPreviewApiDto;
export type AxataSynchronizationJobDto = IAxataSynchronizationJobApiDto;
export type AxataSynchronizationJobDetailDto = IAxataSynchronizationJobDetailApiDto;
export type AxataSynchronizationHealthDto = IAxataSynchronizationConnectionTestApiDto;
export type AxataSynchronizationFetchProfilesOverviewDto =
  IAxataSynchronizationFetchProfilesOverviewApiDto;
export type AxataIntegrationAuditDto = IAxataIntegrationAuditApiDto;
export type AxataSynchronizationPanelDto = IAxataSynchronizationPanelApiDto;
export type AxataSynchronizationWorkbenchDto = IAxataSynchronizationWorkbenchApiDto;
export type AxataSynchronizationManualDocumentDto = IAxataSynchronizationManualDocumentApiDto;
export type AxataSynchronizationManualDocumentCandidatesDto =
  IAxataSynchronizationManualDocumentCandidatesApiDto;
export type AxataSynchronizationManualDocumentBatchDto =
  IAxataSynchronizationManualDocumentBatchApiDto;
export type AxataSynchronizationManualDispatchDto =
  IAxataSynchronizationManualDispatchApiDto;
export type AxataSynchronizationManualDispatchBatchDto =
  IAxataSynchronizationManualDispatchBatchApiDto;
export type AxataManualIncomingCompanyReceivingResponseDto =
  IAxataManualIncomingCompanyReceivingResponseApiDto;
export type AxataManualIncomingCompanyReceivingBatchResponseDto =
  IAxataManualIncomingCompanyReceivingBatchResponseApiDto;
export type AxataManualIncomingInventoryCountResponseDto =
  IAxataManualIncomingInventoryCountResponseApiDto;
export type AxataManualIncomingInventoryCountBatchResponseDto =
  IAxataManualIncomingInventoryCountBatchResponseApiDto;
export type AxataManualIncomingWarehouseReceivingListItemDto =
  IAxataManualIncomingWarehouseReceivingListItemApiDto;
export type AxataManualIncomingWarehouseReceivingDetailDto =
  IAxataManualIncomingWarehouseReceivingDetailApiDto;
export type AxataManualIncomingWarehouseReceivingAcceptResponseDto =
  IAxataManualIncomingWarehouseReceivingAcceptResponseApiDto;
export type AxataManualIncomingWarehouseReceivingBatchResponseDto =
  IAxataManualIncomingWarehouseReceivingBatchResponseApiDto;
export type AxataOutboundDeliveryResponseDto = IAxataOutboundDeliveryResponseApiDto;
export type AxataManualOutboundDeliveryBatchResponseDto =
  IAxataManualOutboundDeliveryBatchResponseApiDto;
export type AxataInboundAtfCompanyReceivingResponseDto =
  IAxataInboundAtfCompanyReceivingResponseApiDto;
export type AxataInboundAtfCompanyReceivingBatchResponseDto =
  IAxataInboundAtfCompanyReceivingBatchResponseApiDto;
export type AxataOutboundDeliveryImportPreviewDto =
  IAxataOutboundDeliveryImportPreviewApiDto;
export type AxataOutboundDeliveryImportExecuteDto =
  IAxataOutboundDeliveryImportExecuteApiDto;
export type AxataLiveImportPreviewDto = unknown;
export type AxataLiveImportExecuteDto = unknown;
export type AxataOutboundDeliveryQueuePreviewDto =
  IAxataOutboundDeliveryQueuePreviewApiDto;
export type AxataOutboundDeliveriesByDateDto =
  IAxataOutboundDeliveriesByDateApiDto;
export type AxataProductSynchronizationPreviewDto =
  IAxataProductSynchronizationPreviewApiDto;
export type AxataProductSynchronizationExecuteDto =
  IAxataProductSynchronizationExecuteApiDto;
export type ModuleActionScaffoldResponseDto = IModuleActionScaffoldResponseApiDto;
export type PosAccountingModuleActionScaffoldResponseDto =
  IPosAccountingModuleActionScaffoldResponseApiDto;
export type PosAccountingOverviewDto = IPosAccountingOverviewApiDto;
export type ZReportListItemDto = IZReportListItemApiDto;
export type ZReportDetailDto = IZReportDetailApiDto;
export type BranchInvoiceListItemDto = IBranchInvoiceListItemApiDto;
export type BranchInvoiceDetailDto = IBranchInvoiceDetailApiDto;
export type ExpenseNoteListItemDto = IExpenseNoteListItemApiDto;
export type ExpenseNoteDetailDto = IExpenseNoteDetailApiDto;
export type CashRegisterBranchMappingDto = ICashRegisterBranchMappingApiDto;
export type PosAccountingImportResultDto = IPosAccountingImportResultApiDto;
export type PosAccountingBatchResultDto = IPosAccountingBatchResultApiDto;
export type UyumsoftConnectedServiceOverviewDto =
  IUyumsoftConnectedServiceOverviewApiDto;
export type UyumsoftOperationDefinitionDto = IUyumsoftOperationDefinitionApiDto;
export type UyumsoftOperationResponseDto = IUyumsoftOperationResponseApiDto;
export type TrendyolGoConnectionStatusDto = ITrendyolGoConnectionStatusApiDto;
export type TrendyolGoAdministrationOverviewDto = ITrendyolGoAdministrationOverviewApiDto;
export type TrendyolGoStoreMappingDto = ITrendyolGoStoreMappingApiDto;
export type TrendyolGoJsonDto = ITrendyolGoJsonApiDto;
export type TrendyolGoPriceStockPreviewDto = ITrendyolGoPriceStockPreviewApiDto;
export type TrendyolGoPriceStockRefreshStatusDto = ITrendyolGoPriceStockRefreshStatusApiDto;
export type TrendyolGoPriceStockDispatchDto = ITrendyolGoPriceStockDispatchApiDto;
export type TrendyolGoCatalogPreviewDto = ITrendyolGoCatalogPreviewApiDto;
export type TrendyolGoCatalogDispatchDto = ITrendyolGoCatalogDispatchApiDto;
export type TrendyolGoAutoCreateCatalogHttpRequestDto = ITrendyolGoAutoCreateCatalogHttpRequestApiDto;
export type TrendyolGoCatalogAutoCreateResultDto = ITrendyolGoCatalogAutoCreateResultApiDto;

export function isAxataJobTerminalStatus(status: string | null | undefined): boolean {
  const normalizedStatus = status?.trim().toLocaleLowerCase('tr-TR') ?? '';

  return (
    normalizedStatus === 'succeeded' ||
    normalizedStatus === 'failed' ||
    normalizedStatus === 'cancelled'
  );
}

export type AxataLiveImportProfile =
  | 'c01'
  | 'c02'
  | 'c03'
  | 'c04'
  | 'g01'
  | 'g02'
  | 'dynamic-census';

export interface HksOperationDto {
  code: string;
  service: 'genel' | 'urun' | 'bildirim';
  name: string;
  permissionCode: string;
  isWrite: boolean;
  isEnabled: boolean;
  disabledReason?: string | null;
  requestTemplate: unknown;
}

export interface TrendyolPosDailyTotal {
  warehouseNo: number;
  storeName: string;
  taskCount: number;
  itemCount: number;
  blockedItemCount: number;
  writtenItemCount?: number | null;
  unmeasuredTaskCount: number;
  lastCompletedAtUtc: string;
}

export interface TrendyolIssueRow {
  storeId: number; warehouseNo: number; barcode: string; stockCode: string; kind: string;
  cause: string; state: string; detail?: string | null; targetBarcode?: string | null; productName?: string | null;
}
export interface TrendyolIssueReview {
  items: TrendyolIssueRow[]; unidentifiedBatches: number; previewHash?: string | null; verifiedAtUtc?: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class EntegrasyonIslemleriService extends BaseApiService {
  getHksOperations() {
    return this.get<HksOperationDto[]>('entegrasyon-islemleri/hks/operations');
  }

  executeHksOperation(code: string, request: unknown) {
    return this.post<unknown, unknown>(
      `entegrasyon-islemleri/hks/operations/${encodeURIComponent(code)}`,
      request
    );
  }

  private toUyumsoftGetQuery(
    request: IUyumsoftOperationRequestApiDto
  ): Record<string, string | string[] | undefined> {
    const query: Record<string, string | string[]> = {};

    for (const parameter of request.parameters ?? []) {
      const name = parameter.name?.trim();
      const value = parameter.value?.trim();

      if (!name || !value) {
        continue;
      }

      const currentValue = query[name];

      if (Array.isArray(currentValue)) {
        currentValue.push(value);
      } else if (typeof currentValue === 'string') {
        query[name] = [currentValue, value];
      } else {
        query[name] = value;
      }
    }

    return query;
  }

  getAxataSynchronizationOverview() {
    return this.get<AxataSynchronizationOverviewDto>('integrations/axata-sync/status');
  }

  getAxataSynchronizationHealth() {
    return this.get<AxataSynchronizationHealthDto>('integrations/axata-sync/connection-test');
  }

  getAxataSynchronizationFetchProfiles() {
    return this.get<AxataSynchronizationFetchProfilesOverviewDto>(
      'integrations/axata-sync/profiles'
    );
  }

  getAxataSynchronizationPanel(query: IAxataSynchronizationPanelQueryApiDto) {
    return this.getWithQuery<AxataSynchronizationPanelDto>(
      'integrations/axata-sync/panel',
      {
        startDate: query.startDate ?? undefined,
        endDate: query.endDate ?? undefined,
        warehouseNo: query.warehouseNo ?? undefined,
        take: query.take ?? undefined
      }
    );
  }

  getAxataSynchronizationWorkbench(query: IAxataSynchronizationPanelQueryApiDto) {
    return this.getWithQuery<AxataSynchronizationWorkbenchDto>(
      'integrations/axata-sync/workbench',
      {
        startDate: query.startDate ?? undefined,
        endDate: query.endDate ?? undefined,
        warehouseNo: query.warehouseNo ?? undefined,
        take: query.take ?? undefined
      }
    );
  }

  getAxataSynchronizationIsMerkezi(query: IAxataSynchronizationPanelQueryApiDto) {
    return this.getWithQuery<AxataSynchronizationWorkbenchDto>(
      'integrations/axata-sync/is-merkezi',
      {
        startDate: query.startDate ?? undefined,
        endDate: query.endDate ?? undefined,
        warehouseNo: query.warehouseNo ?? undefined,
        take: query.take ?? undefined
      }
    );
  }

  previewAxataProducts(query: IAxataProductSynchronizationPreviewQueryApiDto) {
    return this.getWithQuery<AxataProductSynchronizationPreviewDto>(
      'integrations/axata-sync/operations/product-master/preview',
      {
        productCode: query.productCode?.trim() || undefined,
        take: query.take ?? undefined
      }
    );
  }

  dispatchAxataProducts(request: IAxataProductSynchronizationDispatchRequestApiDto) {
    return this.post<
      AxataProductSynchronizationExecuteDto,
      IAxataProductSynchronizationDispatchRequestApiDto
    >('integrations/axata-sync/operations/product-master/dispatch', request);
  }

  dispatchAxataProduct(productCode: string) {
    return this.post<
      AxataProductSynchronizationExecuteDto,
      IAxataProductSynchronizationDispatchRequestApiDto
    >(
      'integrations/axata-sync/operations/product-master/dispatch',
      {
        productCodes: [productCode],
        continueOnError: false
      }
    );
  }

  getAxataIntegrationAuditOverview(query: IAxataIntegrationAuditQueryApiDto) {
    return this.getWithQuery<AxataIntegrationAuditDto>(
      'integrations/axata-sync/audit',
      {
        startDate: query.startDate ?? undefined,
        endDate: query.endDate ?? undefined,
        warehouseNo: query.warehouseNo ?? undefined,
        take: query.take ?? undefined,
        documentSerie: query.documentSerie?.trim() || undefined,
        documentOrderNo: query.documentOrderNo ?? undefined,
        statuses: query.statuses?.trim() || undefined
      }
    );
  }

  previewAxataC01OutboundDeliveryImport(take?: number | null, date?: string | null) {
    return this.getWithQuery<AxataOutboundDeliveryImportPreviewDto>(
      'integrations/axata-sync/c01/preview',
      {
        take: take ?? undefined,
        date: date?.trim() || undefined
      }
    );
  }

  previewAxataLiveImport(profile: AxataLiveImportProfile, take?: number | null) {
    return this.getWithQuery<AxataLiveImportPreviewDto>(
      this.getAxataLiveImportPath(profile, 'preview'),
      {
        take: take ?? undefined
      }
    );
  }

  previewAxataOutboundDeliveryQueue(
    query: IAxataOutboundDeliveryQueuePreviewHttpRequestApiDto
  ) {
    const movementType = query.movementType?.trim();

    return this.getWithQuery<AxataOutboundDeliveryQueuePreviewDto>(
      'integrations/axata-sync/outbound-deliveries',
      {
        movementType: movementType || undefined,
        take: query.take ?? undefined
      }
    );
  }

  getAxataOutboundDeliveriesByDate(
    query: IAxataOutboundDeliveriesByDateHttpRequestApiDto
  ) {
    return this.getWithQuery<AxataOutboundDeliveriesByDateDto>(
      'integrations/axata-sync/outbound-deliveries/by-date',
      {
        date: query.date
      }
    );
  }

  executeAxataC01OutboundDeliveryImport(
    request: IAxataOutboundDeliveryImportExecuteRequestApiDto
  ) {
    return this.post<
      AxataOutboundDeliveryImportExecuteDto,
      IAxataOutboundDeliveryImportExecuteRequestApiDto
    >('integrations/axata-sync/c01/import', request);
  }

  executeAxataLiveImport(
    profile: AxataLiveImportProfile,
    request: IAxataOutboundDeliveryImportExecuteRequestApiDto
  ) {
    return this.post<
      AxataLiveImportExecuteDto,
      IAxataOutboundDeliveryImportExecuteRequestApiDto
    >(this.getAxataLiveImportPath(profile, 'import'), request);
  }

  previewAxataC01OutboundDeliveryDocumentImport(
    documentSerie: string,
    documentOrderNo: number,
    status?: string | null
  ) {
    return this.getWithQuery<AxataOutboundDeliveryImportPreviewDto>(
      `integrations/axata-sync/c01/documents/${encodeURIComponent(documentSerie)}/${documentOrderNo}/preview`,
      {
        status: status?.trim() || undefined
      }
    );
  }

  executeAxataC01OutboundDeliveryDocumentImport(
    documentSerie: string,
    documentOrderNo: number,
    request: IAxataOutboundDeliveryDocumentImportExecuteRequestApiDto
  ) {
    return this.post<
      AxataOutboundDeliveryImportExecuteDto,
      IAxataOutboundDeliveryDocumentImportExecuteRequestApiDto
    >(
      `integrations/axata-sync/c01/documents/${encodeURIComponent(documentSerie)}/${documentOrderNo}/import`,
      request
    );
  }

  previewAxataG02InboundDeliveryDocumentImport(
    documentSerie: string,
    documentOrderNo: number,
    status?: string | null
  ) {
    return this.getWithQuery<AxataLiveImportPreviewDto>(
      `integrations/axata-sync/g02/documents/${encodeURIComponent(documentSerie)}/${documentOrderNo}/preview`,
      {
        status: status?.trim() || undefined
      }
    );
  }

  executeAxataG02InboundDeliveryDocumentImport(
    documentSerie: string,
    documentOrderNo: number,
    request: IAxataOutboundDeliveryDocumentImportExecuteRequestApiDto
  ) {
    return this.post<
      AxataLiveImportExecuteDto,
      IAxataOutboundDeliveryDocumentImportExecuteRequestApiDto
    >(
      `integrations/axata-sync/g02/documents/${encodeURIComponent(documentSerie)}/${documentOrderNo}/import`,
      request
    );
  }

  private getAxataLiveImportPath(
    profile: AxataLiveImportProfile,
    action: 'preview' | 'import'
  ): string {
    switch (profile) {
      case 'g01':
        return `integrations/axata-sync/g01/${action}`;
      case 'g02':
        return `integrations/axata-sync/g02/${action}`;
      case 'dynamic-census':
        return `integrations/axata-sync/dynamic-census/${action}`;
      default:
        return `integrations/axata-sync/${profile}/${action}`;
    }
  }
  getAxataSynchronizationTaskPreview(
    taskCode: string,
    warehouseNo?: number | null,
    take?: number | null
  ) {
    return this.getWithQuery<AxataSynchronizationTaskPreviewDto>(
      `integrations/axata-sync/tasks/${encodeURIComponent(taskCode)}/preview`,
      {
        warehouseNo: warehouseNo ?? undefined,
        take: take ?? undefined
      }
    );
  }

  createAxataSynchronizationJob(request: IAxataSynchronizationExecuteRequestApiDto) {
    return this.post<AxataSynchronizationJobDto, IAxataSynchronizationExecuteRequestApiDto>(
      'integrations/axata-sync/jobs',
      request
    );
  }

  executeAxataSynchronizationTask(
    taskCode: string,
    request: IAxataSynchronizationExecuteTaskRequestApiDto
  ) {
    return this.post<
      AxataSynchronizationJobDto,
      IAxataSynchronizationExecuteTaskRequestApiDto
    >(`integrations/axata-sync/tasks/${encodeURIComponent(taskCode)}/execute`, request);
  }

  getAxataSynchronizationJobDetail(jobId: string) {
    return this.get<AxataSynchronizationJobDetailDto>(
      `integrations/axata-sync/jobs/${encodeURIComponent(jobId)}`
    );
  }

  getAxataManualDocumentCandidates(
    taskCode: string,
    query: IAxataSynchronizationManualDocumentCandidatesQueryApiDto
  ) {
    return this.getWithQuery<AxataSynchronizationManualDocumentCandidatesDto>(
      `integrations/axata-sync/operations/${encodeURIComponent(taskCode)}/documents/candidates`,
      {
        warehouseNo: query.warehouseNo ?? undefined,
        startDate: query.startDate,
        endDate: query.endDate,
        skip: query.skip ?? undefined,
        take: query.take ?? undefined
      }
    );
  }

  previewAxataManualDocument(
    taskCode: string,
    request: IAxataSynchronizationManualDocumentRequestApiDto
  ) {
    return this.post<
      AxataSynchronizationManualDocumentDto,
      IAxataSynchronizationManualDocumentRequestApiDto
    >(
      `integrations/axata-sync/operations/${encodeURIComponent(taskCode)}/documents/preview`,
      request
    );
  }

  executeAxataManualDocument(
    taskCode: string,
    request: IAxataSynchronizationManualDocumentExecuteRequestApiDto
  ) {
    return this.post<
      AxataSynchronizationManualDocumentDto,
      IAxataSynchronizationManualDocumentExecuteRequestApiDto
    >(
      `integrations/axata-sync/manual/tasks/${encodeURIComponent(taskCode)}/documents/execute`,
      request
    );
  }

  dispatchAxataManualDocument(
    taskCode: string,
    request: IAxataSynchronizationManualDocumentRequestApiDto
  ) {
    return this.post<
      AxataSynchronizationManualDispatchDto,
      IAxataSynchronizationManualDocumentRequestApiDto
    >(
      `integrations/axata-sync/operations/${encodeURIComponent(taskCode)}/documents/dispatch`,
      request
    );
  }

  previewAxataManualDocumentBatch(
    taskCode: string,
    request: IAxataSynchronizationManualDocumentBatchRequestApiDto
  ) {
    return this.post<
      AxataSynchronizationManualDocumentBatchDto,
      IAxataSynchronizationManualDocumentBatchRequestApiDto
    >(
      `integrations/axata-sync/operations/${encodeURIComponent(taskCode)}/documents/preview-batch`,
      request
    );
  }

  executeAxataManualDocumentBatch(
    taskCode: string,
    request: IAxataSynchronizationManualDocumentBatchExecuteRequestApiDto
  ) {
    return this.post<
      AxataSynchronizationManualDocumentBatchDto,
      IAxataSynchronizationManualDocumentBatchExecuteRequestApiDto
    >(
      `integrations/axata-sync/manual/tasks/${encodeURIComponent(taskCode)}/documents/execute-batch`,
      request
    );
  }

  dispatchAxataManualDocumentBatch(
    taskCode: string,
    request: IAxataSynchronizationManualDocumentBatchRequestApiDto
  ) {
    return this.post<
      AxataSynchronizationManualDispatchBatchDto,
      IAxataSynchronizationManualDocumentBatchRequestApiDto
    >(
      `integrations/axata-sync/operations/${encodeURIComponent(taskCode)}/documents/dispatch-batch`,
      request
    );
  }

  createManualIncomingCompanyReceiving(
    request: IAxataManualIncomingCompanyReceivingRequestApiDto
  ) {
    return this.post<
      AxataManualIncomingCompanyReceivingResponseDto,
      IAxataManualIncomingCompanyReceivingRequestApiDto
    >('integrations/axata-sync/manual/incoming/company-receivings', request);
  }

  createManualIncomingCompanyReceivingBatch(
    request: IAxataManualIncomingCompanyReceivingBatchRequestApiDto
  ) {
    return this.post<
      AxataManualIncomingCompanyReceivingBatchResponseDto,
      IAxataManualIncomingCompanyReceivingBatchRequestApiDto
    >('integrations/axata-sync/manual/incoming/company-receivings/batch', request);
  }

  createManualIncomingInventoryCount(
    request: IAxataManualIncomingInventoryCountRequestApiDto
  ) {
    return this.post<
      AxataManualIncomingInventoryCountResponseDto,
      IAxataManualIncomingInventoryCountRequestApiDto
    >('integrations/axata-sync/manual/incoming/inventory-counts', request);
  }

  createManualIncomingInventoryCountBatch(
    request: IAxataManualIncomingInventoryCountBatchRequestApiDto
  ) {
    return this.post<
      AxataManualIncomingInventoryCountBatchResponseDto,
      IAxataManualIncomingInventoryCountBatchRequestApiDto
    >('integrations/axata-sync/manual/incoming/inventory-counts/batch', request);
  }

  getManualIncomingWarehouseReceivings(
    warehouseNo: number,
    startDate: string,
    endDate: string
  ) {
    return this.getWithQuery<AxataManualIncomingWarehouseReceivingListItemDto[]>(
      'integrations/axata-sync/manual/incoming/warehouse-receivings',
      {
        warehouseNo,
        startDate,
        endDate
      }
    );
  }

  getManualIncomingWarehouseReceivingDetail(
    documentSerie: string,
    documentOrderNo: number,
    warehouseNo: number
  ) {
    return this.getWithQuery<AxataManualIncomingWarehouseReceivingDetailDto>(
      `integrations/axata-sync/manual/incoming/warehouse-receivings/${encodeURIComponent(documentSerie)}/${documentOrderNo}`,
      {
        warehouseNo
      }
    );
  }

  acceptManualIncomingWarehouseReceiving(
    documentSerie: string,
    documentOrderNo: number,
    request: IAxataManualIncomingWarehouseReceivingAcceptRequestApiDto
  ) {
    return this.post<
      AxataManualIncomingWarehouseReceivingAcceptResponseDto,
      IAxataManualIncomingWarehouseReceivingAcceptRequestApiDto
    >(
      `integrations/axata-sync/manual/incoming/warehouse-receivings/${encodeURIComponent(documentSerie)}/${documentOrderNo}/accept`,
      request
    );
  }

  acceptManualIncomingWarehouseReceivingBatch(
    request: IAxataManualIncomingWarehouseReceivingBatchRequestApiDto
  ) {
    return this.post<
      AxataManualIncomingWarehouseReceivingBatchResponseDto,
      IAxataManualIncomingWarehouseReceivingBatchRequestApiDto
    >('integrations/axata-sync/manual/incoming/warehouse-receivings/accept-batch', request);
  }

  createAxataOutboundDeliveryInterWarehouseShipment(
    request: IAxataOutboundDeliveryRequestApiDto
  ) {
    return this.post<
      AxataOutboundDeliveryResponseDto,
      IAxataOutboundDeliveryRequestApiDto
    >(
      'integrations/axata-sync/manual/axata/outbound-deliveries/inter-warehouse-shipments',
      request
    );
  }

  createAxataOutboundDeliveryInterWarehouseShipmentBatch(
    request: IAxataOutboundDeliveryBatchRequestApiDto
  ) {
    return this.post<
      AxataManualOutboundDeliveryBatchResponseDto,
      IAxataOutboundDeliveryBatchRequestApiDto
    >(
      'integrations/axata-sync/manual/axata/outbound-deliveries/inter-warehouse-shipments/batch',
      request
    );
  }

  createAxataInboundAtfCompanyReceiving(
    request: IAxataInboundAtfCompanyReceivingRequestApiDto
  ) {
    return this.post<
      AxataInboundAtfCompanyReceivingResponseDto,
      IAxataInboundAtfCompanyReceivingRequestApiDto
    >('integrations/axata-sync/manual/axata/inbound-atf/company-receivings', request);
  }

  createAxataInboundAtfCompanyReceivingBatch(
    request: IAxataInboundAtfCompanyReceivingBatchRequestApiDto
  ) {
    return this.post<
      AxataInboundAtfCompanyReceivingBatchResponseDto,
      IAxataInboundAtfCompanyReceivingBatchRequestApiDto
    >('integrations/axata-sync/manual/axata/inbound-atf/company-receivings/batch', request);
  }

  getPosAccountingOverview(query: IPosAccountingDateRangeHttpRequestApiDto) {
    return this.getWithQuery<
      PosAccountingOverviewDto,
      IPosAccountingDateRangeHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi', query);
  }

  getPosAccountingZReports(query: IPosAccountingDateRangeHttpRequestApiDto) {
    return this.getWithQuery<
      ZReportListItemDto[],
      IPosAccountingDateRangeHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi/z-raporlari', query);
  }

  getPosAccountingZReportDetail(totalId: number) {
    return this.get<ZReportDetailDto>(
      `entegrasyon-islemleri/pos-muhasebe-aktarimi/z-raporlari/${totalId}`
    );
  }

  importPosAccountingZReports(request: IImportZReportsHttpRequestApiDto) {
    return this.post<
      PosAccountingImportResultDto,
      IImportZReportsHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi/z-raporlari/ice-aktar', request);
  }

  transferPosAccountingZReports(request: IPosAccountingTransferHttpRequestApiDto) {
    return this.post<
      PosAccountingBatchResultDto,
      IPosAccountingTransferHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi/z-raporlari/erpye-gonder', request);
  }

  deletePosAccountingZReports(request: IPosAccountingDeleteHttpRequestApiDto) {
    return this.deleteWithBody<
      PosAccountingBatchResultDto,
      IPosAccountingDeleteHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi/z-raporlari', request);
  }

  getPosAccountingInvoices(query: IPosAccountingDateRangeHttpRequestApiDto) {
    return this.getWithQuery<
      BranchInvoiceListItemDto[],
      IPosAccountingDateRangeHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi/pos-faturalar', query);
  }

  getPosAccountingInvoiceDetail(invoiceId: number) {
    return this.get<BranchInvoiceDetailDto>(
      `entegrasyon-islemleri/pos-muhasebe-aktarimi/pos-faturalar/${invoiceId}`
    );
  }

  importPosAccountingInvoices(request: IImportPosDocumentsHttpRequestApiDto) {
    return this.post<
      PosAccountingImportResultDto,
      IImportPosDocumentsHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi/pos-faturalar/ice-aktar', request);
  }

  transferPosAccountingInvoices(request: IPosAccountingTransferHttpRequestApiDto) {
    return this.post<
      PosAccountingBatchResultDto,
      IPosAccountingTransferHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi/pos-faturalar/erpye-gonder', request);
  }

  updatePosAccountingInvoice(
    invoiceId: number,
    request: IUpdatePosAccountingDocumentHttpRequestApiDto
  ) {
    return this.put<
      BranchInvoiceDetailDto,
      IUpdatePosAccountingDocumentHttpRequestApiDto
    >(
      `entegrasyon-islemleri/pos-muhasebe-aktarimi/pos-faturalar/${invoiceId}`,
      request
    );
  }

  deletePosAccountingInvoices(request: IPosAccountingDeleteHttpRequestApiDto) {
    return this.deleteWithBody<
      PosAccountingBatchResultDto,
      IPosAccountingDeleteHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi/pos-faturalar', request);
  }

  getPosAccountingExpenseNotes(query: IPosAccountingDateRangeHttpRequestApiDto) {
    return this.getWithQuery<
      ExpenseNoteListItemDto[],
      IPosAccountingDateRangeHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi/gider-pusulalari', query);
  }

  getPosAccountingExpenseNoteDetail(expenseId: number) {
    return this.get<ExpenseNoteDetailDto>(
      `entegrasyon-islemleri/pos-muhasebe-aktarimi/gider-pusulalari/${expenseId}`
    );
  }

  importPosAccountingExpenseNotes(request: IImportPosDocumentsHttpRequestApiDto) {
    return this.post<
      PosAccountingImportResultDto,
      IImportPosDocumentsHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi/gider-pusulalari/ice-aktar', request);
  }

  transferPosAccountingExpenseNotes(request: IPosAccountingTransferHttpRequestApiDto) {
    return this.post<
      PosAccountingBatchResultDto,
      IPosAccountingTransferHttpRequestApiDto
    >(
      'entegrasyon-islemleri/pos-muhasebe-aktarimi/gider-pusulalari/erpye-gonder',
      request
    );
  }

  updatePosAccountingExpenseNote(
    expenseId: number,
    request: IUpdatePosAccountingDocumentHttpRequestApiDto
  ) {
    return this.put<
      ExpenseNoteDetailDto,
      IUpdatePosAccountingDocumentHttpRequestApiDto
    >(
      `entegrasyon-islemleri/pos-muhasebe-aktarimi/gider-pusulalari/${expenseId}`,
      request
    );
  }

  deletePosAccountingExpenseNotes(request: IPosAccountingDeleteHttpRequestApiDto) {
    return this.deleteWithBody<
      PosAccountingBatchResultDto,
      IPosAccountingDeleteHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi/gider-pusulalari', request);
  }

  getPosAccountingCashRegisterMappings(
    query: ICashRegisterBranchMappingListHttpRequestApiDto
  ) {
    return this.getWithQuery<
      CashRegisterBranchMappingDto[],
      ICashRegisterBranchMappingListHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi/kasa-eslemeleri', query);
  }

  createPosAccountingCashRegisterMapping(
    request: ICashRegisterBranchMappingHttpRequestApiDto
  ) {
    return this.post<
      CashRegisterBranchMappingDto,
      ICashRegisterBranchMappingHttpRequestApiDto
    >('entegrasyon-islemleri/pos-muhasebe-aktarimi/kasa-eslemeleri', request);
  }

  updatePosAccountingCashRegisterMapping(
    mappingId: number,
    request: ICashRegisterBranchMappingHttpRequestApiDto
  ) {
    return this.put<
      CashRegisterBranchMappingDto,
      ICashRegisterBranchMappingHttpRequestApiDto
    >(
      `entegrasyon-islemleri/pos-muhasebe-aktarimi/kasa-eslemeleri/${mappingId}`,
      request
    );
  }

  getUyumsoftEInvoiceOverview() {
    return this.get<UyumsoftConnectedServiceOverviewDto>(
      'entegrasyon-islemleri/uyumsoft/e-fatura'
    );
  }

  getTrendyolGoStatus() {
    return this.get<TrendyolGoConnectionStatusDto>(
      'entegrasyon-islemleri/trendyol-go/status'
    );
  }

  getTrendyolGoStores() {
    return this.get<TrendyolGoStoreMappingDto[]>(
      'entegrasyon-islemleri/trendyol-go/stores'
    );
  }

  getTrendyolGoBulkDispatchStores() {
    return this.get<TrendyolGoStoreMappingDto[]>(
      'entegrasyon-islemleri/trendyol-go/bulk-dispatch-stores'
    );
  }

  checkTrendyolGoBranchConnections(scope: 'trendyol' | 'all', warehouseNos?: number[]) {
    return this.post<ITrendyolGoBranchConnectionResult[], { scope: string; warehouseNos?: number[] }>(
      'entegrasyon-islemleri/trendyol-go/branch-connection-checks', { scope, warehouseNos }
    );
  }

  getTrendyolGoManagement(categorySearch?: string | null) {
    return this.getWithQuery<ITrendyolGoAdministrationOverviewApiDto>(
      'entegrasyon-islemleri/trendyol-go/management',
      { categorySearch: categorySearch?.trim() || undefined }
    );
  }

  updateTrendyolGoManagementSettings(request: ITrendyolGoRuntimeSettingsUpdateApiDto) {
    return this.put<ITrendyolGoRuntimeSettingsApiDto, ITrendyolGoRuntimeSettingsUpdateApiDto>(
      'entegrasyon-islemleri/trendyol-go/management/settings',
      request
    );
  }

  upsertTrendyolGoManagementStore(request: ITrendyolGoStoreSettingUpdateApiDto) {
    return this.put<ITrendyolGoStoreSettingApiDto, ITrendyolGoStoreSettingUpdateApiDto>(
      'entegrasyon-islemleri/trendyol-go/management/stores',
      request
    );
  }

  deleteTrendyolGoManagementStore(storeId: number) {
    return this.delete<void>(
      `entegrasyon-islemleri/trendyol-go/management/stores/${storeId}`
    );
  }

  refreshTrendyolGoManagementCategories() {
    return this.post<ITrendyolGoCategorySyncResultApiDto, Record<string, never>>(
      'entegrasyon-islemleri/trendyol-go/management/categories/refresh',
      {}
    );
  }

  upsertTrendyolGoCategoryMapping(request: ITrendyolGoCategoryMappingUpdateApiDto) {
    return this.put<ITrendyolGoCategoryMappingApiDto, ITrendyolGoCategoryMappingUpdateApiDto>(
      'entegrasyon-islemleri/trendyol-go/management/category-mappings',
      request
    );
  }

  deleteTrendyolGoCategoryMapping(id: string) {
    return this.delete<void>(
      `entegrasyon-islemleri/trendyol-go/management/category-mappings/${encodeURIComponent(id)}`
    );
  }

  upsertTrendyolGoBrandMapping(request: ITrendyolGoBrandMappingUpdateApiDto) {
    return this.put<ITrendyolGoBrandMappingApiDto, ITrendyolGoBrandMappingUpdateApiDto>(
      'entegrasyon-islemleri/trendyol-go/management/brand-mappings',
      request
    );
  }

  deleteTrendyolGoBrandMapping(id: string) {
    return this.delete<void>(
      `entegrasyon-islemleri/trendyol-go/management/brand-mappings/${encodeURIComponent(id)}`
    );
  }

  upsertTrendyolGoProductCategoryOverride(
    request: ITrendyolGoProductCategoryOverrideUpdateApiDto
  ) {
    return this.put<
      ITrendyolGoProductCategoryOverrideApiDto,
      ITrendyolGoProductCategoryOverrideUpdateApiDto
    >(
      'entegrasyon-islemleri/trendyol-go/management/product-overrides',
      request
    );
  }

  upsertTrendyolGoProductCategoryOverrides(
    request: ITrendyolGoProductCategoryOverridesUpdateApiDto
  ) {
    return this.put<
      ITrendyolGoProductCategoryOverrideApiDto[],
      ITrendyolGoProductCategoryOverridesUpdateApiDto
    >(
      'entegrasyon-islemleri/trendyol-go/management/product-overrides/bulk',
      request
    );
  }

  deleteTrendyolGoProductCategoryOverride(id: string) {
    return this.delete<void>(
      `entegrasyon-islemleri/trendyol-go/management/product-overrides/${encodeURIComponent(id)}`
    );
  }

  upsertTrendyolGoProductBrandOverrides(
    request: ITrendyolGoProductBrandOverridesUpdateApiDto
  ) {
    return this.put<
      ITrendyolGoProductBrandOverrideApiDto[],
      ITrendyolGoProductBrandOverridesUpdateApiDto
    >(
      'entegrasyon-islemleri/trendyol-go/management/product-brand-overrides/bulk',
      request
    );
  }

  deleteTrendyolGoProductBrandOverride(id: string) {
    return this.delete<void>(
      `entegrasyon-islemleri/trendyol-go/management/product-brand-overrides/${encodeURIComponent(id)}`
    );
  }

  lookupTrendyolGoProductsByBarcodes(barcodes: readonly string[]) {
    return this.post<
      ITrendyolGoBarcodeProductInfoApiDto[],
      { barcodes: readonly string[] }
    >(
      'entegrasyon-islemleri/trendyol-go/management/products/lookup-by-barcodes',
      { barcodes }
    );
  }

  getTrendyolGoMikroCatalogLookups() {
    return this.get<ITrendyolGoMikroCatalogLookupsApiDto>(
      'entegrasyon-islemleri/trendyol-go/management/mikro-catalog-lookups'
    );
  }

  searchTrendyolGoMikroProducts(search?: string | null, take = 30) {
    return this.getWithQuery<ITrendyolGoMikroProductInfoApiDto[]>(
      'entegrasyon-islemleri/trendyol-go/management/mikro-products',
      {
        search: search?.trim() || undefined,
        take
      }
    );
  }

  lookupTrendyolGoProductsByStockCodes(stockCodes: readonly string[]) {
    return this.post<
      ITrendyolGoMikroProductInfoApiDto[],
      { stockCodes: readonly string[] }
    >(
      'entegrasyon-islemleri/trendyol-go/management/products/lookup-by-stock-codes',
      { stockCodes }
    );
  }

  getTrendyolGoBatchWorkflows(take = 100) {
    return this.getWithQuery<ITrendyolGoBatchWorkflowApiDto[]>(
      'entegrasyon-islemleri/trendyol-go/batch-workflows',
      { take }
    );
  }

  reviewTrendyolIssues(request: {date: string; storeId?: number; verify?: boolean; batchIds?: string[]}) {
    return this.post<TrendyolIssueReview, typeof request>('entegrasyon-islemleri/trendyol-go/workflow-issues/review', request);
  }

  getTrendyolGoWorkflowStatus(take = 100, historySkip = 0) {
    return this.getWithQuery<ITrendyolGoWorkflowStatusApiDto>(
      'entegrasyon-islemleri/trendyol-go/workflow-status',
      { take, historySkip }
    );
  }

  getTrendyolPosDailyTotals(date: string) {
    return this.getWithQuery<TrendyolPosDailyTotal[]>(
      'entegrasyon-islemleri/trendyol-go/branch-pos-sync-tasks/daily-totals', { date }
    );
  }

  retryTrendyolGoBranchPosSyncTask(taskId: string) {
    return this.post<ITrendyolGoBranchPosSyncTaskApiDto, Record<string, never>>(
      `entegrasyon-islemleri/trendyol-go/branch-pos-sync-tasks/${encodeURIComponent(taskId)}/retry`,
      {}
    );
  }

  testTrendyolGoConnection(storeId: number) {
    return this.getWithQuery<TrendyolGoConnectionStatusDto>(
      'entegrasyon-islemleri/trendyol-go/connection-test',
      { storeId }
    );
  }

  getTrendyolGoOrders(query: ITrendyolGoOrdersQueryApiDto) {
    return this.getWithQuery<TrendyolGoJsonDto, ITrendyolGoOrdersQueryApiDto>(
      'entegrasyon-islemleri/trendyol-go/orders',
      query
    );
  }

  getTrendyolGoOrderByNumber(orderNumber: string) {
    return this.get<TrendyolGoJsonDto>(
      `entegrasyon-islemleri/trendyol-go/orders/by-number/${encodeURIComponent(orderNumber)}`
    );
  }

  markTrendyolGoPackagePicked(packageId: string) {
    return this.putWithoutBody<TrendyolGoJsonDto | null>(
      `entegrasyon-islemleri/trendyol-go/packages/${encodeURIComponent(packageId)}/picked`
    );
  }

  getTrendyolGoInvoiceAmount(orderId: string, packageId?: string) {
    return this.getWithQuery<TrendyolGoJsonDto>(
      `entegrasyon-islemleri/trendyol-go/orders/${encodeURIComponent(orderId)}/invoice-amount`,
      { packageId }
    );
  }

  markTrendyolGoPackageInvoiced(
    packageId: string,
    request: ITrendyolGoInvoiceRequestApiDto
  ) {
    return this.put<TrendyolGoJsonDto | null, ITrendyolGoInvoiceRequestApiDto>(
      `entegrasyon-islemleri/trendyol-go/packages/${encodeURIComponent(packageId)}/invoiced`,
      request
    );
  }

  getTrendyolGoBrands(query: ITrendyolGoBrandsQueryApiDto) {
    return this.getWithQuery<TrendyolGoJsonDto, ITrendyolGoBrandsQueryApiDto>(
      'entegrasyon-islemleri/trendyol-go/brands',
      query
    );
  }

  getTrendyolGoProducts(query: ITrendyolGoProductsQueryApiDto) {
    return this.getWithQuery<TrendyolGoJsonDto, ITrendyolGoProductsQueryApiDto>(
      'entegrasyon-islemleri/trendyol-go/products',
      query
    );
  }

  getTrendyolGoPriceStockPreview(
    storeId: number,
    view: 'actionable' | 'issues' | 'all' = 'actionable'
  ) {
    return this.getWithQuery<TrendyolGoPriceStockPreviewDto>(
      'entegrasyon-islemleri/trendyol-go/price-stock/preview',
      { storeId, view }
    );
  }

  refreshTrendyolGoPriceStockPreview(storeId: number) {
    return this.postWithQuery<TrendyolGoPriceStockRefreshStatusDto>(
      'entegrasyon-islemleri/trendyol-go/price-stock/preview/refresh',
      { storeId }
    );
  }

  dispatchTrendyolGoPriceStock(request: ITrendyolGoPriceStockDispatchHttpRequestApiDto) {
    return this.post<TrendyolGoPriceStockDispatchDto, ITrendyolGoPriceStockDispatchHttpRequestApiDto>(
      'entegrasyon-islemleri/trendyol-go/price-stock/dispatch',
      request
    );
  }

  getTrendyolGoDirectPriceStockPreview(params: {
    storeId: number;
    mode?: 'all' | 'changed';
    sinceDate?: string | null;
    onlyFlaggedChanged?: boolean | null;
    syncWebProductPrices?: boolean;
    search?: string | null;
    take?: number;
  }) {
    return this.getWithQuery<ITrendyolGoDirectPriceStockPreviewApiDto>(
      'entegrasyon-islemleri/trendyol-go/price-stock/direct-preview',
      {
        storeId: params.storeId,
        mode: params.mode ?? 'changed',
        sinceDate: params.sinceDate ?? undefined,
        syncWebProductPrices: params.syncWebProductPrices ? 'true' : undefined,
        onlyFlaggedChanged:
          params.onlyFlaggedChanged !== undefined && params.onlyFlaggedChanged !== null
            ? String(params.onlyFlaggedChanged)
            : undefined,
        search: params.search?.trim() || undefined,
        take: params.take ?? 0
      }
    );
  }

  dispatchTrendyolGoDirectPriceStock(
    request: ITrendyolGoDirectPriceStockDispatchHttpRequestApiDto
  ) {
    return this.post<
      ITrendyolGoDirectPriceStockDispatchResultApiDto,
      ITrendyolGoDirectPriceStockDispatchHttpRequestApiDto
    >(
      'entegrasyon-islemleri/trendyol-go/price-stock/direct-dispatch',
      request
    );
  }

  getTrendyolGoCatalogPreview(
    storeId: number,
    view: 'actionable' | 'issues' | 'all' | 'existing' = 'actionable',
    take = 0,
    search?: string | null
  ) {
    return this.getWithQuery<TrendyolGoCatalogPreviewDto>(
      'entegrasyon-islemleri/trendyol-go/catalog/preview',
      { storeId, view, take, search: search?.trim() || undefined }
    );
  }

  dispatchTrendyolGoCatalog(request: ITrendyolGoCatalogDispatchHttpRequestApiDto) {
    return this.post<TrendyolGoCatalogDispatchDto, ITrendyolGoCatalogDispatchHttpRequestApiDto>(
      'entegrasyon-islemleri/trendyol-go/catalog/dispatch',
      request
    );
  }

  autoCreateTrendyolGoCatalog(request: ITrendyolGoAutoCreateCatalogHttpRequestApiDto) {
    return this.post<ITrendyolGoCatalogAutoCreateResultApiDto, ITrendyolGoAutoCreateCatalogHttpRequestApiDto>(
      'entegrasyon-islemleri/trendyol-go/catalog/auto-create',
      request
    );
  }

  createTrendyolGoProducts(request: ITrendyolGoBatchItemsRequestApiDto) {
    return this.post<TrendyolGoJsonDto | null, ITrendyolGoBatchItemsRequestApiDto>(
      'entegrasyon-islemleri/trendyol-go/products',
      request
    );
  }

  updateTrendyolGoProducts(request: ITrendyolGoBatchItemsRequestApiDto) {
    return this.put<TrendyolGoJsonDto | null, ITrendyolGoBatchItemsRequestApiDto>(
      'entegrasyon-islemleri/trendyol-go/products',
      request
    );
  }

  updateTrendyolGoProductPriceAndInventory(request: ITrendyolGoBatchItemsRequestApiDto) {
    return this.post<TrendyolGoJsonDto | null, ITrendyolGoBatchItemsRequestApiDto>(
      'entegrasyon-islemleri/trendyol-go/products/price-and-inventory',
      request
    );
  }

  getTrendyolGoProductBatchRequest(batchRequestId: string) {
    return this.get<TrendyolGoJsonDto>(
      `entegrasyon-islemleri/trendyol-go/products/batch-requests/${encodeURIComponent(batchRequestId)}`
    );
  }

  setTrendyolGoProductsSaleState(
    saleState: 'on' | 'off',
    request: ITrendyolGoBatchItemsRequestApiDto
  ) {
    return this.put<TrendyolGoJsonDto | null, ITrendyolGoBatchItemsRequestApiDto>(
      `entegrasyon-islemleri/trendyol-go/products/sale-${saleState}`,
      request
    );
  }

  updateTrendyolGoProductSellerAttributes(request: ITrendyolGoBatchItemsRequestApiDto) {
    return this.post<TrendyolGoJsonDto | null, ITrendyolGoBatchItemsRequestApiDto>(
      'entegrasyon-islemleri/trendyol-go/products/seller-attributes',
      request
    );
  }

  getTrendyolGoPackagesByIds(packageIds: readonly string[]) {
    return this.getWithQuery<TrendyolGoJsonDto>(
      'entegrasyon-islemleri/trendyol-go/packages/by-ids',
      { id: packageIds }
    );
  }

  markTrendyolGoPackageUnsupplied(packageId: string, request: Record<string, unknown>) {
    return this.put<TrendyolGoJsonDto | null, Record<string, unknown>>(
      `entegrasyon-islemleri/trendyol-go/packages/${encodeURIComponent(packageId)}/items/unsupplied`,
      request
    );
  }

  markTrendyolGoPackageAlternative(packageId: string, request: Record<string, unknown>) {
    return this.put<TrendyolGoJsonDto | null, Record<string, unknown>>(
      `entegrasyon-islemleri/trendyol-go/packages/${encodeURIComponent(packageId)}/mark-alternative`,
      request
    );
  }

  markTrendyolGoPackageManualState(packageId: string, state: 'shipped' | 'delivered') {
    return this.putWithoutBody<TrendyolGoJsonDto | null>(
      `entegrasyon-islemleri/trendyol-go/packages/${encodeURIComponent(packageId)}/manual-${state}`
    );
  }

  createTrendyolGoInvoiceLink(request: ITrendyolGoInvoiceLinkRequestApiDto) {
    return this.post<TrendyolGoJsonDto | null, ITrendyolGoInvoiceLinkRequestApiDto>(
      'entegrasyon-islemleri/trendyol-go/invoice-links',
      request
    );
  }

  getTrendyolGoClaims(query: ITrendyolGoClaimsQueryApiDto) {
    return this.getWithQuery<TrendyolGoJsonDto, ITrendyolGoClaimsQueryApiDto>(
      'entegrasyon-islemleri/trendyol-go/claims',
      query
    );
  }

  updateTrendyolGoClaim(claimId: string, action: 'accept' | 'reject', request: Record<string, unknown>) {
    return this.put<TrendyolGoJsonDto | null, Record<string, unknown>>(
      `entegrasyon-islemleri/trendyol-go/claims/${encodeURIComponent(claimId)}/${action}`,
      request
    );
  }

  getTrendyolGoObjectionableClaimItems(claimId: string) {
    return this.get<TrendyolGoJsonDto>(
      `entegrasyon-islemleri/trendyol-go/claims/${encodeURIComponent(claimId)}/items/objectionable`
    );
  }

  createTrendyolGoClaimObjections(claimId: string, request: Record<string, unknown>) {
    return this.post<TrendyolGoJsonDto | null, Record<string, unknown>>(
      `entegrasyon-islemleri/trendyol-go/claims/${encodeURIComponent(claimId)}/items/objections`,
      request
    );
  }

  getUyumsoftEInvoiceOperations() {
    return this.get<UyumsoftOperationDefinitionDto[]>(
      'entegrasyon-islemleri/uyumsoft/e-fatura/operations'
    );
  }

  executeUyumsoftEInvoiceGetOperation(
    operationName: string,
    request: IUyumsoftOperationRequestApiDto
  ) {
    return this.post<UyumsoftOperationResponseDto, IUyumsoftOperationRequestApiDto>(
      `entegrasyon-islemleri/uyumsoft/e-fatura/get/${encodeURIComponent(operationName)}`,
      request
    );
  }

  getUyumsoftEInvoicePdfFile(
    invoiceUuid: string,
    direction: 'inbox' | 'outbox'
  ) {
    return this.getBlob(
      `entegrasyon-islemleri/uyumsoft/e-fatura/${direction}/invoices/${encodeURIComponent(invoiceUuid)}/pdf-file`
    );
  }

  executeUyumsoftEInvoiceGetOperationWithQuery(
    operationName: string,
    request: IUyumsoftOperationRequestApiDto
  ) {
    return this.getWithQuery<UyumsoftOperationResponseDto>(
      `entegrasyon-islemleri/uyumsoft/e-fatura/get/${encodeURIComponent(operationName)}`,
      this.toUyumsoftGetQuery(request)
    );
  }

  getUyumsoftEDespatchOverview() {
    return this.get<UyumsoftConnectedServiceOverviewDto>(
      'entegrasyon-islemleri/uyumsoft/e-irsaliye'
    );
  }

  getUyumsoftEDespatchOperations() {
    return this.get<UyumsoftOperationDefinitionDto[]>(
      'entegrasyon-islemleri/uyumsoft/e-irsaliye/operations'
    );
  }

  executeUyumsoftEDespatchGetOperation(
    operationName: string,
    request: IUyumsoftOperationRequestApiDto
  ) {
    return this.post<UyumsoftOperationResponseDto, IUyumsoftOperationRequestApiDto>(
      `entegrasyon-islemleri/uyumsoft/e-irsaliye/get/${encodeURIComponent(operationName)}`,
      request
    );
  }

  executeUyumsoftEDespatchGetOperationWithQuery(
    operationName: string,
    request: IUyumsoftOperationRequestApiDto
  ) {
    return this.getWithQuery<UyumsoftOperationResponseDto>(
      `entegrasyon-islemleri/uyumsoft/e-irsaliye/get/${encodeURIComponent(operationName)}`,
      this.toUyumsoftGetQuery(request)
    );
  }
}



