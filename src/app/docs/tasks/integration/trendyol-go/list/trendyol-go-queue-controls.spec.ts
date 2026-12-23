import type { ITrendyolGoBatchWorkflowApiDto } from '@interfaces';
import { signal } from '@angular/core';
import { of, Subject, throwError } from 'rxjs';
import type { TrendyolGoStoreMappingDto } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';
import { TrendyolGoQueueControls } from './trendyol-go-queue-controls';

describe('TrendyolGoQueueControls history', () => {
  function create() {
    return new TrendyolGoQueueControls({ getTrendyolGoBulkDispatchStores: () => of([]) }, () => [], () => true, () => {});
  }

  it('keeps a single dispatch active and releases its lock after an unexpected rejection', async () => {
    const state = create();
    const busy = signal<string | null>(null);
    let reject!: (error: Error) => void;
    const dispatch = jasmine.createSpy('dispatch').and.returnValue(new Promise<void>((_, fail) => { reject = fail; }));
    const first = state.runDispatch(busy, dispatch);
    expect(busy()).toBe('direct-price-stock-preparing');
    busy.set(null);
    await state.runDispatch(busy, dispatch);
    expect(dispatch).toHaveBeenCalledTimes(1);
    reject(new Error('unexpected'));
    await expectAsync(first).toBeRejectedWithError('unexpected');
    expect(busy()).toBeNull();
    dispatch.and.resolveTo(undefined);
    await state.runDispatch(busy, dispatch);
    expect(dispatch).toHaveBeenCalledTimes(2);
    expect(busy()).toBeNull();
  });

  it('does not overwrite the busy state of a different action', async () => {
    const state = create();
    const busy = signal<string | null>('another-action');
    const dispatch = jasmine.createSpy('dispatch').and.resolveTo(undefined);
    await state.runDispatch(busy, dispatch);
    expect(dispatch).not.toHaveBeenCalled();
    expect(busy()).toBe('another-action');
  });

  it('shares an in-flight store lookup but fetches fresh eligibility for the next action', async () => {
    const stores = [{ storeId: 1, warehouseNo: 110, storeName: 'Birinci Magaza' }];
    const pending = new Subject<TrendyolGoStoreMappingDto[]>();
    const getStores = jasmine.createSpy('getStores').and.returnValues(pending, of(stores));
    const state = new TrendyolGoQueueControls({ getTrendyolGoBulkDispatchStores: getStores }, () => stores, () => true, () => {});
    const first = state.loadBulkStores();
    const second = state.loadBulkStores();
    expect(first).toBe(second);
    expect(getStores).toHaveBeenCalledTimes(1);
    pending.next(stores);
    expect(await first).toEqual(stores);
    expect(await second).toEqual(stores);
    expect(pending.observed).toBeFalse();
    expect(await state.loadBulkStores()).toEqual(stores);
    expect(getStores).toHaveBeenCalledTimes(2);
  });

  it('does not query bulk stores without permission', async () => {
    const getStores = jasmine.createSpy('getStores').and.returnValue(of([]));
    const state = new TrendyolGoQueueControls({ getTrendyolGoBulkDispatchStores: getStores }, () => [], () => false, () => {});
    expect(await state.loadBulkStores()).toBeNull();
    expect(getStores).not.toHaveBeenCalled();
  });

  it('reports a failed lookup once and permits a subsequent retry without selecting stale stores', async () => {
    const stores = [{ storeId: 1, warehouseNo: 110, storeName: 'Birinci Magaza' }];
    const getStores = jasmine.createSpy('getStores').and.returnValues(throwError(() => new Error('offline')), of(stores));
    const onError = jasmine.createSpy('onError');
    const state = new TrendyolGoQueueControls({ getTrendyolGoBulkDispatchStores: getStores }, () => stores, () => true, onError);
    state.bulkStores.set(stores);
    const selection = signal<ReadonlySet<number>>(new Set());
    await Promise.all([state.selectAll(selection), state.selectAll(selection)]);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(state.bulkStores()).toEqual([]);
    expect(selection().size).toBe(0);
    await state.selectAll(selection);
    expect([...selection()]).toEqual([1]);
  });

  it('keeps the history offset nonnegative and does not change pages during a read', () => {
    const state = create();
    const reload = jasmine.createSpy('reload');
    state.changeHistoryPage(1, true, reload);
    expect(state.historyPage()).toBe(0);
    expect(reload).not.toHaveBeenCalled();
    state.changeHistoryPage(1, false, reload);
    expect(state.historyPage()).toBe(1);
    state.changeHistoryPage(-2, false, reload);
    expect(state.historyPage()).toBe(0);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('does not count active jobs as a full history page', () => {
    const state = create();
    const jobs = Array.from({ length: 120 }, () => ({ status: 'Pending' } as ITrendyolGoBatchWorkflowApiDto));
    expect(state.hasMoreHistory(jobs, [])).toBeFalse();
    expect(state.hasMoreHistory(jobs.map(job => ({ ...job, status: 'Succeeded' })), [])).toBeTrue();
  });

  it('retains session results outside the visible history page and clears them for the next dispatch', () => {
    const state = create();
    const session = { startedAtMs: Date.parse('2026-12-23T09:00:00Z'), stores: [{ storeId: 1 }] };
    const completed = { id: 'own', storeId: 1, status: 'Succeeded', createdAtUtc: '2026-12-23T09:00:10Z' } as ITrendyolGoBatchWorkflowApiDto;
    state.rememberSession(session, [completed, { ...completed, id: 'other-store', storeId: 2 },
      { ...completed, id: 'old', createdAtUtc: '2026-12-22T09:00:00Z' }], []);
    state.rememberSession(session, [], []);
    expect(state.trackedWorkflows([])).toEqual([completed]);
    state.beginSession();
    expect(state.historyPage()).toBe(0);
    expect(state.trackedWorkflows([])).toEqual([]);
  });
});
