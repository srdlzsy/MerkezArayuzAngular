import type { ITrendyolGoBatchWorkflowApiDto } from '@interfaces';
import { of } from 'rxjs';
import { TrendyolGoQueueControls } from './trendyol-go-queue-controls';

describe('TrendyolGoQueueControls history', () => {
  function create() {
    return new TrendyolGoQueueControls({ getTrendyolGoBulkDispatchStores: () => of([]) }, () => [], () => true, () => {});
  }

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
