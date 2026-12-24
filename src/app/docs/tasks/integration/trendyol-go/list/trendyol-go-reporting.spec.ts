import type { ITrendyolGoBatchWorkflowApiDto, ITrendyolGoWorkflowIssueApiDto } from '@interfaces';
import { buildTrendyolGoFailedExcelRows, buildTrendyolGoModalSessionSummary, buildTrendyolGoModalStoreRows, parseTrendyolGoBatchItems, parseTrendyolGoBatchSummary, type ITrendyolGoDirectDispatchSession } from './trendyol-go-batch.helpers';
import { classifyTrendyolGoError, readTrendyolGoRawReasons } from './trendyol-go-reporting';

describe('Trendyol reporting correctness', () => {
  const startedAtMs = Date.parse('2026-12-24T10:00:00Z');
  const session: ITrendyolGoDirectDispatchSession = {
    id: 1, startedAtMs, modeLabel: 'Stock', scopeDetail: '', autoCreateMissingCatalog: true,
    isSending: false, cancelRequested: false, currentStoreIndex: 0,
    stores: [{ storeId: 1, warehouseNo: 10, storeName: 'Store', stage: 'dispatched', clientError: null, startedAtMs, dispatchedAtMs: startedAtMs,
      result: { storeId: 1, warehouseNo: 10, storeName: 'Store', itemCount: 10, batchCount: 1, success: true, batchRequestIds: ['initial'], catalogBatchRequestIds: [] } }]
  };
  function workflow(patch: Partial<ITrendyolGoBatchWorkflowApiDto> = {}): ITrendyolGoBatchWorkflowApiDto {
    return { id: 'initial', batchRequestId: 'initial', storeId: 1, warehouseNo: 10, kind: 'StockOnly', status: 'Succeeded', attemptCount: 1,
      createdAtUtc: '2026-12-24T10:00:00Z', nextAttemptAtUtc: '', reporting: { itemCount: 10, succeededItemCount: 10, failedItemCount: 0, pendingItemCount: 0, source: 'batch', groups: [] }, ...patch };
  }
  const missing = '8681212061922 barkodlu Ürün bulunamadı. storeId: 1';
  const closed = 'Ürününüz stok problemi nedeni ile kapatılmıştır. Satışa tekrar açılması için stok sayınızın artması gerekmektedir.';
  const daily = 'Günlük stok güncelleme limiti nedeniyle stok kilitlidir.';

  it('classifies stock lock, missing catalog and the exact stock closure message independently', () => {
    expect([daily, missing, closed].map(raw => classifyTrendyolGoError(raw).category)).toEqual(['daily_stock_lock', 'missing_catalog', 'stock_closed']);
    expect(classifyTrendyolGoError(closed).rawMessage).toBe(closed);
    expect(classifyTrendyolGoError('connection timeout').category).toBe('connection');
    expect(classifyTrendyolGoError('unrecognized').category).toBe('unknown');
  });

  it('reads object reasons without losing readable messages', () => {
    expect(readTrendyolGoRawReasons([{ message: closed }, { reason: missing }, { description: daily }, { code: 'OTHER' }]))
      .toEqual([closed, missing, daily, '{"code":"OTHER"}']);
  });

  it('counts only successful rows while pending and keeps unknown statuses unconfirmed', () => {
    const result = { status: 'PROCESSING', itemCount: 4, items: [{ status: 'SUCCESS' }, { status: 'FAILED' }, { status: 'PENDING' }, { status: 'NEW_STATUS' }] };
    expect(parseTrendyolGoBatchSummary(result)).toEqual(jasmine.objectContaining({ successItemCount: 1, failedItemCount: 1, pendingItemCount: 2 }));
    expect(parseTrendyolGoBatchItems(result).filter(row => row.isSucceeded).length).toBe(1);
  });

  it('never infers all success from terminal status when reporting counts are null or absent', () => {
    for (const result of [
      { status: 'COMPLETED', itemCount: 10 },
      { status: 'COMPLETED', itemCount: 10, reporting: { itemCount: 10, succeededItemCount: null, failedItemCount: null, pendingItemCount: null } }
    ]) {
      expect(parseTrendyolGoBatchSummary(result)).toEqual(jasmine.objectContaining({ successItemCount: 0, countsUncertain: true, successCountKnown: false, statusTone: 'warning', statusLabel: 'Sonuç doğrulanamadı' }));
    }
    expect(parseTrendyolGoBatchSummary({ status: 'COMPLETED', itemCount: 10, failedItemCount: 0 })?.successItemCount).toBe(10);
  });

  it('honors reporting totals and flags unconfirmed rows even when the worker is terminal', () => {
    const wf = workflow({ reporting: { itemCount: 10, succeededItemCount: 3, failedItemCount: 2, pendingItemCount: 5, source: 'batch', groups: [] } });
    const rows = buildTrendyolGoModalStoreRows(session, [wf], [], false);
    expect(rows[0].outcome).toBe('warning');
    expect(rows[0].trendyol.isPending).toBeFalse();
    const summary = buildTrendyolGoModalSessionSummary(session, rows);
    expect(summary.isActive).toBeFalse();
    expect(summary.progressPercent).toBe(100);
    expect(summary.warningCount).toBe(1);
    expect(summary.totalPendingItems).toBe(5);
    expect(parseTrendyolGoBatchSummary({ status: 'COMPLETED', itemCount: 10, reporting: wf.reporting })?.statusTone).toBe('warning');
  });

  it('does not subtract unrelated catalog successes or cap operation rows at unique products', () => {
    const rows = buildTrendyolGoModalStoreRows(session, [
      workflow({ status: 'PartiallySucceeded', reporting: { itemCount: 10, succeededItemCount: 5, failedItemCount: 5, pendingItemCount: 0, source: 'batch', groups: [] } }),
      workflow({ id: 'catalog', batchRequestId: 'catalog', kind: 'CatalogThenStockOnly' })
    ], [], false);
    expect(rows[0].metrics.succeededItemCount).toBe(15);
    expect(rows[0].metrics.failedItemCount).toBe(5);
    expect(rows[0].outcome).toBe('warning');
  });

  it('keeps missing expected batches active and measures completed packet counts', () => {
    const withMissing = structuredClone(session);
    withMissing.stores[0].result!.batchRequestIds = ['initial', 'missing'];
    const rows = buildTrendyolGoModalStoreRows(withMissing, [workflow()], [], false);
    const summary = buildTrendyolGoModalSessionSummary(withMissing, rows);
    expect(summary.isActive).toBeTrue();
    expect(summary.progressPercent).toBe(50);
    expect(summary.completedBatchCount).toBe(1);
    expect(summary.totalBatchCount).toBe(2);
  });

  it('uses backend group titles/actions by exact raw message in details and Excel', () => {
    const issue: ITrendyolGoWorkflowIssueApiDto = { code: 'BRAND_MAPPING_REQUIRED', title: 'Backend brand title', cause: 'cause', impact: 'impact', recommendedAction: 'Backend brand action', affectedItemCount: 1, rawMessages: [missing], countIsExact: true };
    const batch = { status: 'COMPLETED', itemCount: 1, failedItemCount: 1, reporting: { itemCount: 1, succeededItemCount: 0, failedItemCount: 1, pendingItemCount: 0, source: 'batch', groups: [issue] }, items: [{ status: 'FAILED', barcode: '8681212061922', failureReasons: [{ message: missing }] }] };
    const parsed = parseTrendyolGoBatchItems(batch)[0];
    expect(parsed.errors[0]).toEqual(jasmine.objectContaining({ code: issue.code, title: issue.title, action: issue.recommendedAction, rawMessage: missing }));
    const rows = buildTrendyolGoModalStoreRows(session, [workflow({ status: 'PartiallySucceeded' })], [], false);
    const excel = buildTrendyolGoFailedExcelRows(rows, { initial: batch }, new Map());
    expect(excel[0].title).toBe(issue.title);
    expect(excel[0].action).toBe(issue.recommendedAction);
    expect(excel[0].rawMessage).toBe(missing);
  });

  it('marks failed packet fetches even if another packet already has failure rows', () => {
    const withMissing = structuredClone(session);
    withMissing.stores[0].result!.batchRequestIds = ['initial', 'missing'];
    const rows = buildTrendyolGoModalStoreRows(withMissing, [workflow({ status: 'Failed' })], [], false);
    const excel = buildTrendyolGoFailedExcelRows(rows, { initial: { status: 'COMPLETED', itemCount: 1, items: [{ status: 'FAILED', barcode: '1', failureReasons: [closed] }] } }, new Map(), { missing: 'timeout' });
    expect(excel.some(row => row.batchRequestId === 'missing' && row.completeness?.startsWith('Eksik rapor'))).toBeTrue();
    expect(excel.some(row => row.barcode === '1')).toBeTrue();
  });

  it('preserves historical uncertainty and offers mapping only for relevant issues', () => {
    const issue: ITrendyolGoWorkflowIssueApiDto = { code: 'DAILY_STOCK_LOCK', title: 'Daily lock', cause: daily, impact: '', recommendedAction: 'Wait', affectedItemCount: 435, countIsExact: false };
    const rows = buildTrendyolGoModalStoreRows(session, [workflow({ status: 'PartiallySucceeded', reporting: null, succeededItemCount: 0, failedItemCount: 435, issues: [issue] })], [], false);
    expect(rows[0].metrics.countsUncertain).toBeTrue();
    expect(rows[0].metrics.errorGroups[0].countIsExact).toBeFalse();
    expect(rows[0].metrics.hasMappingIssues).toBeFalse();
  });

  for (const scenario of [
    { label: 'same stock operation later', kind: 'StockOnly', barcode: '8681212061922', date: '2026-12-24T10:00:01Z', storeId: 1, resolved: true },
    { label: 'later catalog success', kind: 'CatalogThenStockOnly', barcode: '8681212061922', date: '2026-12-24T10:00:01Z', storeId: 1, resolved: false },
    { label: 'equal timestamps', kind: 'StockOnly', barcode: '8681212061922', date: '2026-12-24T10:00:00Z', storeId: 1, resolved: false },
    { label: 'different barcode', kind: 'StockOnly', barcode: 'alternate', date: '2026-12-24T10:00:01Z', storeId: 1, resolved: false },
    { label: 'different store', kind: 'StockOnly', barcode: '8681212061922', date: '2026-12-24T10:00:01Z', storeId: 2, resolved: false },
    { label: 'unknown chronology', kind: 'StockOnly', barcode: '8681212061922', date: '', storeId: 1, resolved: false }
  ]) {
    it(`retains historical failures with a trustworthy current status: ${scenario.label}`, () => {
      const rows = buildTrendyolGoModalStoreRows(session, [
        workflow({ status: 'PartiallySucceeded', reporting: { itemCount: 1, succeededItemCount: 0, failedItemCount: 1, pendingItemCount: 0, source: 'batch', groups: [] } }),
        workflow({ id: 'recovery', batchRequestId: 'recovery', kind: scenario.kind, createdAtUtc: scenario.date })
      ], [], false);
      const excel = buildTrendyolGoFailedExcelRows(rows, {
        initial: { status: 'COMPLETED', itemCount: 1, failedItemCount: 1, items: [{ barcode: '8681212061922', status: 'FAILED', failureReasons: [missing] }] },
        recovery: { status: 'COMPLETED', itemCount: 1, failedItemCount: 0, storeId: scenario.storeId, items: [{ barcode: scenario.barcode, status: 'SUCCESS' }] }
      }, new Map());
      const historical = excel.find(row => row.barcode === '8681212061922')!;
      expect(historical.currentStatus?.startsWith('Düzeltildi:')).toBe(scenario.resolved);
      expect(historical.reason).toBe(missing);
      expect(rows[0].metrics.failedItemCount).toBe(1);
    });
  }
});
