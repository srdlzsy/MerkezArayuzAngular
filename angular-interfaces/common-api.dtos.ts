export interface IProblemDetailsApiDto {
  status: number;
  title: string;
  detail?: string | null;
  instance?: string | null;
  [key: string]: unknown;
}

export interface IFurpaServiceInfoApiDto {
  service: string;
  architecture: string;
  authDatabase: string;
  businessDatabase: string;
  swagger: string;
  status: string;
}

export interface IModuleActionScaffoldResponseApiDto {
  moduleCode: string;
  moduleName: string;
  menuCode: string;
  menuName: string;
  actionCode: string;
  actionName: string;
  httpMethod: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  permissionCode: string;
  route: string;
  resourceId?: string | null;
  isImplemented: boolean;
  message: string;
}

export type IFurpaEDespatchDocumentType = 1 | 2 | 3 | 4;

export type IOfflineOperationStatusApiDto =
  | 'Processing'
  | 'Completed'
  | 'Failed'
  | 'Cancelled';

export type ISafeWriteRecoveryStateApiDto =
  | 'Checking'
  | 'ExactMatch'
  | 'NotStarted'
  | 'Missing'
  | 'Incomplete'
  | 'Mismatch'
  | 'RequestChanged'
  | 'Unknown'
  | 'Cancelled';

export type ISafeWriteRecommendedActionApiDto =
  | 'Completed'
  | 'WaitAndCheck'
  | 'RetrySameRequest'
  | 'RecheckExisting'
  | 'EditAndRetry'
  | 'RefreshList'
  | 'RefineFilters'
  | 'ReviewVatReport'
  | 'RestoreOriginalRequest'
  | 'NeedsReview'
  | 'ClearCancelled';

export interface IOfflineOperationResponseApiDto<T = unknown> {
  clientRequestId: string;
  operationCode: string;
  status: IOfflineOperationStatusApiDto | string;
  createdAtUtc: string | null;
  completedAtUtc: string | null;
  errorMessage: string | null;
  errorCode: string | null;
  retryable: boolean | null;
  retryAfterSeconds: number | null;
  result: T | null;
  recoveryState: ISafeWriteRecoveryStateApiDto | string | null;
  recommendedAction: ISafeWriteRecommendedActionApiDto | string | null;
}
