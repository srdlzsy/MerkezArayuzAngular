import { signal, type WritableSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { ITrendyolGoBatchWorkflowApiDto, ITrendyolGoBranchPosSyncTaskApiDto } from '@interfaces';
import type { EntegrasyonIslemleriService, TrendyolGoStoreMappingDto } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';

export class TrendyolGoQueueControls {
  readonly bulkStores = signal<TrendyolGoStoreMappingDto[]>([]);
  readonly historyPage = signal(0);
  readonly historyPageSize = 100;
  private readonly sessionBatches = signal<ITrendyolGoBatchWorkflowApiDto[]>([]);
  private readonly sessionPosTasks = signal<ITrendyolGoBranchPosSyncTaskApiDto[]>([]);
  private storesRequest: Promise<TrendyolGoStoreMappingDto[] | null> | null = null;
  private dispatchInFlight = false;

  constructor(
    private readonly service: Pick<EntegrasyonIslemleriService, 'getTrendyolGoBulkDispatchStores'>,
    private readonly accessibleStores: () => TrendyolGoStoreMappingDto[],
    private readonly canLoad: () => boolean,
    private readonly onError: (error: unknown) => void
  ) {}

  loadBulkStores(): Promise<TrendyolGoStoreMappingDto[] | null> {
    if (!this.canLoad()) return Promise.resolve(null);
    return this.storesRequest ??= this.fetchBulkStores().finally(() => { this.storesRequest = null; });
  }

  private async fetchBulkStores(): Promise<TrendyolGoStoreMappingDto[] | null> {
    try {
      const stores: TrendyolGoStoreMappingDto[] = await firstValueFrom(this.service.getTrendyolGoBulkDispatchStores());
      const accessible = new Set(this.accessibleStores().map(store => store.storeId));
      const eligible = stores.filter(store => accessible.has(store.storeId));
      this.bulkStores.set(eligible);
      return eligible;
    } catch (error) {
      this.bulkStores.set([]);
      this.onError(error);
      return null;
    }
  }

  async selectAll(selection: WritableSignal<ReadonlySet<number>>): Promise<void> {
    const stores = await this.loadBulkStores();
    if (stores) selection.set(new Set(stores.map(store => store.storeId)));
  }

  async runDispatch(busy: WritableSignal<string | null>, dispatch: () => Promise<void>): Promise<void> {
    if (this.dispatchInFlight || busy()) return;
    this.dispatchInFlight = true;
    busy.set('direct-price-stock-preparing');
    try {
      await dispatch();
    } finally {
      this.dispatchInFlight = false;
      busy.set(null);
    }
  }

  changeHistoryPage(delta: number, loading: boolean, reload: () => void): void {
    if (loading) return;
    this.historyPage.update(page => Math.max(0, page + delta));
    reload();
  }

  hasMoreHistory(batches: ITrendyolGoBatchWorkflowApiDto[], posTasks: ITrendyolGoBranchPosSyncTaskApiDto[]): boolean {
    const historical = (items: { status: string }[]) => items.filter(item => item.status !== 'Pending' && item.status !== 'Processing').length;
    return historical(batches) >= this.historyPageSize || historical(posTasks) >= this.historyPageSize;
  }

  // Live tracking can request a wider history. Keep page offsets fixed and never trim active jobs.
  historyPageItems<T extends { status: string }>(rows: T[]): T[] {
    if (rows.length <= this.historyPageSize) return rows;
    let historical = 0;
    return rows.filter(item => item.status === 'Pending' || item.status === 'Processing' || ++historical <= this.historyPageSize);
  }

  beginSession(): void {
    this.historyPage.set(0);
    this.sessionBatches.set([]);
    this.sessionPosTasks.set([]);
  }

  rememberSession(session: { startedAtMs: number; stores: { storeId: number }[] } | null,
    batches: ITrendyolGoBatchWorkflowApiDto[], posTasks: ITrendyolGoBranchPosSyncTaskApiDto[], completed = false): void {
    if (!session || completed) return;
    const stores = new Set(session.stores.map(store => store.storeId));
    const relevant = (item: { storeId: number; createdAtUtc: string }) => {
      const raw = item.createdAtUtc;
      const timestamp = Date.parse(/[zZ]|[+-]\d{2}:?\d{2}$/.test(raw) ? raw : `${raw}Z`);
      return stores.has(item.storeId) && timestamp >= session.startedAtMs - 60_000;
    };
    this.sessionBatches.set(this.merge(this.sessionBatches(), batches.filter(relevant)));
    this.sessionPosTasks.set(this.merge(this.sessionPosTasks(), posTasks.filter(relevant)));
  }

  trackedWorkflows(current: ITrendyolGoBatchWorkflowApiDto[]): ITrendyolGoBatchWorkflowApiDto[] {
    return this.merge(this.sessionBatches(), current);
  }

  trackedPosTasks(current: ITrendyolGoBranchPosSyncTaskApiDto[]): ITrendyolGoBranchPosSyncTaskApiDto[] {
    return this.merge(this.sessionPosTasks(), current);
  }

  private merge<T extends { id: string }>(previous: T[], current: T[]): T[] {
    return [...new Map([...previous, ...current].map(item => [item.id, item])).values()];
  }
}
