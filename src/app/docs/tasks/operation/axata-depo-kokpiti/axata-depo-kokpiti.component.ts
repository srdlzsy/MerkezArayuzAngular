import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, finalize, forkJoin, map, Observable, of } from 'rxjs';
import type {
  IAxataOutboundDeliveryImportDocumentApiDto,
  IAxataSynchronizationManualDocumentCandidateItemApiDto
} from '@interfaces';
import {
  AxataCapacity,
  AxataDocumentTrace,
  AxataFillRate,
  AxataPickingPerformance,
  AxataWarehouseDocumentList,
  AxataWarehouseDocumentListItem,
  AxataWarehouseOperationsApiService,
  AxataWarehouseOverview
} from '../../../../core/api/module-services/axata-depo-operasyonlari.service';
import type {
  AxataOutboundDeliveryImportExecuteDto,
  AxataOutboundDeliveryImportPreviewDto,
  AxataSynchronizationManualDocumentCandidatesDto
} from '../../../../core/api/module-services/entegrasyon-islemleri.service';
import { EntegrasyonIslemleriService } from '../../../../core/api/module-services/entegrasyon-islemleri.service';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { currentUserHasPermission, normalizePermissionCode } from '../../core/admin-warehouse.helpers';
import { AxataReadRequests } from './axata-read-requests';

type CockpitTab = 'actions' | 'documents' | 'overview' | 'trace' | 'performance' | 'fillrate' | 'capacity';
type AxataOrderTaskCode = 'issued-warehouse-order-sync' | 'received-company-order-sync';
type ActionOrderCandidate = IAxataSynchronizationManualDocumentCandidateItemApiDto & {
  taskCode: AxataOrderTaskCode;
  typeLabel: string;
};
type DispatchBatchResult = {
  succeededDocumentCount: number;
  failedDocumentCount: number;
  failures?: Array<{ documentReference: string; errorMessage: string }>;
};
type DispatchGroupOutcome = {
  taskCode: AxataOrderTaskCode;
  items: ActionOrderCandidate[];
  result: DispatchBatchResult | null;
  error: unknown | null;
};
type ActionSourceResult<T> = {
  data: T | null;
  warning: string | null;
};
type DeliveryImportOutcome = {
  success: boolean;
  reference: string;
  message?: string;
  error?: unknown;
};

@Component({
  selector: 'app-axata-depo-kokpiti',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './axata-depo-kokpiti.component.html',
  styleUrl: './axata-depo-kokpiti.component.scss'
})
export class AxataDepoKokpitiComponent implements OnInit, OnDestroy {
  private readonly api = inject(AxataWarehouseOperationsApiService);
  private readonly integrationApi = inject(EntegrasyonIslemleriService);
  private readonly auth = inject(AuthService);
  private readonly reads = new AxataReadRequests();
  private actionWarnings: Record<'orders' | 'deliveries', string[]> = { orders: [], deliveries: [] };
  readonly canReadIntegration = computed(() => this.hasIntegrationPermission('detail'));
  readonly canTransfer = computed(() => this.hasIntegrationPermission('create'));

  activeTab: CockpitTab = 'actions';
  searchTerm = '';
  actionSearchTerm = '';
  actionDate = this.today();
  selectedDate = this.today();
  documentStartDate = this.today();
  documentEndDate = this.today();
  documentType = 'all';
  documentStatus = 'all';
  documentSearchTerm = '';
  documentSkip = 0;
  reportStartDate = this.relativeDate(6);
  reportEndDate = this.today();

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly overview = signal<AxataWarehouseOverview | null>(null);
  readonly documents = signal<AxataWarehouseDocumentList | null>(null);
  readonly traceResult = signal<AxataDocumentTrace | null>(null);
  readonly performance = signal<AxataPickingPerformance | null>(null);
  readonly fillRate = signal<AxataFillRate | null>(null);
  readonly capacity = signal<AxataCapacity | null>(null);
  readonly actionLoading = signal(false);
  readonly actionMessage = signal<string | null>(null);
  readonly actionListWarning = signal<string | null>(null);
  readonly orderCandidates = signal<ActionOrderCandidate[]>([]);
  readonly deliveryCandidates = signal<IAxataOutboundDeliveryImportDocumentApiDto[]>([]);
  readonly interventionDeliveries = signal<IAxataOutboundDeliveryImportDocumentApiDto[]>([]);
  readonly deliveryImportProgress = signal<{ current: number; total: number; reference: string } | null>(null);
  readonly deliveryImportResults = signal<DeliveryImportOutcome[]>([]);
  readonly selectedOrderReferences = signal<ReadonlySet<string>>(new Set());
  readonly selectedDeliveryReferences = signal<ReadonlySet<string>>(new Set());
  readonly totalOrderQuantity = computed(() =>
    this.orderCandidates().reduce((total, item) => total + (item.totalQuantity || 0), 0)
  );
  readonly selectedOrderQuantity = computed(() => {
    const selected = this.selectedOrderReferences();
    return this.orderCandidates()
      .filter((item) => selected.has(this.orderKey(item)))
      .reduce((total, item) => total + (item.totalQuantity || 0), 0);
  });
  readonly totalDeliveryQuantity = computed(() =>
    this.deliveryCandidates().reduce((total, item) => total + (item.axataQuantity || 0), 0)
  );
  readonly selectedDeliveryQuantity = computed(() => {
    const selected = this.selectedDeliveryReferences();
    return this.deliveryCandidates()
      .filter((item) => selected.has(this.deliveryKey(item)))
      .reduce((total, item) => total + (item.axataQuantity || 0), 0);
  });
  readonly inTransitDocumentCount = computed(() =>
    this.documents()?.items.filter((item) => item.isInTransit).length ?? 0
  );
  filteredOrderCandidates(): ActionOrderCandidate[] {
    const term = this.actionSearchTerm.trim().toLocaleLowerCase('tr-TR');
    if (!term) return this.orderCandidates();
    return this.orderCandidates().filter((item) =>
      `${item.documentReference} ${item.summary}`.toLocaleLowerCase('tr-TR').includes(term)
    );
  }

  filteredDeliveryCandidates(): IAxataOutboundDeliveryImportDocumentApiDto[] {
    const term = this.actionSearchTerm.trim().toLocaleLowerCase('tr-TR');
    if (!term) return this.deliveryCandidates();
    return this.deliveryCandidates().filter((item) =>
      `${item.documentSerie}/${item.documentOrderNo} ${item.axataDeliveryNo}`
        .toLocaleLowerCase('tr-TR')
        .includes(term)
    );
  }

  filteredInterventionDeliveries(): IAxataOutboundDeliveryImportDocumentApiDto[] {
    const term = this.actionSearchTerm.trim().toLocaleLowerCase('tr-TR');
    if (!term) return this.interventionDeliveries();
    return this.interventionDeliveries().filter((item) =>
      `${item.documentSerie}/${item.documentOrderNo} ${item.axataDeliveryNo} ${item.warning ?? ''}`
        .toLocaleLowerCase('tr-TR')
        .includes(term)
    );
  }

  ngOnInit(): void {
    if (this.canReadIntegration()) this.loadActionDesk();
    else { this.activeTab = 'documents'; this.loadDocuments(); }
  }

  ngOnDestroy(): void { this.reads.clear(); }

  private hasIntegrationPermission(action: 'detail' | 'create'): boolean {
    const code = `entegrasyon-islemleri.axata-senkronizasyonu.${action}`;
    const keys = [
      ...this.auth.getTaskPermissionCodes('axata-senkronizasyonu'),
      ...this.auth.getTaskPermissionKeys('axata-senkronizasyonu')
    ].map(normalizePermissionCode);
    return currentUserHasPermission(this.auth.currentUser(), code) ||
      keys.includes(code) || keys.includes(action);
  }

  setTab(tab: CockpitTab): void {
    if (tab === 'actions' && !this.canReadIntegration()) return;
    this.activeTab = tab;
    this.errorMessage.set(null);
    if (tab === 'documents' && !this.documents()) this.loadDocuments();
    if (tab === 'overview' && !this.overview()) this.loadOverview();
    if (tab === 'performance' && !this.performance()) this.loadPerformance();
    if (tab === 'fillrate' && !this.fillRate()) this.loadFillRate();
    if (tab === 'capacity' && !this.capacity()) this.loadCapacity();
  }

  refreshActiveTab(): void {
    if (this.activeTab === 'actions') this.loadActionDesk();
    if (this.activeTab === 'documents') this.loadDocuments(false);
    if (this.activeTab === 'overview') this.loadOverview();
    if (this.activeTab === 'performance') this.loadPerformance();
    if (this.activeTab === 'fillrate') this.loadFillRate();
    if (this.activeTab === 'capacity') this.loadCapacity();
    if (this.activeTab === 'trace' && this.searchTerm.trim()) this.searchTrace();
  }

  loadActionDesk(clearMessage: boolean = true, scope: 'all' | 'orders' | 'deliveries' = 'all'): void {
    if (!this.canReadIntegration() || (this.actionLoading() && !this.reads.busy('actions'))) return;
    if (clearMessage) this.actionMessage.set(null);
    this.reads.run('actions', `${this.actionDate}:${scope}`, () => forkJoin({
      warehouseOrders: scope === 'deliveries' ? of(null) : this.recoverActionSource(
        this.integrationApi.getAxataManualDocumentCandidates('issued-warehouse-order-sync', {
          warehouseNo: 50,
          startDate: this.actionDate,
          endDate: this.actionDate,
          skip: 0,
          take: 500
        }),
        'Depo siparişleri okunamadı'
      ),
      companyOrders: scope === 'deliveries' ? of(null) : this.recoverActionSource(
        this.integrationApi.getAxataManualDocumentCandidates('received-company-order-sync', {
          warehouseNo: 50,
          startDate: this.actionDate,
          endDate: this.actionDate,
          skip: 0,
          take: 500
        }),
        'Firma siparişleri okunamadı'
      ),
      deliveries: scope === 'orders' ? of(null) : this.recoverActionSource(
        this.integrationApi.previewAxataC01OutboundDeliveryImport(200, this.actionDate),
        'AXATA sevkleri okunamadı'
      )
    }), ({ warehouseOrders, companyOrders, deliveries }: {
          warehouseOrders: ActionSourceResult<AxataSynchronizationManualDocumentCandidatesDto> | null;
          companyOrders: ActionSourceResult<AxataSynchronizationManualDocumentCandidatesDto> | null;
          deliveries: ActionSourceResult<AxataOutboundDeliveryImportPreviewDto> | null;
        }) => {
          const warehouseItems = warehouseOrders?.data?.items ?? [];
          const companyItems = companyOrders?.data?.items ?? [];
          if (scope !== 'deliveries') {
          this.orderCandidates.set([
            ...warehouseItems.map((item) => ({
              ...item,
              taskCode: 'issued-warehouse-order-sync' as const,
              typeLabel: 'Depo siparişi'
            })),
            ...companyItems.map((item) => ({
              ...item,
              taskCode: 'received-company-order-sync' as const,
              typeLabel: 'Alınan firma siparişi'
            }))
          ].sort((left, right) => left.documentReference.localeCompare(right.documentReference, 'tr')));
          this.selectedOrderReferences.set(new Set());
          }
          const deliveryItems = deliveries?.data?.documents ?? [];
          if (scope !== 'orders') {
          this.deliveryCandidates.set(deliveryItems.filter((item) =>
            this.isImportDeliveryAction(this.resolveDeliveryAction(item))
          ));
          this.interventionDeliveries.set(deliveryItems.filter((item) => {
            const action = this.resolveDeliveryAction(item);
            return !this.isImportDeliveryAction(action) && action !== 'NoAction';
          }));
          this.selectedDeliveryReferences.set(new Set());
          }
          const hiddenOrderCount =
            (warehouseOrders?.data?.totalRecordCount ?? 0) + (companyOrders?.data?.totalRecordCount ?? 0) -
            (warehouseOrders?.data?.returnedRecordCount ?? 0) - (companyOrders?.data?.returnedRecordCount ?? 0);
          const hiddenDeliveryCount = Math.max(
            0,
            (deliveries?.data?.totalFetchedDocumentCount ?? 0) - (deliveries?.data?.returnedDocumentCount ?? 0)
          );
          if (scope !== 'deliveries') {
            this.actionWarnings.orders = [warehouseOrders?.warning, companyOrders?.warning].filter(
              (warning): warning is string => !!warning
            );
            if (hiddenOrderCount > 0) this.actionWarnings.orders.push(`${hiddenOrderCount} sipariş liste sınırının dışında kaldı.`);
          }
          if (scope !== 'orders') {
            this.actionWarnings.deliveries = deliveries?.warning ? [deliveries.warning] : [];
            if (hiddenDeliveryCount > 0) this.actionWarnings.deliveries.push(`${hiddenDeliveryCount} sevk liste sınırının dışında kaldı.`);
          }
          const warnings = [...this.actionWarnings.orders, ...this.actionWarnings.deliveries];
          this.actionListWarning.set(warnings.length > 0
            ? `${warnings.join(' ')} Gelişmiş AXATA ekranından ayrıntılı kontrol edebilirsiniz.`
            : null);
        }, (error) => this.handleActionError(error),
        () => this.actionLoading.set(this.reads.busy('actions')));
  }

  toggleOrder(item: ActionOrderCandidate): void {
    if (!this.canTransfer() || this.actionLoading()) return;
    this.selectedOrderReferences.update((current) => this.toggleSetValue(current, this.orderKey(item)));
  }

  toggleDelivery(item: IAxataOutboundDeliveryImportDocumentApiDto): void {
    if (!this.canTransfer() || this.actionLoading()) return;
    this.selectedDeliveryReferences.update((current) => this.toggleSetValue(current, this.deliveryKey(item)));
  }

  toggleAllOrders(): void {
    if (!this.canTransfer() || this.actionLoading()) return;
    const visible = this.filteredOrderCandidates();
    const allSelected = visible.length > 0 && visible.every((item) => this.isOrderSelected(item));
    this.selectedOrderReferences.set(allSelected ? new Set() : new Set(visible.map((item) => this.orderKey(item))));
  }

  toggleAllDeliveries(): void {
    if (!this.canTransfer() || this.actionLoading()) return;
    const visible = this.filteredDeliveryCandidates();
    const allSelected = visible.length > 0 && visible.every((item) => this.isDeliverySelected(item));
    this.selectedDeliveryReferences.set(allSelected ? new Set() : new Set(visible.map((item) => this.deliveryKey(item))));
  }

  setActionDatePreset(daysAgo: number): void {
    this.actionDate = this.relativeDate(daysAgo);
    this.loadActionDesk();
  }

  isActionDatePresetActive(daysAgo: number): boolean {
    return this.actionDate === this.relativeDate(daysAgo);
  }

  setDocumentDay(daysAgo: number): void {
    const date = this.relativeDate(daysAgo);
    this.documentStartDate = date;
    this.documentEndDate = date;
    this.loadDocuments();
  }

  isDocumentDayActive(daysAgo: number): boolean {
    const date = this.relativeDate(daysAgo);
    return this.documentStartDate === date && this.documentEndDate === date;
  }

  setDocumentRange(daysAgo: number): void {
    this.documentStartDate = this.relativeDate(daysAgo);
    this.documentEndDate = this.today();
    this.loadDocuments();
  }

  isDocumentRangeActive(daysAgo: number): boolean {
    return (
      this.documentStartDate === this.relativeDate(daysAgo) &&
      this.documentEndDate === this.today()
    );
  }

  setDocumentThisMonth(): void {
    const firstDay = this.firstDayOfMonth();
    this.documentStartDate = firstDay;
    this.documentEndDate = this.today();
    this.loadDocuments();
  }

  isDocumentThisMonthActive(): boolean {
    const today = this.today();
    const firstDay = this.firstDayOfMonth();
    return (
      firstDay !== today &&
      this.documentStartDate === firstDay &&
      this.documentEndDate === today
    );
  }

  setReportPreset(days: number): void {
    this.reportStartDate = this.relativeDate(days);
    this.reportEndDate = this.today();
    if (this.activeTab === 'performance') this.loadPerformance();
    else if (this.activeTab === 'fillrate') this.loadFillRate();
  }

  isReportPresetActive(days: number): boolean {
    return (
      this.reportStartDate === this.relativeDate(days) &&
      this.reportEndDate === this.today()
    );
  }

  setReportThisMonth(): void {
    const firstDay = this.firstDayOfMonth();
    this.reportStartDate = firstDay;
    this.reportEndDate = this.today();
    if (this.activeTab === 'performance') this.loadPerformance();
    else if (this.activeTab === 'fillrate') this.loadFillRate();
  }

  isReportThisMonthActive(): boolean {
    const firstDay = this.firstDayOfMonth();
    return (
      this.reportStartDate === firstDay &&
      this.reportEndDate === this.today()
    );
  }

  private firstDayOfMonth(): string {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1).toLocaleDateString('en-CA');
  }

  getProgressColorClass(rate: number): string {
    if (rate >= 90) return 'progress-success';
    if (rate >= 75) return 'progress-warning';
    return 'progress-danger';
  }

  boundedPercentage(rate: number): number {
    if (!Number.isFinite(rate)) return 0;
    return Math.min(100, Math.max(0, rate));
  }

  isOrderSelected(item: ActionOrderCandidate): boolean {
    return this.selectedOrderReferences().has(this.orderKey(item));
  }

  isDeliverySelected(item: IAxataOutboundDeliveryImportDocumentApiDto): boolean {
    return this.selectedDeliveryReferences().has(this.deliveryKey(item));
  }

  canReconcileDelivery(item: IAxataOutboundDeliveryImportDocumentApiDto): boolean {
    return this.resolveDeliveryAction(item) === 'ReconcileAndAcknowledge';
  }

  deliveryStateLabel(item: IAxataOutboundDeliveryImportDocumentApiDto): string {
    switch (item.mikroCheckState) {
      case 'MikroShipmentExistsPendingAck': return 'Mikro fişi var, AXATA onayı bekliyor';
      case 'OrderMissingReadyForImport': return 'Sipariş silinmiş, güvenli sevk aktarımı hazır';
      case 'ExistingMikroShipmentConflict': return 'Mevcut Mikro sevki AXATA ile uyuşmuyor';
      case 'OrderNotFound': return 'Mikro siparişi bulunamadı';
      case 'OrderLineMismatch': return 'Sipariş satırları eşleşmedi';
      case 'CancelledInAxata': return 'AXATA sevki iptal';
      case 'EmptyAxataDelivery': return 'Teslimat miktarı yok';
      case 'Synchronized': return 'Tamamlandı';
      default: return item.warning || 'Manuel inceleme gerekiyor';
    }
  }

  reconcileDelivery(item: IAxataOutboundDeliveryImportDocumentApiDto): void {
    if (!this.canTransfer() || this.actionLoading() || !this.canReconcileDelivery(item)) return;
    this.actionLoading.set(true);
    this.actionMessage.set(null);
    this.deliveryImportResults.set([]);
    this.importDeliveryQueue([item], 0, []);
  }

  traceDelivery(item: IAxataOutboundDeliveryImportDocumentApiDto): void {
    this.traceOrder(`${item.documentSerie}.${item.documentOrderNo}`);
  }

  dispatchSelectedOrders(): void {
    if (!this.canTransfer() || this.actionLoading()) return;
    const selected = this.orderCandidates().filter((item) => this.isOrderSelected(item));
    if (!selected.length) {
      this.actionMessage.set("AXATA'ya gönderilecek en az bir sipariş seçin.");
      return;
    }

    this.dispatchSelectedOrderGroups(selected);
  }

  private dispatchSelectedOrderGroups(selected: ActionOrderCandidate[]): void {
    this.actionLoading.set(true);
    this.actionMessage.set(null);
    const taskCodes: AxataOrderTaskCode[] = ['issued-warehouse-order-sync', 'received-company-order-sync'];
    const operations = taskCodes
      .map((taskCode) => ({ taskCode, items: selected.filter((item) => item.taskCode === taskCode) }))
      .filter((group) => group.items.length > 0)
      .map((group) => this.integrationApi
        .dispatchAxataManualDocumentBatch(group.taskCode, {
          warehouseNo: 50,
          continueOnError: true,
          documents: group.items.map((item) => ({
            documentSerie: item.documentSerie,
            documentOrderNo: item.documentOrderNo,
            documentNo: item.documentNo,
            documentDate: item.documentDate
          }))
        })
        .pipe(
          map((result: DispatchBatchResult): DispatchGroupOutcome => ({ ...group, result, error: null })),
          catchError((error: unknown) => of({ ...group, result: null, error } as DispatchGroupOutcome))
        ));

    forkJoin(operations)
      .pipe(finalize(() => this.actionLoading.set(this.reads.busy('actions'))))
      .subscribe((results: DispatchGroupOutcome[]) => {
        const succeeded = results.reduce((sum, item) => sum + (item.result?.succeededDocumentCount ?? 0), 0);
        const failed = results.reduce(
          (sum, item) => sum + (item.result?.failedDocumentCount ?? (item.error ? item.items.length : 0)),
          0
        );
        const failureText = results
          .flatMap((item) => item.result?.failures?.map((failure) =>
            `${failure.documentReference}: ${failure.errorMessage}`
          ) ?? (item.error ? [`${item.taskCode}: ${this.extractErrorDetail(item.error)}`] : []))
          .slice(0, 3)
          .join(' | ');
        this.actionMessage.set(
          `${succeeded} sipariş AXATA'ya gönderildi, ${failed} sipariş hata aldı.` +
            (failureText ? ` ${failureText}` : '')
        );
        this.invalidateOperationalReads();
        this.actionLoading.set(false);
        this.loadActionDesk(false, 'orders');
      });
  }

  importSelectedDeliveries(): void {
    if (!this.canTransfer() || this.actionLoading()) return;
    const selected = this.deliveryCandidates().filter((item) => this.isDeliverySelected(item));
    if (!selected.length) {
      this.actionMessage.set('Mikro’ya aktarılacak en az bir sevk seçin.');
      return;
    }

    this.actionLoading.set(true);
    this.actionMessage.set(null);
    this.deliveryImportResults.set([]);
    this.importDeliveryQueue(selected, 0, []);
  }

  private importDeliveryQueue(
    selected: IAxataOutboundDeliveryImportDocumentApiDto[],
    index: number,
    results: DeliveryImportOutcome[]
  ): void {
    if (index >= selected.length) {
      this.finishDeliveryImport(results);
      return;
    }

    const item = selected[index];
    const reference = `${item.documentSerie}/${item.documentOrderNo} (#${item.axataSequenceNo})`;
    this.deliveryImportProgress.set({ current: index + 1, total: selected.length, reference });
    this.integrationApi
      .executeAxataC01OutboundDeliveryDocumentImport(item.documentSerie, item.documentOrderNo, {
        status: item.status,
        acknowledge: true,
        dateMode: 'today',
        axataSequenceNo: item.axataSequenceNo
      })
      .subscribe({
        next: (response: AxataOutboundDeliveryImportExecuteDto) => {
          const result = response.results?.[0];
          const success = response.failedDocumentCount === 0 &&
            response.succeededDocumentCount > 0 && !!result &&
            (result.createdMovementLineCount > 0 || result.acknowledged === true);
          const failure = response.failures?.map((item) => item.errorMessage).filter(Boolean).join(' | ');
          results.push({
            success,
            reference,
            message: success ? result.message || (result.movementDocumentNo
              ? `Mikro evrakı: ${result.movementDocumentNo}`
              : 'İşlem tamamlandı.') : failure || 'Aktarım doğrulanamadı. Evrak izini kontrol edin; yeniden göndermeyin.'
          });
          this.importDeliveryQueue(selected, index + 1, results);
        },
        error: (error: unknown) => {
          results.push({ success: false, reference, error });
          this.importDeliveryQueue(selected, index + 1, results);
        }
      });
  }

  private finishDeliveryImport(results: DeliveryImportOutcome[]): void {
    this.actionLoading.set(false);
    this.deliveryImportProgress.set(null);
    this.deliveryImportResults.set(results);
    const succeeded = results.filter((item) => item.success).length;
    const failed = results.length - succeeded;
    const failureText = results
      .filter((item) => !item.success)
      .slice(0, 3)
      .map((item) => `${item.reference}: ${item.message || this.extractErrorDetail(item.error)}`)
      .join(' | ');
    this.actionMessage.set(
      `${succeeded} sevk Mikro’ya aktarıldı, ${failed} sevk hata aldı.` + (failureText ? ` ${failureText}` : '')
    );
    this.invalidateOperationalReads();
    this.loadActionDesk(false, 'deliveries');
  }

  loadDocuments(resetPage: boolean = true): void {
    if (!this.documentStartDate || !this.documentEndDate || this.documentStartDate > this.documentEndDate) {
      this.errorMessage.set('Geçerli bir evrak tarih aralığı seçin.');
      return;
    }

    const dayCount = Math.floor(
      (Date.parse(this.documentEndDate) - Date.parse(this.documentStartDate)) / 86_400_000
    ) + 1;
    if (dayCount > 31) {
      this.errorMessage.set('Evrak listesi en fazla 31 günlük aralıkta sorgulanabilir.');
      return;
    }

    if (resetPage) this.documentSkip = 0;
    const query = {
      startDate: this.documentStartDate,
      endDate: this.documentEndDate,
      documentType: this.documentType === 'all' ? null : this.documentType,
      status: this.documentStatus === 'all' ? null : this.documentStatus,
      searchTerm: this.documentSearchTerm.trim() || null,
      skip: this.documentSkip,
      take: 500
    };
    this.loadRead<AxataWarehouseDocumentList>('documents', JSON.stringify(query),
      () => this.api.getDocuments(query), (data) => this.documents.set(data));
  }

  previousDocumentPage(): void {
    if (this.documentSkip <= 0) return;
    this.documentSkip = Math.max(0, this.documentSkip - 500);
    this.loadDocuments(false);
  }

  nextDocumentPage(): void {
    const list = this.documents();
    if (!list || this.documentSkip + list.items.length >= list.totalCount) return;
    this.documentSkip += 500;
    this.loadDocuments(false);
  }

  traceDocument(item: AxataWarehouseDocumentListItem): void {
    this.searchTerm = item.documentNo;
    this.activeTab = 'trace';
    this.searchTrace();
  }

  loadOverview(): void {
    this.loadRead<AxataWarehouseOverview>('overview', this.selectedDate,
      () => this.api.getOverview(null, this.selectedDate), (data) => this.overview.set(data));
  }

  searchTrace(): void {
    const term = this.searchTerm.trim();
    if (!term) {
      this.errorMessage.set('Sipariş, irsaliye veya sevk numarası girin.');
      return;
    }
    this.traceResult.set(null);
    this.loadRead<AxataDocumentTrace>('trace', term,
      () => this.api.getTrace(term), (data) => this.traceResult.set(data));
  }

  traceOrder(orderNo: string): void {
    this.searchTerm = orderNo;
    this.activeTab = 'trace';
    this.searchTrace();
  }

  loadPerformance(): void {
    if (!this.validateReportDates()) return;
    this.loadRead<AxataPickingPerformance>('performance', `${this.reportStartDate}:${this.reportEndDate}`,
      () => this.api.getPickingPerformance(this.reportStartDate, this.reportEndDate),
      (data) => this.performance.set(data));
  }

  loadFillRate(): void {
    if (!this.validateReportDates()) return;
    this.loadRead<AxataFillRate>('fillrate', `${this.reportStartDate}:${this.reportEndDate}`,
      () => this.api.getFillRate(this.reportStartDate, this.reportEndDate),
      (data) => this.fillRate.set(data));
  }

  loadCapacity(): void {
    this.loadRead<AxataCapacity>('capacity', 'current',
      () => this.api.getCapacity(), (data) => this.capacity.set(data));
  }

  private loadRead<T>(channel: string, key: string, load: () => Observable<T>, receive: (data: T) => void): void {
    this.errorMessage.set(null);
    this.reads.run(channel, key, load, receive, (error) => this.handleError(error),
      () => this.loading.set(['documents', 'overview', 'trace', 'performance', 'fillrate', 'capacity']
        .some((name) => this.reads.busy(name))));
  }

  private invalidateOperationalReads(): void {
    for (const channel of ['overview', 'documents', 'performance', 'fillrate']) this.reads.cancel(channel);
    this.overview.set(null);
    this.documents.set(null);
    this.performance.set(null);
    this.fillRate.set(null);
  }

  private validateReportDates(): boolean {
    if (!this.reportStartDate || !this.reportEndDate || this.reportStartDate > this.reportEndDate) {
      this.errorMessage.set('Geçerli bir başlangıç ve bitiş tarihi seçin.');
      return false;
    }
    const dayCount = Math.floor((Date.parse(this.reportEndDate) - Date.parse(this.reportStartDate)) / 86_400_000) + 1;
    if (dayCount > 31) {
      this.errorMessage.set('Rapor aralığı en fazla 31 gün olabilir.');
      return false;
    }
    return true;
  }

  private handleError(error: unknown): void {
    const response = error as HttpErrorResponse;
    this.errorMessage.set(
      response.error?.detail || response.error?.title || 'AXATA verisi alınamadı. Bağlantıyı kontrol edip yeniden deneyin.'
    );
  }

  private handleActionError(error: unknown): void {
    this.actionMessage.set(this.extractErrorDetail(error));
  }

  private extractErrorDetail(error: unknown): string {
    const response = error as HttpErrorResponse;
    return response?.error?.detail || response?.error?.title || 'İşlem tamamlanamadı. Bağlantıyı kontrol edip yeniden deneyin.';
  }

  private toggleSetValue(current: ReadonlySet<string>, value: string): ReadonlySet<string> {
    const next = new Set(current);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    return next;
  }

  private deliveryKey(item: IAxataOutboundDeliveryImportDocumentApiDto): string {
    return item.axataSequenceNo.toString();
  }

  private resolveDeliveryAction(item: IAxataOutboundDeliveryImportDocumentApiDto): string {
    if (item.allowedAction) return item.allowedAction;
    return item.canImport ? 'ImportToMikro' : 'InspectOnly';
  }

  private isImportDeliveryAction(action: string): boolean {
    return action === 'ImportToMikro' || action === 'ImportWithoutOrder';
  }

  private recoverActionSource<T>(source: Observable<T>, label: string): Observable<ActionSourceResult<T>> {
    return source.pipe(
      map((data: T): ActionSourceResult<T> => ({ data, warning: null })),
      catchError((error: unknown) => of({
        data: null,
        warning: `${label}: ${this.extractErrorDetail(error)}`
      } as ActionSourceResult<T>))
    );
  }

  private orderKey(item: ActionOrderCandidate): string {
    return `${item.taskCode}:${item.documentReference}`;
  }

  setOverviewToday(): void {
    this.selectedDate = this.today();
    this.loadOverview();
  }

  private today(): string {
    return new Date().toLocaleDateString('en-CA');
  }

  private relativeDate(days: number): string {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date.toLocaleDateString('en-CA');
  }
}
