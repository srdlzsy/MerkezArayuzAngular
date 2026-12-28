/**
 * Entegrasyon Islemleri DTOs - Axata synchronization contract models
 */

import type { IModuleActionScaffoldResponseApiDto } from './common-api.dtos';
import type {
  IFurpaCreateCompanyReceiptRequestApiDto,
  IFurpaCreateCompanyReceiptResponseApiDto
} from './firma-stok-hareketi.dtos';
import type {
  IFurpaCreateInventoryCountRequestApiDto,
  IFurpaCreateInventoryCountResponseApiDto
} from './sayim-sonucu.dtos';
import type {
  IFurpaAcceptWarehouseReceivingRequestApiDto,
  IFurpaAcceptWarehouseReceivingResponseApiDto,
  IFurpaCreateInterWarehouseShipmentResponseApiDto,
  IFurpaWarehouseReceiptDetailApiDto,
  IFurpaWarehouseReceiptListItemApiDto
} from './subeler-arasi-stok-hareketi.dtos';

export type IAxataExecutionMode = 'DryRun' | 'Outbox' | 'Live';

export interface IAxataSynchronizationTaskApiDto {
  code: string;
  name: string;
  description: string;
  flow: string;
  requiresWarehouseNo: boolean;
  enabled: boolean;
  scheduleEnabled: boolean;
  intervalMinutes: number;
  defaultWarehouseNo: number | null;
  sourceSystem: string;
  targetSystem: string;
  supportsManualDocuments: boolean;
  supportsLiveDispatch: boolean;
  liveOperationName?: string | null;
}

export interface IAxataSynchronizationJobArtifactApiDto {
  name: string;
  kind: string;
  path: string;
}

export interface IAxataSynchronizationJobApiDto {
  jobId: string;
  taskCode: string;
  taskName: string;
  status: string;
  executionMode: IAxataExecutionMode | string;
  triggerSource: string;
  warehouseNo: number | null;
  createdAtUtc: string | null;
}

export interface IAxataSynchronizationOverviewApiDto {
  enabled: boolean;
  workerEnabled: boolean;
  schedulerEnabled: boolean;
  sourceDatabaseProfile: string;
  mainEndpointUrl: string;
  extendedEndpointUrl: string;
  tasks: IAxataSynchronizationTaskApiDto[];
  recentJobs: IAxataSynchronizationJobApiDto[];
}

export interface IAxataSynchronizationPreviewItemApiDto {
  key: string;
  summary: string;
  payloadJson: string;
}

export interface IAxataSynchronizationPreviewApiDto {
  taskCode: string;
  taskName: string;
  warehouseNo: number | null;
  totalRecordCount: number;
  returnedRecordCount: number;
  generatedAtUtc: string | null;
  items: IAxataSynchronizationPreviewItemApiDto[];
  notes: string[];
}

export interface IAxataSynchronizationJobDetailApiDto extends IAxataSynchronizationJobApiDto {
  requestedByUserId: string | null;
  startedAtUtc: string | null;
  completedAtUtc: string | null;
  affectedRecordCount: number;
  message: string | null;
  errorMessage: string | null;
  artifacts: IAxataSynchronizationJobArtifactApiDto[];
}

export interface IAxataSynchronizationProbeApiDto {
  name: string;
  status: string;
  durationMs: number | null;
  message: string | null;
}

export interface IAxataSynchronizationConnectionTestApiDto {
  testedAtUtc: string | null;
  sourceDatabaseProfile: string;
  probes: IAxataSynchronizationProbeApiDto[];
}

export interface IAxataSynchronizationFetchProfileApiDto {
  code: string;
  name: string;
  sourceSystem: string;
  targetSystem: string;
  sourceEndpointKind: string;
  sourceEndpointUrl: string;
  fetchOperation: string;
  ackEndpointKind: string;
  ackEndpointUrl: string;
  ackOperation: string;
  companyCode: string;
  warehouseCode: string;
  movementType: string | null;
  pendingStatus: string;
  currentHandling: string;
  currentRoute: string | null;
  isImplemented: boolean;
}

export interface IAxataSynchronizationFetchProfilesOverviewApiDto {
  generatedAtUtc: string | null;
  profiles: IAxataSynchronizationFetchProfileApiDto[];
  notes: string[];
}

export interface IAxataProductSynchronizationPreviewQueryApiDto {
  productCode?: string | null;
  take?: number | null;
}

export interface IAxataProductSynchronizationDispatchRequestApiDto {
  productCodes: string[];
  take?: number | null;
  continueOnError: boolean;
}

export interface IAxataProductSynchronizationItemApiDto {
  productCode: string;
  productName: string;
  mainUnit: string;
  barcodeCount: number;
  barcodes: string[];
  unitCount: number;
  payloadJson: string;
}

export interface IAxataProductSynchronizationPreviewApiDto {
  generatedAtUtc: string;
  productCode: string | null;
  totalRecordCount: number;
  returnedRecordCount: number;
  products: IAxataProductSynchronizationItemApiDto[];
  notes: string[];
}

export interface IAxataProductSynchronizationResultApiDto {
  productCode: string;
  isSuccess: boolean;
  serviceState: number | null;
  serviceMessage: string;
  barcodeCount: number;
  unitCount: number;
}

export interface IAxataProductSynchronizationExecuteApiDto {
  dispatchedAtUtc: string;
  operationName: string;
  endpointUrl: string;
  requestedProductCount: number;
  succeededProductCount: number;
  failedProductCount: number;
  results: IAxataProductSynchronizationResultApiDto[];
  notes: string[];
}

export interface IAxataIntegrationAuditQueryApiDto {
  startDate?: string | null;
  endDate?: string | null;
  warehouseNo?: number | null;
  take?: number | null;
  documentSerie?: string | null;
  documentOrderNo?: number | null;
  statuses?: string | null;
}

export interface IAxataSynchronizationPanelQueryApiDto {
  startDate?: string | null;
  endDate?: string | null;
  warehouseNo?: number | null;
  take?: number | null;
}

export interface IAxataSynchronizationPanelMetricApiDto {
  code: string;
  label: string;
  value: string | number | null;
  severity?: string | null;
  description?: string | null;
}

export interface IAxataSynchronizationPanelFlowStepApiDto {
  code: string;
  label: string;
  state?: string | null;
  severity?: string | null;
  currentDocumentCount: number;
  expectedDocumentCount: number;
  differenceDocumentCount: number;
  description?: string | null;
  listRoute?: string | null;
}

export interface IAxataSynchronizationPanelActionApiDto {
  code: string;
  label: string;
  state?: string | null;
  severity?: string | null;
  documentCount: number;
  lineCount?: number | null;
  quantity?: number | null;
  canExecute: boolean;
  writesData: boolean;
  listRoute?: string | null;
  previewRoute?: string | null;
  executeRoute?: string | null;
  description?: string | null;
}

export interface IAxataSynchronizationPanelDocumentApiDto {
  documentSerie?: string | null;
  documentOrderNo?: number | null;
  documentNo?: string | null;
  documentDate?: string | null;
  sourceWarehouseNo?: number | null;
  targetWarehouseNo?: number | null;
  synchronizationState?: string | null;
  synchronizationStateLabel?: string | null;
  severity?: string | null;
  recommendedActionCode?: string | null;
  recommendedActionTitle?: string | null;
  canExecute: boolean;
  previewRoute?: string | null;
  executeRoute?: string | null;
  mikroOrderQuantity?: number | null;
  mikroDeliveredQuantity?: number | null;
  axataShipmentQuantity?: number | null;
  mikroLinkedShipmentQuantity?: number | null;
  existingMikroShipmentLineCount?: number | null;
  existingMikroShipmentQuantity?: number | null;
  existingMikroShipmentDocumentNo?: string | null;
  quantitySummary?: string | null;
  reason?: string | null;
}

export interface IAxataSynchronizationPanelEndpointApiDto {
  code: string;
  label: string;
  method: string;
  route: string;
  writesData: boolean;
  description?: string | null;
}

export interface IAxataSynchronizationPanelApiDto {
  title: string;
  state?: string | null;
  severity?: string | null;
  message?: string | null;
  isInSync: boolean;
  generatedAtUtc: string | null;
  startDate: string;
  endDate: string;
  warehouseNo: number | null;
  summaryCards: IAxataSynchronizationPanelMetricApiDto[];
  flowSteps: IAxataSynchronizationPanelFlowStepApiDto[];
  actions: IAxataSynchronizationPanelActionApiDto[];
  priorityDocuments: IAxataSynchronizationPanelDocumentApiDto[];
  primaryEndpoints: IAxataSynchronizationPanelEndpointApiDto[];
  notes: string[];
}

export interface IAxataSynchronizationWorkbenchEntryApiDto {
  code?: string | null;
  label?: string | null;
  title?: string | null;
  shortTitle?: string | null;
  description?: string | null;
  direction?: string | null;
  sourceSystem?: string | null;
  targetSystem?: string | null;
  movementType?: string | null;
  purpose?: string | null;
  normalFlow?: string | null;
  whenToUse?: string | null;
  state?: string | null;
  severity?: string | null;
  documentCount?: number | null;
  lineCount?: number | null;
  quantity?: number | null;
  canExecute?: boolean | null;
  method?: string | null;
  route?: string | null;
  level?: string | null;
  writesData?: boolean | null;
  writeScope?: string | null;
  primaryButtonLabel?: string | null;
  confirmationMessage?: string | null;
  buttonLabel?: string | null;
  listRoute?: string | null;
  previewRoute?: string | null;
  executeRoute?: string | null;
  requestModel?: string | null;
  responseModel?: string | null;
  term?: string | null;
  uiLabel?: string | null;
  meaning?: string | null;
  userWarning?: string | null;
  sortOrder?: number | null;
  dataSource?: string | null;
  uiBehavior?: string | null;
  endpointCodes?: string[] | null;
  items?: IAxataSynchronizationWorkbenchEntryApiDto[];
  endpoints?: IAxataSynchronizationWorkbenchEntryApiDto[];
  operations?: IAxataSynchronizationWorkbenchEntryApiDto[];
  [key: string]: unknown;
}

export interface IAxataSynchronizationWorkbenchApiDto {
  title?: string | null;
  purpose?: string | null;
  state?: string | null;
  severity?: string | null;
  message?: string | null;
  panel: IAxataSynchronizationPanelApiDto;
  screenSections: IAxataSynchronizationWorkbenchEntryApiDto[];
  operationGroups: IAxataSynchronizationWorkbenchEntryApiDto[];
  endpointGroups: IAxataSynchronizationWorkbenchEntryApiDto[];
  glossary: IAxataSynchronizationWorkbenchEntryApiDto[];
  rules: string[];
  notes?: string[] | null;
}

export interface IAxataIntegrationAuditApiDto {
  isInSync: boolean;
  generatedAtUtc: string | null;
  startDate: string;
  endDate: string;
  warehouseNo: number | null;
  summary: IAxataIntegrationAuditSummaryApiDto;
  workflowSummary?: IAxataOrderWorkflowSummaryApiDto;
  flowOverview?: IAxataFlowOverviewApiDto | null;
  orderLifecycles?: IAxataOrderLifecycleApiDto[];
  outboundDeliverySummaries: IAxataOutboundDeliveryMovementSummaryApiDto[];
  unsyncedWarehouseOrders: IAxataUnsyncedWarehouseOrderApiDto[];
  sentWarehouseOrdersMissingMikroShipments: IAxataSentWarehouseOrderMissingShipmentApiDto[];
  sentWarehouseOrdersWithShipmentDifferences: IAxataSentWarehouseOrderMissingShipmentApiDto[];
  pendingOutboundDeliveries: IAxataPendingOutboundDeliveryApiDto[];
  axataOutboundDeliveries: IAxataAuditOutboundDeliveryApiDto[];
  interventionCandidates: IAxataPendingOutboundDeliveryApiDto[];
  operations: IAxataIntegrationAuditOperationApiDto[];
  notes: string[];
}

export interface IAxataFlowOverviewApiDto {
  title?: string | null;
  description?: string | null;
  steps: IAxataFlowOverviewStepApiDto[];
  actionGroups: IAxataFlowOverviewActionGroupApiDto[];
}

export interface IAxataFlowOverviewStepApiDto {
  order: number;
  code: string;
  title: string;
  label?: string | null;
  description?: string | null;
  state?: string | null;
  severity?: string | null;
  documentCount: number;
  lineCount?: number | null;
  quantity?: number | null;
}

export interface IAxataFlowOverviewActionGroupApiDto {
  code: string;
  title: string;
  description?: string | null;
  state?: string | null;
  severity?: string | null;
  canExecute?: boolean;
  documentCount: number;
  lineCount?: number | null;
  quantity?: number | null;
  documents: IAxataFlowOverviewActionDocumentApiDto[];
}

export interface IAxataFlowOverviewActionDocumentApiDto {
  documentSerie?: string | null;
  documentOrderNo?: number | null;
  documentNo?: string | null;
  documentDate?: string | null;
  warehouseNo?: number | null;
  sourceWarehouseNo?: number | null;
  targetWarehouseNo?: number | null;
  status?: string | null;
  state?: string | null;
  reason?: string | null;
  quantity?: number | null;
}

export interface IAxataIntegrationAuditSummaryApiDto {
  mikroWarehouseOrderDocumentCount: number;
  sentWarehouseOrderDocumentCount: number;
  partiallySentWarehouseOrderDocumentCount: number;
  unsentWarehouseOrderDocumentCount: number;
  sentWarehouseOrderMissingMikroShipmentDocumentCount: number;
  sentWarehouseOrderMissingMikroShipmentLineCount: number;
  sentWarehouseOrderMissingMikroShipmentQuantity: number;
  sentWarehouseOrderMissingMikroShipmentWithAxataDeliveryDocumentCount: number;
  sentWarehouseOrderMissingMikroShipmentWithAxataDeliveryLineCount: number;
  sentWarehouseOrderMissingMikroShipmentWithAxataDeliveryQuantity: number;
  sentWarehouseOrderMissingAxataOutboundDeliveryDocumentCount: number;
  sentWarehouseOrderMissingAxataOutboundDeliveryLineCount: number;
  sentWarehouseOrderMissingAxataOutboundDeliveryQuantity: number;
  sentWarehouseOrderShipmentDifferenceDocumentCount: number;
  sentWarehouseOrderShipmentDifferenceLineCount: number;
  sentWarehouseOrderShipmentDifferenceQuantity: number;
  pendingOutboundDeliveryDocumentCount: number;
  pendingOutboundDeliveryLineCount: number;
  pendingOutboundDeliveryQuantity: number;
  c01PendingDocumentCount: number;
  c01MissingInMikroDocumentCount: number;
  c01MikroExistsPendingAckDocumentCount: number;
  axataOutboundDeliveryDocumentCount: number;
  axataOutboundDeliveryLineCount: number;
  axataOutboundDeliveryQuantity: number;
  axataCompletedOutboundDeliveryDocumentCount: number;
  axataCancelledOutboundDeliveryDocumentCount: number;
  axataCancelledOutboundDeliveryLineCount: number;
  axataCancelledOutboundDeliveryQuantity: number;
  axataEmptyOutboundDeliveryDocumentCount: number;
}

export interface IAxataOrderWorkflowSummaryApiDto {
  mikroOrderDocumentCount: number;
  axataOrderDocumentCount: number;
  axataOrderMissingDocumentCount: number;
  axataOrderUnknownDocumentCount: number;
  axataOrderQuantityMismatchDocumentCount: number;
  axataShipmentDocumentCount: number;
  waitingForAxataShipmentDocumentCount: number;
  partiallyShippedDocumentCount: number;
  fullyShippedDocumentCount: number;
  overShippedDocumentCount: number;
  mikroLinkedShipmentDocumentCount: number;
  waitingForMikroTransferDocumentCount: number;
  partiallyLinkedInMikroDocumentCount: number;
  fullyLinkedInMikroDocumentCount: number;
  fullySynchronizedDocumentCount: number;
  manualActionRequiredDocumentCount: number;
}

export interface IAxataOrderRecommendedActionApiDto {
  code: string;
  title: string;
  severity: string;
  requiresManualAction: boolean;
  canExecute: boolean;
  previewRoute: string | null;
  executeRoute: string | null;
  reason: string;
}

export interface IAxataOrderShipmentReferenceApiDto {
  axataSequenceNo: number;
  axataDeliveryNo: string;
  status: string;
  shipmentDate: string | null;
  lineCount: number;
  quantity: number;
  isCancelled: boolean;
  cancellationCode: string | null;
}

export interface IAxataOrderLifecycleApiDto {
  documentSerie: string;
  documentOrderNo: number;
  documentNo: string;
  documentDate: string;
  sourceWarehouseNo: number;
  targetWarehouseNo: number;
  mikroOrderLineCount: number;
  mikroOrderQuantity: number;
  mikroSentFlagLineCount: number;
  mikroDispatchFlagState: string;
  axataOrderExists: boolean | null;
  axataOrderLineCount: number;
  axataOrderQuantity: number;
  axataOrderState: string;
  axataShipmentDocumentCount: number;
  axataPendingShipmentDocumentCount: number;
  axataCompletedShipmentDocumentCount: number;
  axataCancelledShipmentDocumentCount: number;
  axataShipmentLineCount: number;
  axataShipmentQuantity: number;
  shipmentState: string;
  mikroLinkedShipmentLineCount: number;
  mikroLinkedShipmentQuantity: number;
  mikroTransferState: string;
  synchronizationState: string;
  recommendedAction: IAxataOrderRecommendedActionApiDto;
  shipments: IAxataOrderShipmentReferenceApiDto[];
}

export interface IAxataOutboundDeliveryMovementSummaryApiDto {
  movementType: string;
  pendingStatus: string;
  pendingDocumentCount: number;
  pendingLineCount: number;
  pendingQuantity: number;
  mikroMissingDocumentCount: number;
  mikroExistsPendingAckDocumentCount: number;
  checkLevel: string;
}

export interface IAxataIntegrationAuditOperationApiDto {
  code: string;
  title: string;
  state: string;
  severity: string;
  documentCount: number;
  lineCount: number;
  quantity: number;
  listRoute: string | null;
  previewRoute: string | null;
  executeRoute: string | null;
  canExecute: boolean;
  writesData: boolean;
  description: string;
}

export interface IAxataUnsyncedWarehouseOrderApiDto {
  documentSerie: string;
  documentOrderNo: number;
  documentDate: string;
  inWarehouseNo: number;
  outWarehouseNo: number;
  lineCount: number;
  sentLineCount: number;
  unsentLineCount: number;
  totalQuantity: number;
  sentQuantity: number;
  unsentQuantity: number;
  state: string;
  lastUpdateDate: string | null;
  warning: string;
}

export interface IAxataSentWarehouseOrderMissingShipmentApiDto {
  documentSerie: string;
  documentOrderNo: number;
  documentDate: string;
  inWarehouseNo: number;
  outWarehouseNo: number;
  lineCount: number;
  sentLineCount: number;
  missingMovementLinkLineCount: number;
  totalQuantity: number;
  sentQuantity: number;
  missingMovementLinkQuantity: number;
  deliveredQuantity: number;
  linkedMovementLineCount: number;
  differenceLineCount: number;
  differenceQuantity: number;
  differenceReason: string;
  state: string;
  lastUpdateDate: string | null;
  warning: string;
}

export interface IAxataPendingOutboundDeliveryApiDto {
  movementType: string;
  status: string;
  axataSequenceNo: number;
  axataDeliveryNo: string;
  documentSerie: string;
  documentOrderNo: number | null;
  sourceWarehouseNo: number;
  targetWarehouseNo: number;
  axataDate: string | null;
  lineCount: number;
  quantity: number;
  mikroOrderLineCount: number;
  mikroOrderQuantity: number;
  mikroDeliveredQuantity: number;
  existingLinkedMovementLineCount: number;
  mikroCheckState: string;
  canIntervene: boolean;
  warning: string | null;
}

export interface IAxataAuditOutboundDeliveryApiDto
  extends IAxataPendingOutboundDeliveryApiDto {
  axataShipmentState?: string | null;
  isCancelled?: boolean;
  cancellationCode?: string | null;
}

export interface IAxataSynchronizationManualDocumentApiDto {
  taskCode: string;
  taskName: string;
  flow: string;
  executionMode: IAxataExecutionMode | string;
  warehouseNo: number | null;
  documentReference: string;
  generatedAtUtc: string | null;
  affectedRecordCount: number;
  payloadJson: string;
  notes: string[];
  artifacts: IAxataSynchronizationJobArtifactApiDto[];
}

export interface IAxataSynchronizationManualDocumentCandidateItemApiDto {
  documentReference: string;
  summary: string;
  documentSerie: string | null;
  documentOrderNo: number | null;
  documentNo: number | null;
  documentDate: string | null;
  documentIdentifier: string | null;
  lineCount: number;
  totalQuantity: number;
}

export interface IAxataSynchronizationManualDocumentCandidatesApiDto {
  taskCode: string;
  taskName: string;
  flow: string;
  warehouseNo: number | null;
  startDate: string;
  endDate: string;
  totalRecordCount: number;
  skippedRecordCount: number;
  returnedRecordCount: number;
  generatedAtUtc: string | null;
  items: IAxataSynchronizationManualDocumentCandidateItemApiDto[];
  notes: string[];
}

export interface IAxataSynchronizationExecuteRequestApiDto {
  taskCode: string;
  executionMode: IAxataExecutionMode;
  warehouseNo?: number | null;
}

export interface IAxataSynchronizationExecuteTaskRequestApiDto {
  executionMode: IAxataExecutionMode;
  warehouseNo?: number | null;
}

export interface IAxataSynchronizationManualDocumentCandidatesQueryApiDto {
  warehouseNo?: number | null;
  startDate: string;
  endDate: string;
  skip?: number | null;
  take?: number | null;
}

export interface IAxataSynchronizationManualDocumentRequestApiDto {
  warehouseNo?: number | null;
  documentSerie?: string | null;
  documentOrderNo?: number | null;
  documentNo?: number | null;
  documentDate?: string | null;
}

export interface IAxataSynchronizationManualDocumentExecuteRequestApiDto
  extends IAxataSynchronizationManualDocumentRequestApiDto {
  executionMode: IAxataExecutionMode;
}

export interface IAxataSynchronizationManualDocumentItemApiDto {
  documentSerie?: string | null;
  documentOrderNo?: number | null;
  documentNo?: number | null;
  documentDate?: string | null;
}

export interface IAxataSynchronizationManualDocumentBatchRequestApiDto {
  warehouseNo?: number | null;
  continueOnError: boolean;
  documents: IAxataSynchronizationManualDocumentItemApiDto[];
}

export interface IAxataSynchronizationManualDocumentBatchExecuteRequestApiDto
  extends IAxataSynchronizationManualDocumentBatchRequestApiDto {
  executionMode: IAxataExecutionMode;
}

export interface IAxataSynchronizationManualDocumentBatchFailureApiDto {
  documentReference: string;
  errorMessage: string;
}

export interface IAxataSynchronizationManualDocumentBatchApiDto {
  taskCode: string;
  taskName: string;
  flow: string;
  executionMode: IAxataExecutionMode | string;
  warehouseNo: number | null;
  generatedAtUtc: string | null;
  requestedDocumentCount: number;
  succeededDocumentCount: number;
  failedDocumentCount: number;
  documents: IAxataSynchronizationManualDocumentApiDto[];
  failures: IAxataSynchronizationManualDocumentBatchFailureApiDto[];
  notes: string[];
}

export interface IAxataSynchronizationManualDispatchApiDto {
  taskCode: string;
  taskName: string;
  flow: string;
  warehouseNo: number | null;
  documentReference: string;
  operationName: string;
  endpointUrl: string;
  dispatchedAtUtc: string | null;
  isSuccess: boolean;
  serviceState: number | null;
  serviceMessage: string;
  payloadJson: string;
  requestPayloadJson: string;
  responsePayloadJson: string;
  notes: string[];
}

export interface IAxataSynchronizationManualDispatchBatchApiDto {
  taskCode: string;
  taskName: string;
  flow: string;
  warehouseNo: number | null;
  dispatchedAtUtc: string | null;
  requestedDocumentCount: number;
  succeededDocumentCount: number;
  failedDocumentCount: number;
  documents: IAxataSynchronizationManualDispatchApiDto[];
  failures: IAxataSynchronizationManualDocumentBatchFailureApiDto[];
  notes: string[];
}

export interface IAxataManualIncomingBatchFailureResponseApiDto {
  reference: string;
  errorMessage: string;
}

export interface IAxataOutboundDeliveryImportPreviewQueryApiDto {
  take?: number | null;
}

export interface IAxataOutboundDeliveryQueuePreviewHttpRequestApiDto {
  movementType?: string | null;
  take?: number | null;
}

export interface IAxataOutboundDeliveriesByDateHttpRequestApiDto {
  date: string;
}

export interface IAxataOutboundDeliveryImportExecuteRequestApiDto {
  take?: number | null;
  continueOnError: boolean;
  acknowledge: boolean;
  dateMode?: string | null;
  movementDate?: string | null;
  documentDate?: string | null;
}

export interface IAxataOutboundDeliveryDocumentImportExecuteRequestApiDto {
  status?: string | null;
  acknowledge: boolean;
  dateMode?: string | null;
  movementDate?: string | null;
  documentDate?: string | null;
  axataSequenceNo?: number | null;
}

export interface IAxataOutboundDeliveryImportPreviewApiDto {
  movementType: string;
  pendingStatus: string;
  generatedAtUtc: string | null;
  totalFetchedDocumentCount: number;
  returnedDocumentCount: number;
  totalLineCount: number;
  totalQuantity: number;
  documents: IAxataOutboundDeliveryImportDocumentApiDto[];
  notes: string[];
}

export interface IAxataOutboundDeliveryImportExecuteApiDto {
  movementType: string;
  pendingStatus: string;
  generatedAtUtc: string | null;
  requestedDocumentCount: number;
  succeededDocumentCount: number;
  failedDocumentCount: number;
  skippedDocumentCount: number;
  createdMovementLineCount: number;
  createdMovementQuantity: number;
  results: IAxataOutboundDeliveryImportResultApiDto[];
  failures: IAxataOutboundDeliveryImportFailureApiDto[];
  notes: string[];
}

export interface IAxataOutboundDeliveryQueuePreviewApiDto {
  movementType: string;
  pendingStatus: string;
  generatedAtUtc: string | null;
  totalFetchedDocumentCount: number;
  returnedDocumentCount: number;
  totalLineCount: number;
  totalQuantity: number;
  documents: IAxataOutboundDeliveryQueueDocumentApiDto[];
  notes: string[];
}

export interface IAxataOutboundDeliveryQueueDocumentApiDto {
  axataSequenceNo: number;
  axataDeliveryNo: string;
  documentSerie: string;
  documentOrderNo: number | null;
  movementType: string;
  status: string;
  sourceWarehouseNo: number;
  targetWarehouseNo: number;
  axataDate: string | null;
  lineCount: number;
  quantity: number;
  hasLiveImport: boolean;
  currentHandling: string;
  warning: string | null;
}

export interface IAxataOutboundDeliveriesByDateApiDto {
  date: string;
  axataDateNumber: number;
  generatedAtUtc: string;
  totalDocumentCount: number;
  totalLineCount: number;
  totalQuantity: number;
  items: IAxataOutboundDeliveryByDateItemApiDto[];
}

export interface IAxataOutboundDeliveryByDateItemApiDto {
  axataSequenceNo: number;
  axataDeliveryNo: string;
  documentSerie: string;
  documentOrderNo: number | null;
  status: string;
  movementType: string | null;
  sourceWarehouseCode: string | null;
  targetWarehouseCode: string | null;
  axataDate: string | null;
  transferDate: string | null;
  lineCount: number;
  quantity: number;
  vehiclePlate: string | null;
  driverName: string | null;
}

export interface IAxataOutboundDeliveryImportDocumentApiDto {
  axataSequenceNo: number;
  axataDeliveryNo: string;
  documentSerie: string;
  documentOrderNo: number;
  movementType: string;
  status: string;
  sourceWarehouseNo: number;
  targetWarehouseNo: number;
  axataDate: string | null;
  axataLineCount: number;
  axataQuantity: number;
  mikroOrderLineCount: number;
  mikroOrderQuantity: number;
  mikroDeliveredQuantity: number;
  existingLinkedMovementLineCount: number;
  canImport: boolean;
  warning: string | null;
  mikroCheckState: string;
  allowedAction: string;
}

export interface IAxataOutboundDeliveryImportResultApiDto {
  axataSequenceNo: number;
  axataDeliveryNo: string;
  documentSerie: string;
  documentOrderNo: number;
  movementSerie: string;
  movementOrderNo: number;
  createdMovementLineCount: number;
  createdMovementQuantity: number;
  acknowledged: boolean;
  message: string;
  axataDate?: string | null;
  movementDate?: string | null;
  documentDate?: string | null;
  movementDocumentNo?: string | null;
}

export interface IAxataOutboundDeliveryImportFailureApiDto {
  axataSequenceNo: number | null;
  axataDeliveryNo: string | null;
  errorMessage: string;
}

export interface IAxataOutboundDeliveryLineRequestApiDto {
  lineNo: number;
  stockCode: string;
  quantity: number;
  unitPrice?: number | null;
  unitPointer: number;
  description?: string | null;
  partyCode?: string | null;
  lotNo?: number | null;
  projectCode?: string | null;
  customerResponsibilityCenter?: string | null;
  productResponsibilityCenter?: string | null;
  warehouseOrderLineGuid?: string | null;
}

export interface IAxataOutboundDeliveryRequestApiDto {
  sourceWarehouseNo: number;
  targetWarehouseNo: number;
  transitWarehouseNo?: number | null;
  movementDate: string;
  documentDate: string;
  documentNo?: string | null;
  axataDeliveryNo?: string | null;
  movementCode?: string | null;
  description?: string | null;
  lines: IAxataOutboundDeliveryLineRequestApiDto[];
}

export interface IAxataOutboundDeliveryBatchRequestApiDto {
  continueOnError: boolean;
  items: IAxataOutboundDeliveryRequestApiDto[];
}

export interface IAxataInboundAtfCompanyReceivingLineRequestApiDto {
  lineNo: number;
  stockCode: string;
  quantity: number;
  unitPrice?: number | null;
  unitPointer: number;
  lastConsumingDate?: string | null;
  orderGuid?: string | null;
  description?: string | null;
  partyCode?: string | null;
  lotNo?: number | null;
  projectCode?: string | null;
  customerResponsibilityCenter?: string | null;
  productResponsibilityCenter?: string | null;
}

export interface IAxataInboundAtfCompanyReceivingRequestApiDto {
  warehouseNo: number;
  customerCode: string;
  movementDate: string;
  documentDate: string;
  documentSerie: string;
  documentOrderNo: number;
  axataOrderNo?: string | null;
  invoiceNo?: string | null;
  deliverer?: string | null;
  receiver?: string | null;
  description?: string | null;
  allowOrderOverReceiving?: boolean;
  lines: IAxataInboundAtfCompanyReceivingLineRequestApiDto[];
}

export interface IAxataInboundAtfCompanyReceivingBatchRequestApiDto {
  continueOnError: boolean;
  items: IAxataInboundAtfCompanyReceivingRequestApiDto[];
}

export interface IAxataManualIncomingCompanyReceivingBatchRequestApiDto {
  continueOnError: boolean;
  items: IFurpaCreateCompanyReceiptRequestApiDto[];
}

export interface IAxataManualIncomingCompanyReceivingBatchResponseApiDto {
  requestedCount: number;
  succeededCount: number;
  failedCount: number;
  results: IFurpaCreateCompanyReceiptResponseApiDto[];
  failures: IAxataManualIncomingBatchFailureResponseApiDto[];
}

export interface IAxataManualIncomingInventoryCountBatchRequestApiDto {
  continueOnError: boolean;
  items: IFurpaCreateInventoryCountRequestApiDto[];
}

export interface IAxataManualIncomingInventoryCountBatchResponseApiDto {
  requestedCount: number;
  succeededCount: number;
  failedCount: number;
  results: IFurpaCreateInventoryCountResponseApiDto[];
  failures: IAxataManualIncomingBatchFailureResponseApiDto[];
}

export interface IAxataManualIncomingWarehouseReceivingBatchItemRequestApiDto {
  documentSerie: string;
  documentOrderNo: number;
  allowDiscrepancy: boolean;
  lines: IFurpaAcceptWarehouseReceivingRequestApiDto['lines'];
}

export interface IAxataManualIncomingWarehouseReceivingBatchRequestApiDto {
  continueOnError: boolean;
  items: IAxataManualIncomingWarehouseReceivingBatchItemRequestApiDto[];
}

export interface IAxataManualIncomingWarehouseReceivingBatchResponseApiDto {
  requestedCount: number;
  succeededCount: number;
  failedCount: number;
  results: IFurpaAcceptWarehouseReceivingResponseApiDto[];
  failures: IAxataManualIncomingBatchFailureResponseApiDto[];
}

export interface IAxataManualOutboundDeliveryBatchResponseApiDto {
  requestedCount: number;
  succeededCount: number;
  failedCount: number;
  results: IFurpaCreateInterWarehouseShipmentResponseApiDto[];
  failures: IAxataManualIncomingBatchFailureResponseApiDto[];
}

export interface IAxataInboundAtfCompanyReceivingBatchResponseApiDto {
  requestedCount: number;
  succeededCount: number;
  failedCount: number;
  results: IFurpaCreateCompanyReceiptResponseApiDto[];
  failures: IAxataManualIncomingBatchFailureResponseApiDto[];
}

export interface IUyumsoftOperationParameterApiDto {
  name: string;
  value: string | null;
}

export interface IUyumsoftOperationRequestApiDto {
  parameters?: IUyumsoftOperationParameterApiDto[];
}

export interface IUyumsoftOperationParameterDefinitionApiDto {
  name: string;
  type: string;
  isArray: boolean;
  isRequired: boolean;
  description: string | null;
  allowedValues: string[];
}

export interface IUyumsoftOperationDefinitionApiDto {
  operationName: string;
  groupName: string;
  soapAction: string;
  requestHint: string;
  parameters: IUyumsoftOperationParameterDefinitionApiDto[];
}

export interface IUyumsoftConnectedServiceOverviewApiDto {
  serviceKey: string;
  serviceName: string;
  endpointUrl: string;
  wsdlUrl: string;
  contractName: string;
  supportedGetOperations: IUyumsoftOperationDefinitionApiDto[];
}

export interface IUyumsoftResponseNodeApiDto {
  name: string;
  value: string | null;
  attributes: Record<string, string | null>;
  children: IUyumsoftResponseNodeApiDto[];
}

export interface IUyumsoftInvoiceListApiDto {
  pageIndex: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  items: IUyumsoftInvoiceListItemApiDto[];
}

export interface IUyumsoftInvoiceListItemApiDto {
  invoiceUuid: string | null;
  invoiceNumber: string | null;
  direction: string;
  pdfFilePath: string | null;
  localDocumentId: string | null;
  scenario: string | null;
  scenarioCode: number | null;
  type: string;
  typeCode: number;
  targetTcknVkn: string | null;
  targetTitle: string | null;
  envelopeIdentifier: string | null;
  status: string;
  statusCode: number;
  envelopeStatus: string;
  envelopeStatusCode: number;
  message: string | null;
  createDateUtc: string;
  executionDate: string | null;
  payableAmount: number;
  taxTotal: number;
  taxExclusiveAmount: number;
  documentCurrencyCode: string | null;
  exchangeRate: number;
  vat1: number;
  vat8: number;
  vat10: number;
  vat18: number;
  vat20: number;
  vat0TaxableAmount: number;
  vat1TaxableAmount: number;
  vat8TaxableAmount: number;
  vat10TaxableAmount: number;
  vat18TaxableAmount: number;
  vat20TaxableAmount: number;
  orderDocumentId: string | null;
  isArchived: boolean;
  invoiceTipType: string;
  invoiceTipTypeCode: number;
  isNew: boolean | null;
  isSeen: boolean | null;
}

export interface IUyumsoftOperationResponseApiDto {
  serviceKey: string;
  serviceName: string;
  operationName: string;
  resultElementName: string;
  isSucceeded: boolean;
  message: string | null;
  scalarValue: string | null;
  resultAttributes: Record<string, string | null>;
  nodes: IUyumsoftResponseNodeApiDto[];
  invoiceList: IUyumsoftInvoiceListApiDto | null;
  responsePayloadJson: string;
}

export type IAxataManualIncomingCompanyReceivingRequestApiDto =
  IFurpaCreateCompanyReceiptRequestApiDto;
export type IAxataManualIncomingCompanyReceivingResponseApiDto =
  IFurpaCreateCompanyReceiptResponseApiDto;
export type IAxataManualIncomingInventoryCountRequestApiDto =
  IFurpaCreateInventoryCountRequestApiDto;
export type IAxataManualIncomingInventoryCountResponseApiDto =
  IFurpaCreateInventoryCountResponseApiDto;
export type IAxataManualIncomingWarehouseReceivingListItemApiDto =
  IFurpaWarehouseReceiptListItemApiDto;
export type IAxataManualIncomingWarehouseReceivingDetailApiDto =
  IFurpaWarehouseReceiptDetailApiDto;
export type IAxataManualIncomingWarehouseReceivingAcceptRequestApiDto =
  IFurpaAcceptWarehouseReceivingRequestApiDto;
export type IAxataManualIncomingWarehouseReceivingAcceptResponseApiDto =
  IFurpaAcceptWarehouseReceivingResponseApiDto;
export type IAxataOutboundDeliveryResponseApiDto =
  IFurpaCreateInterWarehouseShipmentResponseApiDto;
export type IAxataInboundAtfCompanyReceivingResponseApiDto =
  IFurpaCreateCompanyReceiptResponseApiDto;

export interface IPosAccountingDateRangeHttpRequestApiDto {
  startDate?: string | null;
  endDate?: string | null;
  warehouseNo?: number | null;
  onlyPending: boolean;
}

export interface IImportZReportsHttpRequestApiDto {
  warehouseNo?: number | null;
  businessDate?: string | null;
  reportPath?: string | null;
  importMode?: string | null;
  sourceCode?: string | null;
  overwriteExisting: boolean;
}

export interface IImportPosDocumentsHttpRequestApiDto {
  warehouseNo?: number | null;
  businessDate?: string | null;
  dateToGet?: string | null;
  includePreviouslyImported: boolean;
  overwriteExisting: boolean;
}

export interface IPosAccountingTransferHttpRequestApiDto {
  warehouseNo?: number | null;
  documentIds?: ReadonlyArray<number>;
  totalIds?: ReadonlyArray<number>;
  invoiceIds?: ReadonlyArray<number>;
  expenseIds?: ReadonlyArray<number>;
  continueOnError: boolean;
}

export interface IPosAccountingDeleteHttpRequestApiDto {
  warehouseNo?: number | null;
  documentIds?: ReadonlyArray<number>;
  totalIds?: ReadonlyArray<number>;
  invoiceIds?: ReadonlyArray<number>;
  expenseIds?: ReadonlyArray<number>;
}

export interface IUpdatePosAccountingDocumentHttpRequestApiDto {
  documentNo?: string | null;
  customerTaxNo?: string | null;
  paymentType?: string | null;
  branchNo?: number | null;
  description?: string | null;
}

export interface ICashRegisterBranchMappingListHttpRequestApiDto {
  branchNo?: number | null;
  cashRegisterNo?: string | null;
}

export interface ICashRegisterBranchMappingHttpRequestApiDto {
  cashRegisterNo: string;
  branchNo?: number | null;
  branchName?: string | null;
  description?: string | null;
}

export interface IPosAccountingOverviewApiDto {
  [key: string]: unknown;
}

export interface IZReportListItemApiDto {
  totalId: number;
  billNo?: string | null;
  zNo?: string | null;
  cashRegisterNo?: string | null;
  branchName?: string | null;
  date?: string | null;
  cashPaymentTotal?: number | null;
  creditCardPaymentTotal?: number | null;
  greatTotal?: number | null;
  isSent: boolean;
}

export interface IZReportDetailApiDto {
  header?: Record<string, unknown> | null;
  details?: ReadonlyArray<Record<string, unknown>>;
  bankDetails?: ReadonlyArray<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface IBranchInvoiceListItemApiDto {
  invoiceId: number;
  invoiceGuid?: string | null;
  branchNo?: number | null;
  branchName?: string | null;
  documentNo?: string | null;
  customerTaxNo?: string | null;
  customerName?: string | null;
  invoiceDate?: string | null;
  paymentType?: string | null;
  invoiceTotal?: number | null;
  isSent: boolean;
}

export interface IBranchInvoiceDetailApiDto {
  header?: Record<string, unknown> | null;
  lines?: ReadonlyArray<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface IExpenseNoteListItemApiDto {
  expenseId: number;
  expenseGuid?: string | null;
  documentNo?: string | null;
  branchNo?: number | null;
  branchName?: string | null;
  expenseDate?: string | null;
  paymentType?: string | null;
  expenseTotal?: number | null;
  isSent: boolean;
}

export interface IExpenseNoteDetailApiDto {
  header?: Record<string, unknown> | null;
  lines?: ReadonlyArray<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface ICashRegisterBranchMappingApiDto {
  id: number;
  cashRegisterNo: string;
  branchNo?: number | null;
  branchName?: string | null;
  description?: string | null;
}

export interface IPosAccountingOperationResultApiDto {
  documentId?: number | null;
  sourceGuid?: string | null;
  success: boolean;
  message?: string | null;
}

export interface IPosAccountingImportResultApiDto {
  documentKind: string;
  businessDate: string;
  importedCount: number;
  skippedCount: number;
  errorCount: number;
  results: ReadonlyArray<IPosAccountingOperationResultApiDto>;
}

export interface IPosAccountingBatchResultApiDto {
  documentKind: string;
  requestedCount: number;
  successCount: number;
  errorCount: number;
  results: ReadonlyArray<IPosAccountingOperationResultApiDto>;
}

export type IPosAccountingModuleActionScaffoldResponseApiDto =
  IModuleActionScaffoldResponseApiDto;

export interface ITrendyolGoConnectionStatusApiDto {
  managementStorageEnabled?: boolean;
  storageModeWarning?: string | null;
  executionMode?: 'DurableQueue' | 'Direct';
  enabled?: boolean;
  configured?: boolean;
  isConnected?: boolean;
  environment?: string | null;
  baseUrl?: string | null;
  supplierId?: number | null;
  storeCount?: number | null;
  message?: string | null;
  [key: string]: unknown;
}

export interface ITrendyolGoStoreMappingApiDto {
  storeId: number;
  warehouseNo: number;
  storeName: string;
}

export interface ITrendyolGoRuntimeSettingsApiDto {
  priceListNo: number;
  paymentPlanNo: number;
  stockReserveQuantity: number;
  branchPosPriceSyncEnabled: boolean;
  useStockSummaryTable?: boolean;
  defaultBrandId: number;
  defaultCategoryId: number;
  source: string;
  updatedBy?: string | null;
  updatedAtUtc?: string | null;
}

export interface ITrendyolGoRuntimeSettingsUpdateApiDto {
  priceListNo: number;
  paymentPlanNo: number;
  stockReserveQuantity: number;
  branchPosPriceSyncEnabled: boolean;
  useStockSummaryTable: boolean;
}

export interface ITrendyolGoStoreSettingApiDto {
  storeId: number;
  warehouseNo: number;
  storeName: string;
  stockReserveQuantity?: number | null;
  isActive: boolean;
  source: string;
  updatedBy?: string | null;
  updatedAtUtc?: string | null;
}

export interface ITrendyolGoStoreSettingUpdateApiDto {
  storeId: number;
  warehouseNo: number;
  storeName: string;
  stockReserveQuantity?: number | null;
  isActive: boolean;
}

export interface ITrendyolGoCategoryApiDto {
  categoryId: number;
  name: string;
  parentCategoryId?: number | null;
  path: string;
  isLeaf: boolean;
  isActive: boolean;
  syncedAtUtc: string;
}

export interface ITrendyolGoCategorySyncResultApiDto {
  readCount: number;
  activeCount: number;
  syncedAtUtc: string;
}

export interface ITrendyolGoCategoryMappingApiDto {
  id: string;
  mikroCategoryCode: string;
  mikroMainGroupCode?: string | null;
  categoryId: number;
  categoryName?: string | null;
  categoryPath?: string | null;
  isActive: boolean;
  updatedBy: string;
  updatedAtUtc: string;
}

export interface ITrendyolGoCategoryMappingUpdateApiDto {
  id?: string | null;
  mikroCategoryCode: string;
  mikroMainGroupCode?: string | null;
  categoryId: number;
}

export interface ITrendyolGoBrandMappingApiDto {
  id: string;
  mikroBrandCode: string;
  trendyolBrandId: number;
  trendyolBrandName: string;
  isActive: boolean;
  updatedBy: string;
  updatedAtUtc: string;
}

export interface ITrendyolGoBrandMappingUpdateApiDto {
  id?: string | null;
  mikroBrandCode: string;
  trendyolBrandId: number;
  trendyolBrandName?: string | null;
}

export interface ITrendyolGoProductCategoryOverrideApiDto {
  id: string;
  stockCode: string;
  categoryId: number;
  categoryName?: string | null;
  categoryPath?: string | null;
  isActive: boolean;
  updatedBy: string;
  updatedAtUtc: string;
}

export interface ITrendyolGoProductCategoryOverrideUpdateApiDto {
  id?: string | null;
  stockCode: string;
  categoryId: number;
}

export interface ITrendyolGoProductCategoryOverridesUpdateApiDto {
  stockCodes: string[];
  categoryId: number;
}

export interface ITrendyolGoProductBrandOverrideApiDto {
  id: string;
  stockCode: string;
  trendyolBrandId: number;
  trendyolBrandName: string;
  isActive: boolean;
  updatedBy: string;
  updatedAtUtc: string;
}

export interface ITrendyolGoProductBrandOverridesUpdateApiDto {
  stockCodes: string[];
  trendyolBrandId: number;
  trendyolBrandName?: string | null;
}

export interface ITrendyolGoBarcodeProductInfoApiDto {
  barcode: string;
  stockCode: string;
  productName: string;
}

export interface ITrendyolGoBranchPosSyncTaskApiDto {
  id: string;
  storeId: number;
  warehouseNo: number;
  storeName: string;
  status: string;
  attemptCount: number;
  nextAttemptAtUtc: string;
  itemCount: number;
  blockedItemCount: number;
  lastError?: string | null;
  createdAtUtc: string;
  completedAtUtc?: string | null;
}

export interface ITrendyolGoAdministrationOverviewApiDto {
  managementStorageEnabled?: boolean;
  runtimeSettings: ITrendyolGoRuntimeSettingsApiDto;
  stores: ITrendyolGoStoreSettingApiDto[];
  categories: ITrendyolGoCategoryApiDto[];
  categoryMappings: ITrendyolGoCategoryMappingApiDto[];
  brandMappings: ITrendyolGoBrandMappingApiDto[];
  productOverrides: ITrendyolGoProductCategoryOverrideApiDto[];
  branchPosSyncTasks: ITrendyolGoBranchPosSyncTaskApiDto[];
  activeCategoryCount: number;
  activeLeafCategoryCount: number;
  productBrandOverrides?: ITrendyolGoProductBrandOverrideApiDto[] | null;
}

export interface ITrendyolGoOrdersQueryApiDto {
  storeId?: number | null;
  startDate?: number | null;
  endDate?: number | null;
  page?: number | null;
  size?: number | null;
  status?: readonly string[];
  sortDirection?: 'ASC' | 'DESC' | null;
}

export type ITrendyolGoJsonApiDto = Record<string, unknown> | readonly unknown[];

export interface ITrendyolGoInvoiceRequestApiDto {
  invoiceAmount: number;
  bagCount: number;
  receiptLink?: string | null;
  invoiceTaxAmount?: number | null;
}

export interface ITrendyolGoBrandsQueryApiDto {
  page?: number | null;
  size?: number | null;
  name?: string | null;
}

export interface ITrendyolGoProductsQueryApiDto {
  storeId: number;
  listType?: string | null;
  barcode?: string | null;
  stockCode?: string | null;
  startDate?: number | null;
  endDate?: number | null;
  brandIds?: readonly number[];
  page?: number | null;
  size?: number | null;
}

export interface ITrendyolGoClaimsQueryApiDto {
  claimItemStatus?: string | null;
  startDate?: number | null;
  endDate?: number | null;
  page?: number | null;
  size?: number | null;
}

export interface ITrendyolGoBatchItemsRequestApiDto {
  items: readonly Record<string, unknown>[];
}

export interface ITrendyolGoInvoiceLinkRequestApiDto {
  invoiceLink: string;
  shipmentPackageId: number;
}

export interface ITrendyolGoPriceStockPreviewItemApiDto {
  barcode: string;
  stockCode: string | null;
  productName: string | null;
  trendyolPrice: number | null;
  trendyolQuantity: number | null;
  mikroPrice: number | null;
  mikroQuantity: number | null;
  warehouseQuantity: number | null;
  stockReserveQuantity: number;
  status: 'Ready' | 'Skipped' | 'Unchanged';
  reason: string | null;
}

export interface ITrendyolGoPriceStockPreviewApiDto {
  storeId: number;
  warehouseNo: number;
  storeName: string;
  stockReserveQuantity: number;
  totalPages: number | null;
  totalElements: number;
  previewHash: string;
  readyCount: number;
  unchangedCount: number;
  skippedCount: number;
  view: 'actionable' | 'issues' | 'all';
  visibleCount: number;
  snapshotStatus: 'Preparing' | 'Ready' | 'Refreshing' | 'Failed';
  isStale: boolean;
  generatedAtUtc: string | null;
  refreshStartedAtUtc: string | null;
  refreshCompletedAtUtc: string | null;
  refreshError: string | null;
  items: ITrendyolGoPriceStockPreviewItemApiDto[];
}

export interface ITrendyolGoPriceStockRefreshStatusApiDto {
  storeId: number;
  snapshotStatus: 'Preparing' | 'Ready' | 'Refreshing' | 'Failed';
  message?: string | null;
}

export interface ITrendyolGoPriceStockDispatchHttpRequestApiDto {
  storeId: number;
  previewHash: string;
  mode?: 'selected' | 'changed' | 'all-existing' | null;
  sendAll?: boolean;
  barcodes: string[];
}

export interface ITrendyolGoBranchConnectionResult {
  warehouseNo: number;
  branchName: string;
  branchHost?: string | null;
  pingStatus: string;
  pingMs?: number | null;
  posHost?: string | null;
  posPort: number;
  posSource: 'Branch' | 'Warehouse' | 'Shared';
  tcpStatus: string;
  tcpMs?: number | null;
  checkedAtUtc: string;
}

export interface ITrendyolGoDirectOutcome {
  success: boolean;
  confirmedCount: number;
  rejectedCount: number;
  unconfirmedCount: number;
  posRequiredCount: number;
  posWrittenCount: number;
  posError?: string | null;
  packages: readonly {
    batchRequestId: string;
    kind: string;
    confirmedCount: number;
    rejectedCount: number;
    unconfirmedCount: number;
    error?: string | null;
  }[];
}

export interface ITrendyolGoPriceStockDispatchApiDto {
  directOutcome?: ITrendyolGoDirectOutcome | null;
  upstreamResponses?: readonly Record<string, unknown>[] | null;
  [key: string]: unknown;
}

export interface ITrendyolGoDirectPriceStockItemApiDto {
  barcode: string;
  stockCode: string;
  productName: string;
  sellingPrice: number;
  quantity: number;
  warehouseQuantity: number;
  stockReserveQuantity: number;
  priceChangedFlag: boolean;
  priceLastUpDate?: string | null;
  warehouseNo: number;
  unitPointer: number;
  unitName?: string;
  salesBlocked?: number;
  orderBlocked?: number;
  goodsAcceptanceBlocked?: number;
  warehouseLastUpDate?: string | null;
}

export interface ITrendyolGoDirectPriceStockPreviewApiDto {
  storeId: number;
  warehouseNo: number;
  storeName: string;
  stockReserveQuantity: number;
  mode: string;
  sinceDate?: string | null;
  totalCount: number;
  items: ITrendyolGoDirectPriceStockItemApiDto[];
  useStockSummaryTable?: boolean;
}

export interface ITrendyolGoDirectPriceStockDispatchHttpRequestApiDto {
  storeIds?: number[];
  allStores?: boolean;
  mode?: 'all' | 'changed';
  sinceDate?: string | null;
  onlyFlaggedChanged?: boolean | null;
  search?: string | null;
  barcodes?: string[];
  autoCreateMissingCatalog?: boolean;
  syncWebProductStocks?: boolean;
  syncWebProductPrices?: boolean;
  enforceBulkStoreEligibility?: boolean;
}

export interface ITrendyolGoDirectStoreDispatchResultApiDto {
  storeId: number;
  warehouseNo: number;
  storeName: string;
  itemCount: number;
  batchCount: number;
  success: boolean;
  errorMessage?: string | null;
  batchRequestIds: string[];
  catalogCreatedCount?: number;
  catalogBatchRequestIds?: string[];
  followUpTaskIds?: string[];
  workflowStatus?: 'PriceStockQueued' | 'CatalogAndPriceStockQueued' | 'StockOnlyQueued' | 'PriceStockAndStockSyncQueued' | 'Failed' | string;
  stockSyncItemCount?: number;
  stockSyncBatchCount?: number;
  directOutcome?: ITrendyolGoDirectOutcome | null;
}

export interface ITrendyolGoDirectPriceStockDispatchResultApiDto {
  targetStoresCount: number;
  totalItemsDispatched: number;
  totalCatalogCreated?: number;
  totalStockSyncItems?: number;
  storeResults: ITrendyolGoDirectStoreDispatchResultApiDto[];
}

export interface ITrendyolGoCatalogPreviewItemApiDto {
  stockCode: string | null;
  productName: string | null;
  barcode: string | null;
  mikroBrandCode: string | null;
  mikroBrandName?: string | null;
  trendyolBrandId: number | null;
  mikroCategoryCode: string | null;
  mikroCategoryName?: string | null;
  mikroMainGroupCode?: string | null;
  trendyolCategoryId: number | null;
  categoryMappingSource?: string | null;
  vatRate: number | null;
  mikroPrice: number | null;
  status: 'Existing' | 'Ready' | 'MappingRequired' | 'Skipped' | string | null;
  reason: string | null;
}

export interface ITrendyolGoCatalogPreviewApiDto {
  storeId: number;
  warehouseNo: number;
  storeName: string | null;
  previewHash: string | null;
  totalCount: number;
  existingCount: number;
  readyCount: number;
  mappingRequiredCount: number;
  skippedCount: number;
  view: 'actionable' | 'issues' | 'all' | string | null;
  visibleCount: number;
  items: ITrendyolGoCatalogPreviewItemApiDto[] | null;
  snapshotStatus?: 'Preparing' | 'Ready' | 'Failed' | string;
  refreshError?: string | null;
  existingStockCodeCount?: number;
  snapshotGeneratedAtUtc?: string | null;
}

export interface ITrendyolGoCatalogDispatchHttpRequestApiDto {
  storeId: number;
  previewHash: string;
  sendAll: boolean;
  barcodes: string[];
}

export interface ITrendyolGoCatalogDispatchApiDto {
  storeId: number;
  warehouseNo: number;
  sentCount: number;
  batchCount: number;
  nextStep: string | null;
  upstreamResponses?: readonly Record<string, unknown>[] | null;
}

export interface ITrendyolGoAutoCreateCatalogHttpRequestApiDto {
  storeId: number;
  barcodes: string[];
}

export interface ITrendyolGoCatalogAutoCreateResultApiDto {
  createdCount: number;
  batchRequestIds: string[];
  errorMessage?: string | null;
  batchSubmissions?: ITrendyolGoCatalogBatchSubmissionApiDto[] | null;
}

export interface ITrendyolGoCatalogBatchSubmissionApiDto {
  batchRequestId: string;
  barcodes: string[];
}

export interface ITrendyolGoBatchWorkflowApiDto {
  id: string;
  kind: 'PriceStock' | 'CatalogThenPriceStock' | string;
  batchRequestId: string;
  storeId: number;
  warehouseNo: number;
  status: 'Pending' | 'Processing' | 'Succeeded' | 'Failed' | string;
  attemptCount: number;
  nextAttemptAtUtc: string;
  lastError?: string | null;
  resultSummary?: string | null;
  createdAtUtc: string;
  completedAtUtc?: string | null;
  succeededItemCount?: number | null;
  failedItemCount?: number | null;
  alternateBarcodeRecoveredCount?: number | null;
  catalogCreatedCount?: number | null;
  reporting?: ITrendyolGoBatchReportingApiDto | null;
  issues?: ITrendyolGoWorkflowIssueApiDto[] | null;
}

export interface ITrendyolGoWorkflowIssueApiDto {
  source?: 'trendyol' | 'furpa' | 'connection' | 'unknown';
  productHint?: string | null;
  code: string;
  title: string;
  cause: string;
  impact: string;
  recommendedAction: string;
  affectedItemCount: number;
  action?: string | null;
  rawMessage?: string | null;
  rawMessages?: string[] | null;
  countIsExact?: boolean;
}

export interface ITrendyolGoBatchReportingApiDto {
  itemCount: number;
  succeededItemCount: number | null;
  failedItemCount: number | null;
  pendingItemCount: number | null;
  source: string;
  groups: ITrendyolGoWorkflowIssueApiDto[];
}

export interface ITrendyolGoWorkflowStatusApiDto {
  batchWorkflows: ITrendyolGoBatchWorkflowApiDto[];
  branchPosSyncTasks: ITrendyolGoBranchPosSyncTaskApiDto[];
  branchPosPriceSyncEnabled?: boolean | null;
}

export interface ITrendyolGoMikroLookupItemApiDto {
  code: string;
  name: string;
  productCount: number;
}

export interface ITrendyolGoMikroCatalogLookupsApiDto {
  brands: ITrendyolGoMikroLookupItemApiDto[];
  categories: ITrendyolGoMikroLookupItemApiDto[];
  mainGroups: ITrendyolGoMikroLookupItemApiDto[];
}

export interface ITrendyolGoMikroProductInfoApiDto {
  stockCode: string;
  productName: string;
  barcode?: string | null;
  mikroBrandCode?: string | null;
  mikroBrandName?: string | null;
  mikroCategoryCode?: string | null;
  mikroCategoryName?: string | null;
}
