import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  B2BAccountLookupDto,
  B2BBulletinDto,
  B2BBulletinListHttpRequest,
  B2BMenuOptionDto,
  B2BUserDetailDto,
  B2BUserDto,
  B2BUserListHttpRequest,
  CreateB2BUserHttpRequest,
  ResetB2BUserPasswordHttpRequest,
  DatabaseMonitoringIncidentDto,
  DatabaseMonitoringSnapshotDto,
  DatabaseRollbackStatusDto,
  DatabaseSessionTerminationDto,
  BranchDetailDto,
  BranchSettingsLookupsDto,
  CashierDto,
  CashierPasswordDto,
  CashierPasswordMutationDto,
  CashRegisterMessageStatusDto,
  CashRegisterDefinitionIssueDto,
  CashRegisterResponse,
  CashRegisterSettingsLookupsDto,
  CashRegisterTerminalDto,
  CashRegisterTerminalLocationDto,
  CashRegistryDto,
  CreateBranchSettingsHttpRequest,
  CreateCashierHttpRequest,
  CreateCashRegisterHttpRequest,
  CreateCashRegisterTerminalHttpRequest,
  MoveCashRegisterTerminalGroupHttpRequest,
  RenameCashRegisterTerminalGroupHttpRequest,
  UpdateCashRegisterTypeHttpRequest,
  CreateDeviceHttpRequest,
  DeviceDto,
  DeviceStatusDto,
  DeviceTypeDto,
  DespatchDriverDto,
  DespatchDriverListHttpRequest,
  SaveDespatchDriverHttpRequest,
  SaveB2BBulletinHttpRequest,
  SafeWriteMonitoringItemDto,
  SafeWriteMonitoringListHttpRequest,
  SafeWriteReviewAuditDto,
  SafeWriteReviewHttpRequest,
  SafeWriteReviewResultDto,
  MonitoringOverviewDto,
  TerminalInstallationDto,
  TerminalInstallationListHttpRequest,
  TerminalInstallationSummaryDto,
  TerminateDatabaseSessionHttpRequest,
  UpdateBranchSettingsHttpRequest,
  UpdateB2BUserHttpRequest,
  UpdateCashierHttpRequest,
  WorkerMonitoringSnapshotDto,
  YeniKasaAppSettingsDto,
  UpdateYeniKasaAppSettingsRequest,
  YeniKasaPaymentMethodDto,
  YeniKasaPaymentMethodLookupsDto,
  UpdateYeniKasaPaymentMethodRequest,
  UpdatePaymentMethodsOrderRequest,
  YeniKasaRolePermissionMatrixDto,
  UpdateRolePermissionsRequest,
  BulkRolePermissionUpdateItem,
  BulkUpdateRolePermissionsRequest,
  YeniKasaDisplaySettingsDto,
  UpdateYeniKasaDisplaySettingsRequest,
  YeniKasaDisplayContentDto,
  CreateYeniKasaDisplayContentRequest,
  YeniKasaFastAccessCategoryDto,
  CreateFastAccessCategoryRequest,
  UpdateFastAccessCategoryRequest,
  YeniKasaFastAccessItemDto,
  CreateFastAccessItemRequest,
  TestFtpConnectionRequest,
  TestFtpConnectionResultDto,
  SyncPushResultDto,
  CopyRolePermissionsRequest,
  CopyRolePermissionsResultDto,
  DisplayContentOrderUpdateItem,
  UpdateDisplayContentsOrderRequest,
  YeniKasaStockLookupDto,
  ApiRuntimeSettingSectionDto,
  ApiRuntimeSettingUpdateRequest,
  ApiRuntimeSettingResetRequest,
  ApiRuntimeSettingAuditDto,
} from '@interfaces';

import { BaseApiService } from '../base-api.service';

@Injectable({
  providedIn: 'root',
})
export class AyarIslemleriService extends BaseApiService {
  getApiRuntimeSettings(): Observable<ApiRuntimeSettingSectionDto[]> {
    return this.get<ApiRuntimeSettingSectionDto[]>('ayar-islemleri/api-ayarlari');
  }

  getApiRuntimeSetting(sectionName: string): Observable<ApiRuntimeSettingSectionDto> {
    return this.get<ApiRuntimeSettingSectionDto>(
      `ayar-islemleri/api-ayarlari/bolumler/${encodeURIComponent(sectionName)}`,
    );
  }

  updateApiRuntimeSetting(
    sectionName: string,
    request: ApiRuntimeSettingUpdateRequest,
  ): Observable<ApiRuntimeSettingSectionDto> {
    return this.put<ApiRuntimeSettingSectionDto, ApiRuntimeSettingUpdateRequest>(
      `ayar-islemleri/api-ayarlari/bolumler/${encodeURIComponent(sectionName)}`,
      request,
    );
  }

  resetApiRuntimeSetting(
    sectionName: string,
    request: ApiRuntimeSettingResetRequest,
  ): Observable<ApiRuntimeSettingSectionDto> {
    return this.post<ApiRuntimeSettingSectionDto, ApiRuntimeSettingResetRequest>(
      `ayar-islemleri/api-ayarlari/bolumler/${encodeURIComponent(sectionName)}/varsayilana-don`,
      request,
    );
  }

  getApiRuntimeSettingHistory(
    sectionName: string,
    take = 50,
  ): Observable<ApiRuntimeSettingAuditDto[]> {
    return this.getWithQuery<ApiRuntimeSettingAuditDto[]>(
      `ayar-islemleri/api-ayarlari/bolumler/${encodeURIComponent(sectionName)}/gecmis`,
      { take },
    );
  }

  getDeviceTypes(): Observable<DeviceTypeDto[]> {
    return this.get<DeviceTypeDto[]>('ayar-islemleri/cihazlar/tipler');
  }

  getDevices(branchNo?: number | null): Observable<DeviceDto[]> {
    return this.getWithQuery<DeviceDto[]>('ayar-islemleri/cihazlar', {
      branchNo: branchNo ?? undefined,
    });
  }

  getDeviceStatuses(branchNo?: number | null): Observable<DeviceStatusDto[]> {
    return this.getWithQuery<DeviceStatusDto[]>('ayar-islemleri/cihazlar/durum', {
      branchNo: branchNo ?? undefined,
    });
  }

  getBranchDeviceStatuses(branchNo: number): Observable<DeviceStatusDto[]> {
    return this.get<DeviceStatusDto[]>(`ayar-islemleri/cihazlar/subeler/${branchNo}/durum`);
  }

  createDevice(request: CreateDeviceHttpRequest): Observable<DeviceDto> {
    return this.post<DeviceDto, CreateDeviceHttpRequest>('ayar-islemleri/cihazlar', request);
  }

  deleteDevice(id: number): Observable<void> {
    return this.delete<void>(`ayar-islemleri/cihazlar/${id}`);
  }

  getBranchSettings(): Observable<BranchDetailDto[]> {
    return this.get<BranchDetailDto[]>('ayar-islemleri/sube-ayarlari');
  }

  getBranchSettingsLookups(): Observable<BranchSettingsLookupsDto> {
    return this.get<BranchSettingsLookupsDto>('ayar-islemleri/sube-ayarlari/secenekler');
  }

  getBranchSetting(branchNo: number): Observable<BranchDetailDto> {
    return this.get<BranchDetailDto>(`ayar-islemleri/sube-ayarlari/${branchNo}`);
  }

  getBranchCashRegistries(branchNo: number): Observable<CashRegistryDto[]> {
    return this.get<CashRegistryDto[]>(`ayar-islemleri/sube-ayarlari/${branchNo}/kasalar`);
  }

  createBranchSettings(request: CreateBranchSettingsHttpRequest): Observable<BranchDetailDto> {
    return this.post<BranchDetailDto, CreateBranchSettingsHttpRequest>(
      'ayar-islemleri/sube-ayarlari',
      request,
    );
  }

  updateBranchSettings(
    branchNo: number,
    request: UpdateBranchSettingsHttpRequest,
  ): Observable<BranchDetailDto> {
    return this.put<BranchDetailDto, UpdateBranchSettingsHttpRequest>(
      `ayar-islemleri/sube-ayarlari/${branchNo}`,
      request,
    );
  }

  getCashRegisterTerminals(
    cashNo: number,
    branchNo: number,
  ): Observable<CashRegisterTerminalDto[]> {
    return this.getWithQuery<CashRegisterTerminalDto[]>(
      `ayar-islemleri/kasa-pos-terminalleri/kasalar/${cashNo}/terminaller`,
      { branchNo },
    );
  }

  getCashRegisterTerminalLocations(
    terminalNo?: string | null,
    branchNo?: number | null,
  ): Observable<CashRegisterTerminalLocationDto[]> {
    return this.getWithQuery<CashRegisterTerminalLocationDto[]>(
      'ayar-islemleri/kasa-pos-terminalleri/terminaller/konum',
      { terminalNo: terminalNo?.trim() || null, branchNo },
    );
  }

  getCashRegisterDefinitionIssues(
    branchNo?: number | null,
  ): Observable<CashRegisterDefinitionIssueDto[]> {
    return this.getWithQuery<CashRegisterDefinitionIssueDto[]>(
      'ayar-islemleri/kasa-pos-terminalleri/tanim-sorunlari',
      { branchNo: branchNo ?? null },
    );
  }

  getCashRegisterSettingsLookups(): Observable<CashRegisterSettingsLookupsDto> {
    return this.get<CashRegisterSettingsLookupsDto>(
      'ayar-islemleri/kasa-pos-terminalleri/secenekler',
    );
  }

  getCurrentBranchMessageStatuses(): Observable<CashRegisterMessageStatusDto[]> {
    return this.get<CashRegisterMessageStatusDto[]>(
      'ayar-islemleri/kasa-pos-terminalleri/mevcut-sube/mesaj-durumlari',
    );
  }

  getBranchMessageStatuses(branchNo: number): Observable<CashRegisterMessageStatusDto[]> {
    return this.get<CashRegisterMessageStatusDto[]>(
      `ayar-islemleri/kasa-pos-terminalleri/subeler/${branchNo}/mesaj-durumlari`,
    );
  }

  getDatabaseMonitoringSnapshot(): Observable<DatabaseMonitoringSnapshotDto> {
    return this.get<DatabaseMonitoringSnapshotDto>('ayar-islemleri/veritabani-izleme/anlik');
  }

  getDatabaseMonitoringOverview(): Observable<MonitoringOverviewDto> {
    return this.get<MonitoringOverviewDto>('ayar-islemleri/veritabani-izleme/genel-bakis');
  }

  getWorkerMonitoringSnapshot(): Observable<WorkerMonitoringSnapshotDto> {
    return this.get<WorkerMonitoringSnapshotDto>('ayar-islemleri/veritabani-izleme/workerlar');
  }

  getDatabaseMonitoringIncidents(take = 100): Observable<DatabaseMonitoringIncidentDto[]> {
    return this.getWithQuery<DatabaseMonitoringIncidentDto[]>(
      'ayar-islemleri/veritabani-izleme/olaylar',
      { take },
    );
  }

  getSafeWriteMonitoringItems(
    request: SafeWriteMonitoringListHttpRequest = {},
  ): Observable<SafeWriteMonitoringItemDto[]> {
    return this.getWithQuery<SafeWriteMonitoringItemDto[]>(
      'ayar-islemleri/veritabani-izleme/guvenli-yazmalar',
      {
        searchText: request.searchText?.trim() || undefined,
        status: request.status?.trim() || undefined,
        operationCode: request.operationCode?.trim() || undefined,
        warehouseNo: request.warehouseNo ?? undefined,
        retryable: request.retryable ?? undefined,
        includeCompleted: request.includeCompleted ?? false,
        createdFromUtc: request.createdFromUtc ?? undefined,
        createdToUtc: request.createdToUtc ?? undefined,
        take: request.take ?? 100,
      },
    );
  }

  getSafeWriteReviewHistory(id: string): Observable<SafeWriteReviewAuditDto[]> {
    return this.get<SafeWriteReviewAuditDto[]>(
      `ayar-islemleri/veritabani-izleme/guvenli-yazmalar/${encodeURIComponent(id)}/inceleme-gecmisi`,
    );
  }

  recheckSafeWrite(
    id: string,
    request: SafeWriteReviewHttpRequest,
  ): Observable<SafeWriteReviewResultDto> {
    return this.post<SafeWriteReviewResultDto, SafeWriteReviewHttpRequest>(
      `ayar-islemleri/veritabani-izleme/guvenli-yazmalar/${encodeURIComponent(id)}/yeniden-dogrula`,
      request,
    );
  }

  reopenSafeWrite(
    id: string,
    request: SafeWriteReviewHttpRequest,
  ): Observable<SafeWriteReviewResultDto> {
    return this.post<SafeWriteReviewResultDto, SafeWriteReviewHttpRequest>(
      `ayar-islemleri/veritabani-izleme/guvenli-yazmalar/${encodeURIComponent(id)}/tekrar-ac`,
      request,
    );
  }

  cancelSafeWrite(
    id: string,
    request: SafeWriteReviewHttpRequest,
  ): Observable<SafeWriteReviewResultDto> {
    return this.post<SafeWriteReviewResultDto, SafeWriteReviewHttpRequest>(
      `ayar-islemleri/veritabani-izleme/guvenli-yazmalar/${encodeURIComponent(id)}/iptal`,
      request,
    );
  }

  getDatabaseSessionTerminationAudits(take = 100): Observable<DatabaseSessionTerminationDto[]> {
    return this.getWithQuery<DatabaseSessionTerminationDto[]>(
      'ayar-islemleri/veritabani-izleme/oturum-sonlandirma-gecmisi',
      { take },
    );
  }

  terminateDatabaseSession(
    sessionId: number,
    request: TerminateDatabaseSessionHttpRequest,
  ): Observable<DatabaseSessionTerminationDto> {
    return this.post<DatabaseSessionTerminationDto, TerminateDatabaseSessionHttpRequest>(
      `ayar-islemleri/veritabani-izleme/oturumlar/${sessionId}/sonlandir`,
      request,
    );
  }

  getDatabaseSessionRollbackStatus(sessionId: number): Observable<DatabaseRollbackStatusDto> {
    return this.get<DatabaseRollbackStatusDto>(
      `ayar-islemleri/veritabani-izleme/oturumlar/${sessionId}/rollback-durumu`,
    );
  }

  getTerminalInstallationSummary(
    warehouseNo?: number | null,
  ): Observable<TerminalInstallationSummaryDto> {
    return this.getWithQuery<TerminalInstallationSummaryDto>(
      'ayar-islemleri/terminal-cihazlari/ozet',
      { warehouseNo: warehouseNo ?? undefined },
    );
  }

  getTerminalInstallations(
    request: TerminalInstallationListHttpRequest = {},
  ): Observable<TerminalInstallationDto[]> {
    return this.getWithQuery<TerminalInstallationDto[]>('ayar-islemleri/terminal-cihazlari', {
      warehouseNo: request.warehouseNo ?? undefined,
      search: request.search?.trim() || undefined,
      appVersion: request.appVersion?.trim() || undefined,
      isCurrentVersion: request.isCurrentVersion ?? undefined,
      activeWithinDays: request.activeWithinDays ?? undefined,
      availableStorageBelowBytes: request.availableStorageBelowBytes ?? undefined,
      attention: request.attention ?? undefined,
      take: request.take ?? 100,
    });
  }

  getTerminalInstallation(id: string): Observable<TerminalInstallationDto> {
    return this.get<TerminalInstallationDto>(
      `ayar-islemleri/terminal-cihazlari/${encodeURIComponent(id)}`,
    );
  }

  createCashRegister(request: CreateCashRegisterHttpRequest): Observable<CashRegisterResponse> {
    return this.post<CashRegisterResponse, CreateCashRegisterHttpRequest>(
      'ayar-islemleri/kasa-pos-terminalleri',
      request,
    );
  }

  createCashRegisterTerminal(
    branchNo: number,
    cashNo: number,
    request: CreateCashRegisterTerminalHttpRequest,
  ): Observable<CashRegisterTerminalDto> {
    return this.post<CashRegisterTerminalDto, CreateCashRegisterTerminalHttpRequest>(
      `ayar-islemleri/kasa-pos-terminalleri/subeler/${branchNo}/kasalar/${cashNo}/terminaller`,
      request,
    );
  }

  updateCashRegisterTerminal(
    branchNo: number,
    cashNo: number,
    terminalId: number,
    request: CreateCashRegisterTerminalHttpRequest,
  ): Observable<CashRegisterTerminalDto> {
    return this.put<CashRegisterTerminalDto, CreateCashRegisterTerminalHttpRequest>(
      `ayar-islemleri/kasa-pos-terminalleri/subeler/${branchNo}/kasalar/${cashNo}/terminaller/${terminalId}`,
      request,
    );
  }

  moveCashRegisterTerminalGroup(
    sourceBranchNo: number,
    sourceCashNo: number,
    terminalNo: string,
    request: MoveCashRegisterTerminalGroupHttpRequest,
  ): Observable<CashRegisterTerminalDto[]> {
    return this.put<CashRegisterTerminalDto[], MoveCashRegisterTerminalGroupHttpRequest>(
      `ayar-islemleri/kasa-pos-terminalleri/subeler/${sourceBranchNo}/kasalar/${sourceCashNo}/terminal-gruplari/${encodeURIComponent(terminalNo)}/tasi`,
      request,
    );
  }

  renameCashRegisterTerminalGroup(
    branchNo: number,
    cashNo: number,
    terminalNo: string,
    request: RenameCashRegisterTerminalGroupHttpRequest,
  ): Observable<CashRegisterTerminalDto[]> {
    return this.put<CashRegisterTerminalDto[], RenameCashRegisterTerminalGroupHttpRequest>(
      `ayar-islemleri/kasa-pos-terminalleri/subeler/${branchNo}/kasalar/${cashNo}/terminal-gruplari/${encodeURIComponent(terminalNo)}/yeniden-adlandir`,
      request,
    );
  }

  updateCashRegisterType(
    branchNo: number,
    cashNo: number,
    request: UpdateCashRegisterTypeHttpRequest,
  ): Observable<CashRegistryDto> {
    return this.put<CashRegistryDto, UpdateCashRegisterTypeHttpRequest>(
      `ayar-islemleri/kasa-pos-terminalleri/subeler/${branchNo}/kasalar/${cashNo}/tip`,
      request,
    );
  }

  deleteBranchCashRegister(branchNo: number, cashNo: number): Observable<void> {
    return this.delete<void>(
      `ayar-islemleri/kasa-pos-terminalleri/subeler/${branchNo}/kasalar/${cashNo}`,
    );
  }

  deleteBranchTerminal(branchNo: number, cashNo: number, terminalId: number): Observable<void> {
    return this.delete<void>(
      `ayar-islemleri/kasa-pos-terminalleri/subeler/${branchNo}/kasalar/${cashNo}/terminaller/${terminalId}`,
    );
  }

  getCashiers(): Observable<CashierDto[]> {
    return this.get<CashierDto[]>('ayar-islemleri/kasiyerler');
  }

  getCashierPassword(cashierCode: number): Observable<CashierPasswordDto> {
    return this.get<CashierPasswordDto>(`ayar-islemleri/kasiyerler/${cashierCode}/sifre`);
  }

  createCashier(request: CreateCashierHttpRequest): Observable<CashierPasswordMutationDto> {
    return this.post<CashierPasswordMutationDto, CreateCashierHttpRequest>(
      'ayar-islemleri/kasiyerler',
      request,
    );
  }

  updateCashier(cashierCode: number, request: UpdateCashierHttpRequest): Observable<CashierDto> {
    return this.put<CashierDto, UpdateCashierHttpRequest>(
      `ayar-islemleri/kasiyerler/${cashierCode}`,
      request,
    );
  }

  resetCashierPassword(cashierCode: number): Observable<CashierPasswordMutationDto> {
    return this.post<CashierPasswordMutationDto, null>(
      `ayar-islemleri/kasiyerler/${cashierCode}/sifre-sifirla`,
      null,
    );
  }

  getDespatchDrivers(request: DespatchDriverListHttpRequest = {}): Observable<DespatchDriverDto[]> {
    return this.getWithQuery<DespatchDriverDto[]>('ayar-islemleri/soforler', request);
  }

  getDespatchDriver(id: string): Observable<DespatchDriverDto> {
    return this.get<DespatchDriverDto>(`ayar-islemleri/soforler/${encodeURIComponent(id)}`);
  }

  createDespatchDriver(request: SaveDespatchDriverHttpRequest): Observable<DespatchDriverDto> {
    return this.post<DespatchDriverDto, SaveDespatchDriverHttpRequest>(
      'ayar-islemleri/soforler',
      request,
    );
  }

  updateDespatchDriver(
    id: string,
    request: SaveDespatchDriverHttpRequest,
  ): Observable<DespatchDriverDto> {
    return this.put<DespatchDriverDto, SaveDespatchDriverHttpRequest>(
      `ayar-islemleri/soforler/${encodeURIComponent(id)}`,
      request,
    );
  }

  deleteDespatchDriver(id: string): Observable<void> {
    return this.delete<void>(`ayar-islemleri/soforler/${encodeURIComponent(id)}`);
  }

  getB2BBulletins(request: B2BBulletinListHttpRequest = {}): Observable<B2BBulletinDto[]> {
    return this.getWithQuery<B2BBulletinDto[]>('ayar-islemleri/b2b-ayarlari/bultenler', {
      search: request.search?.trim() || undefined,
      take: request.take ?? 100,
    });
  }

  createB2BBulletin(request: SaveB2BBulletinHttpRequest): Observable<B2BBulletinDto> {
    return this.post<B2BBulletinDto, SaveB2BBulletinHttpRequest>(
      'ayar-islemleri/b2b-ayarlari/bultenler',
      request,
    );
  }

  updateB2BBulletin(id: number, request: SaveB2BBulletinHttpRequest): Observable<B2BBulletinDto> {
    return this.put<B2BBulletinDto, SaveB2BBulletinHttpRequest>(
      `ayar-islemleri/b2b-ayarlari/bultenler/${id}`,
      request,
    );
  }

  deleteB2BBulletin(id: number): Observable<void> {
    return this.delete<void>(`ayar-islemleri/b2b-ayarlari/bultenler/${id}`);
  }

  getB2BUsers(request: B2BUserListHttpRequest = {}): Observable<B2BUserDto[]> {
    return this.getWithQuery<B2BUserDto[]>('ayar-islemleri/b2b-ayarlari/kullanicilar', {
      search: request.search?.trim() || undefined,
      includeInactive: request.includeInactive ?? false,
      take: request.take ?? 100,
    });
  }

  getB2BUser(userId: string): Observable<B2BUserDetailDto> {
    return this.get<B2BUserDetailDto>(
      `ayar-islemleri/b2b-ayarlari/kullanicilar/${encodeURIComponent(userId)}`,
    );
  }

  createB2BUser(request: CreateB2BUserHttpRequest): Observable<B2BUserDetailDto> {
    return this.post<B2BUserDetailDto, CreateB2BUserHttpRequest>(
      'ayar-islemleri/b2b-ayarlari/kullanicilar',
      request,
    );
  }

  updateB2BUser(userId: string, request: UpdateB2BUserHttpRequest): Observable<B2BUserDetailDto> {
    return this.put<B2BUserDetailDto, UpdateB2BUserHttpRequest>(
      `ayar-islemleri/b2b-ayarlari/kullanicilar/${encodeURIComponent(userId)}`,
      request,
    );
  }

  resetB2BUserPassword(
    userId: string,
    request: ResetB2BUserPasswordHttpRequest,
  ): Observable<void> {
    return this.post<void, ResetB2BUserPasswordHttpRequest>(
      `ayar-islemleri/b2b-ayarlari/kullanicilar/${encodeURIComponent(userId)}/sifre-sifirla`,
      request,
    );
  }

  getB2BMenus(): Observable<B2BMenuOptionDto[]> {
    return this.get<B2BMenuOptionDto[]>('ayar-islemleri/b2b-ayarlari/menuler');
  }

  searchB2BAccounts(search?: string, take = 20): Observable<B2BAccountLookupDto[]> {
    return this.getWithQuery<B2BAccountLookupDto[]>('ayar-islemleri/b2b-ayarlari/cariler', {
      search: search?.trim() || undefined,
      take,
    });
  }

  // Yeni Kasa Yönetimi - Genel Ayarlar
  getYeniKasaAppSettings(): Observable<YeniKasaAppSettingsDto | null> {
    return this.get<YeniKasaAppSettingsDto | null>('ayar-islemleri/yeni-kasa-yonetimi/genel-ayarlar');
  }

  updateYeniKasaAppSettings(request: UpdateYeniKasaAppSettingsRequest): Observable<void> {
    return this.put<void, UpdateYeniKasaAppSettingsRequest>('ayar-islemleri/yeni-kasa-yonetimi/genel-ayarlar', request);
  }

  testYeniKasaFtpConnection(request: TestFtpConnectionRequest): Observable<TestFtpConnectionResultDto> {
    return this.post<TestFtpConnectionResultDto, TestFtpConnectionRequest>('ayar-islemleri/yeni-kasa-yonetimi/genel-ayarlar/test-ftp', request);
  }

  triggerYeniKasaSyncPush(): Observable<SyncPushResultDto> {
    return this.post<SyncPushResultDto, void>('ayar-islemleri/yeni-kasa-yonetimi/sync-push', undefined as unknown as void);
  }

  // Yeni Kasa Yönetimi - Ödeme Yöntemleri
  getYeniKasaPaymentMethods(): Observable<YeniKasaPaymentMethodDto[]> {
    return this.get<YeniKasaPaymentMethodDto[]>('ayar-islemleri/yeni-kasa-yonetimi/odeme-yontemleri');
  }

  getYeniKasaPaymentMethodLookups(): Observable<YeniKasaPaymentMethodLookupsDto> {
    return this.get<YeniKasaPaymentMethodLookupsDto>('ayar-islemleri/yeni-kasa-yonetimi/odeme-yontemleri/lookups');
  }

  updateYeniKasaPaymentMethod(request: UpdateYeniKasaPaymentMethodRequest): Observable<void> {
    return this.put<void, UpdateYeniKasaPaymentMethodRequest>('ayar-islemleri/yeni-kasa-yonetimi/odeme-yontemleri', request);
  }

  updateYeniKasaPaymentMethodsOrder(request: UpdatePaymentMethodsOrderRequest): Observable<void> {
    return this.put<void, UpdatePaymentMethodsOrderRequest>('ayar-islemleri/yeni-kasa-yonetimi/odeme-yontemleri/siralama', request);
  }

  // Yeni Kasa Yönetimi - Yetki Matrisi
  getYeniKasaRolePermissionMatrix(): Observable<YeniKasaRolePermissionMatrixDto> {
    return this.get<YeniKasaRolePermissionMatrixDto>('ayar-islemleri/yeni-kasa-yonetimi/yetki-matrisi');
  }

  updateYeniKasaRolePermissions(request: UpdateRolePermissionsRequest): Observable<void> {
    return this.put<void, UpdateRolePermissionsRequest>('ayar-islemleri/yeni-kasa-yonetimi/yetki-matrisi', request);
  }

  bulkUpdateYeniKasaRolePermissions(request: BulkUpdateRolePermissionsRequest): Observable<void> {
    return this.put<void, BulkUpdateRolePermissionsRequest>('ayar-islemleri/yeni-kasa-yonetimi/yetki-matrisi/toplu', request);
  }

  copyYeniKasaRolePermissions(request: CopyRolePermissionsRequest): Observable<CopyRolePermissionsResultDto> {
    return this.post<CopyRolePermissionsResultDto, CopyRolePermissionsRequest>('ayar-islemleri/yeni-kasa-yonetimi/yetki-matrisi/kopyala', request);
  }

  // Yeni Kasa Yönetimi - Müşteri Ekranı
  getYeniKasaDisplaySettings(): Observable<YeniKasaDisplaySettingsDto[]> {
    return this.get<YeniKasaDisplaySettingsDto[]>('ayar-islemleri/yeni-kasa-yonetimi/musteri-ekrani/ayarlar');
  }

  updateYeniKasaDisplaySettings(request: UpdateYeniKasaDisplaySettingsRequest): Observable<void> {
    return this.put<void, UpdateYeniKasaDisplaySettingsRequest>('ayar-islemleri/yeni-kasa-yonetimi/musteri-ekrani/ayarlar', request);
  }

  getYeniKasaDisplayContents(pageType?: string): Observable<YeniKasaDisplayContentDto[]> {
    return this.getWithQuery<YeniKasaDisplayContentDto[]>('ayar-islemleri/yeni-kasa-yonetimi/musteri-ekrani/icerikler', {
      pageType: pageType || undefined,
    });
  }

  createYeniKasaDisplayContent(request: CreateYeniKasaDisplayContentRequest): Observable<YeniKasaDisplayContentDto> {
    return this.post<YeniKasaDisplayContentDto, CreateYeniKasaDisplayContentRequest>('ayar-islemleri/yeni-kasa-yonetimi/musteri-ekrani/icerikler', request);
  }

  updateYeniKasaDisplayContentsOrder(request: UpdateDisplayContentsOrderRequest): Observable<void> {
    return this.put<void, UpdateDisplayContentsOrderRequest>('ayar-islemleri/yeni-kasa-yonetimi/musteri-ekrani/siralama', request);
  }

  deleteYeniKasaDisplayContent(id: number): Observable<void> {
    return this.delete<void>(`ayar-islemleri/yeni-kasa-yonetimi/musteri-ekrani/icerikler/${id}`);
  }

  // Yeni Kasa Yönetimi - Hızlı Tuş Grupları & Ürünler
  getYeniKasaFastAccessCategories(): Observable<YeniKasaFastAccessCategoryDto[]> {
    return this.get<YeniKasaFastAccessCategoryDto[]>('ayar-islemleri/yeni-kasa-yonetimi/hizli-tus/kategoriler');
  }

  createYeniKasaFastAccessCategory(request: CreateFastAccessCategoryRequest): Observable<YeniKasaFastAccessCategoryDto> {
    return this.post<YeniKasaFastAccessCategoryDto, CreateFastAccessCategoryRequest>('ayar-islemleri/yeni-kasa-yonetimi/hizli-tus/kategoriler', request);
  }

  updateYeniKasaFastAccessCategory(request: UpdateFastAccessCategoryRequest): Observable<void> {
    return this.put<void, UpdateFastAccessCategoryRequest>('ayar-islemleri/yeni-kasa-yonetimi/hizli-tus/kategoriler', request);
  }

  deleteYeniKasaFastAccessCategory(id: number): Observable<void> {
    return this.delete<void>(`ayar-islemleri/yeni-kasa-yonetimi/hizli-tus/kategoriler/${id}`);
  }

  getYeniKasaFastAccessItems(categoryKey: string): Observable<YeniKasaFastAccessItemDto[]> {
    return this.get<YeniKasaFastAccessItemDto[]>(`ayar-islemleri/yeni-kasa-yonetimi/hizli-tus/urunler/${encodeURIComponent(categoryKey)}`);
  }

  createYeniKasaFastAccessItem(request: CreateFastAccessItemRequest): Observable<YeniKasaFastAccessItemDto> {
    return this.post<YeniKasaFastAccessItemDto, CreateFastAccessItemRequest>('ayar-islemleri/yeni-kasa-yonetimi/hizli-tus/urunler', request);
  }

  deleteYeniKasaFastAccessItem(id: number): Observable<void> {
    return this.delete<void>(`ayar-islemleri/yeni-kasa-yonetimi/hizli-tus/urunler/${id}`);
  }

  searchYeniKasaStocks(query: string, take: number = 20): Observable<YeniKasaStockLookupDto[]> {
    return this.getWithQuery<YeniKasaStockLookupDto[]>('ayar-islemleri/yeni-kasa-yonetimi/stok-ara', {
      q: query.trim(),
      take
    });
  }
}
