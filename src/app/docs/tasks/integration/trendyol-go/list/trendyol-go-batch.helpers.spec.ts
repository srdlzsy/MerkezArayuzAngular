import type {
  ITrendyolGoBatchWorkflowApiDto,
  ITrendyolGoBranchPosSyncTaskApiDto,
  ITrendyolGoDirectPriceStockDispatchResultApiDto
} from '@interfaces';

import {
  buildTrendyolGoDirectDispatchSummary,
  buildTrendyolGoModalSessionSummary,
  buildTrendyolGoModalStoreRows,
  classifyTrendyolGoBranchConnectionError,
  filterTrendyolGoWorkflows,
  type ITrendyolGoDirectDispatchSession,
  parseTrendyolGoWorkflowSummary,
  resolveTrendyolGoBatchChipTone,
  resolveTrendyolGoDirectStoreLiveStatus,
  shortTrendyolGoBatchId
} from './trendyol-go-batch.helpers';

describe('trendyol-go-batch.helpers', () => {
  const dispatchResult: ITrendyolGoDirectPriceStockDispatchResultApiDto = {
    targetStoresCount: 1,
    totalItemsDispatched: 11,
    totalCatalogCreated: 0,
    storeResults: [
      {
        storeId: 101,
        warehouseNo: 50,
        storeName: 'Merkez Test Subesi',
        itemCount: 11,
        batchCount: 2,
        success: true,
        batchRequestIds: ['3b6b4a60-7f98-4317-a3fa-695a9deca7c9-1794497665', 'fc2a8347-08a7-4240-8ab2-44652b0uc3c7-1794497665'],
        catalogBatchRequestIds: [],
        workflowStatus: 'PriceStockAndSaleOffQueued'
      }
    ]
  };

  const makeWorkflow = (batchRequestId: string, status: string): ITrendyolGoBatchWorkflowApiDto => ({
    id: batchRequestId,
    kind: 'PriceStock',
    batchRequestId,
    storeId: 101,
    warehouseNo: 50,
    status,
    attemptCount: 1,
    nextAttemptAtUtc: '2026-11-12T12:00:00Z',
    createdAtUtc: '2026-11-12T11:59:00Z'
  });

  it('shortens long UUID batch IDs cleanly', () => {
    expect(shortTrendyolGoBatchId('3b6b4a60-7f98-4317-a3fa-695a9deca7c9-1794497665')).toBe('3b6b4a60...497665');
    expect(shortTrendyolGoBatchId('batch-1')).toBe('batch-1');
  });

  it('keeps store pending while workflows are Pending/Processing and transitions to success once all Succeeded', () => {
    const wfMap = new Map<string, ITrendyolGoBatchWorkflowApiDto>([
      ['3b6b4a60-7f98-4317-a3fa-695a9deca7c9-1794497665', makeWorkflow('3b6b4a60-7f98-4317-a3fa-695a9deca7c9-1794497665', 'Succeeded')],
      ['fc2a8347-08a7-4240-8ab2-44652b0uc3c7-1794497665', makeWorkflow('fc2a8347-08a7-4240-8ab2-44652b0uc3c7-1794497665', 'Processing')]
    ]);

    const pendingSummary = buildTrendyolGoDirectDispatchSummary(dispatchResult, wfMap, () => null);
    expect(pendingSummary.isPending).toBeTrue();
    expect(pendingSummary.tone).toBe('info');

    wfMap.set(
      'fc2a8347-08a7-4240-8ab2-44652b0uc3c7-1794497665',
      makeWorkflow('fc2a8347-08a7-4240-8ab2-44652b0uc3c7-1794497665', 'Succeeded')
    );

    const completedSummary = buildTrendyolGoDirectDispatchSummary(dispatchResult, wfMap, () => null);
    expect(completedSummary.isPending).toBeFalse();
    expect(completedSummary.tone).toBe('success');
    expect(completedSummary.title).toBe('Trendyol Go Gönderimi Tamamlandı');

    const storeStatus = resolveTrendyolGoDirectStoreLiveStatus(dispatchResult.storeResults[0], wfMap, () => null);
    expect(storeStatus.isPending).toBeFalse();
    expect(storeStatus.tone).toBe('success');
    expect(storeStatus.label).toBe('Başarıyla Tamamlandı');
  });

  it('reports warning/danger when a batch fails or partially succeeds', () => {
    const wfMap = new Map<string, ITrendyolGoBatchWorkflowApiDto>([
      ['3b6b4a60-7f98-4317-a3fa-695a9deca7c9-1794497665', makeWorkflow('3b6b4a60-7f98-4317-a3fa-695a9deca7c9-1794497665', 'Succeeded')],
      ['fc2a8347-08a7-4240-8ab2-44652b0uc3c7-1794497665', makeWorkflow('fc2a8347-08a7-4240-8ab2-44652b0uc3c7-1794497665', 'PartiallySucceeded')]
    ]);

    expect(resolveTrendyolGoBatchChipTone('fc2a8347-08a7-4240-8ab2-44652b0uc3c7-1794497665', wfMap)).toBe('warning');
    const summary = buildTrendyolGoDirectDispatchSummary(dispatchResult, wfMap, () => null);
    expect(summary.isPending).toBeFalse();
    expect(summary.tone).toBe('warning');
  });

  it('classifies branch PostgreSQL connection errors into clear user messages', () => {
    const missingHost = classifyTrendyolGoBranchConnectionError('Warehouse 116 has no configured PostgreSQL host.');
    expect(missingHost.isConnectionIssue).toBeTrue();
    expect(missingHost.shortMessage).toContain('IP');

    const unreachable = classifyTrendyolGoBranchConnectionError('Failed to connect to 192.168.10.5:5432');
    expect(unreachable.isConnectionIssue).toBeTrue();
    expect(unreachable.shortMessage).toContain('bağlantı yok');
  });

  it('tracks live store stages, alternate-barcode recovery, and branch POS connection failures in modal rows', () => {
    const startedAtMs = Date.parse('2026-12-01T12:00:00Z');
    const session: ITrendyolGoDirectDispatchSession = {
      id: 1,
      startedAtMs,
      modeLabel: 'Degisen Fiyatlar ve Stoklar',
      scopeDetail: 'Tum urunler',
      autoCreateMissingCatalog: true,
      isSending: false,
      cancelRequested: false,
      currentStoreIndex: 1,
      stores: [
        {
          storeId: 426716,
          warehouseNo: 116,
          storeName: 'Ozluce Premium',
          stage: 'dispatched',
          result: {
            storeId: 426716,
            warehouseNo: 116,
            storeName: 'Ozluce Premium',
            itemCount: 40,
            batchCount: 1,
            success: true,
            batchRequestIds: ['batch-initial-116'],
            catalogBatchRequestIds: [],
            workflowStatus: 'PriceStockQueued'
          },
          clientError: null,
          startedAtMs,
          dispatchedAtMs: startedAtMs + 1000
        },
        {
          storeId: 402529,
          warehouseNo: 103,
          storeName: 'Zumrutevler',
          stage: 'dispatched',
          result: {
            storeId: 402529,
            warehouseNo: 103,
            storeName: 'Zumrutevler',
            itemCount: 15,
            batchCount: 1,
            success: true,
            batchRequestIds: ['batch-initial-103'],
            catalogBatchRequestIds: [],
            workflowStatus: 'PriceStockQueued'
          },
          clientError: null,
          startedAtMs: startedAtMs + 1500,
          dispatchedAtMs: startedAtMs + 2500
        }
      ]
    };

    const workflows: ITrendyolGoBatchWorkflowApiDto[] = [
      {
        id: 'wf-1',
        kind: 'PriceStock',
        batchRequestId: 'batch-initial-116',
        storeId: 426716,
        warehouseNo: 116,
        status: 'PartiallySucceeded',
        attemptCount: 0,
        nextAttemptAtUtc: '2026-12-01T12:01:00Z',
        resultSummary: 'TGO fiyat/stok batch tamamlandi. Basarili=30, Hatali=10. Farkli barkodla kayitli 10 urun Trendyol barkodu ile otomatik yeniden gonderildi.',
        createdAtUtc: '2026-12-01T12:00:01Z'
      },
      {
        id: 'wf-1-alt',
        kind: 'PriceStock',
        batchRequestId: 'batch-alt-116',
        storeId: 426716,
        warehouseNo: 116,
        status: 'Succeeded',
        attemptCount: 0,
        nextAttemptAtUtc: '2026-12-01T12:01:20Z',
        resultSummary: 'TGO fiyat/stok batch tamamlandi. Basarili=10, Hatali=0.',
        createdAtUtc: '2026-12-01T12:00:10Z'
      },
      {
        id: 'wf-2',
        kind: 'PriceStock',
        batchRequestId: 'batch-initial-103',
        storeId: 402529,
        warehouseNo: 103,
        status: 'Succeeded',
        attemptCount: 0,
        nextAttemptAtUtc: '2026-12-01T12:01:00Z',
        createdAtUtc: '2026-12-01T12:00:03Z'
      }
    ];

    const posTasks: ITrendyolGoBranchPosSyncTaskApiDto[] = [
      {
        id: 'pos-116',
        storeId: 426716,
        warehouseNo: 116,
        storeName: 'Ozluce Premium',
        status: 'Succeeded',
        itemCount: 40,
        blockedItemCount: 0,
        attemptCount: 0,
        nextAttemptAtUtc: '2026-12-01T12:02:00Z',
        createdAtUtc: '2026-12-01T12:00:15Z'
      },
      {
        id: 'pos-103',
        storeId: 402529,
        warehouseNo: 103,
        storeName: 'Zumrutevler',
        status: 'Pending',
        itemCount: 15,
        blockedItemCount: 0,
        attemptCount: 1,
        nextAttemptAtUtc: '2026-12-01T12:05:00Z',
        lastError: 'Failed to connect to 10.10.3.2:5432',
        createdAtUtc: '2026-12-01T12:00:15Z'
      }
    ];

    const rows = buildTrendyolGoModalStoreRows(session, workflows, posTasks, true);
    expect(rows.length).toBe(2);

    // Ozluce: alternate-barcode recovery succeeded + POS succeeded => green!
    expect(rows[0].trendyol.tone).toBe('success');
    expect(rows[0].branchPos.tone).toBe('success');
    expect(rows[0].overallCategory).toBe('succeeded');

    // Zumrutevler: TGO succeeded, but branch POS has no connection => flagged as issue!
    expect(rows[1].trendyol.tone).toBe('success');
    expect(rows[1].branchPos.tone).toBe('danger');
    expect(rows[1].branchPos.isConnectionIssue).toBeTrue();
    expect(rows[1].hasConnectionIssue).toBeTrue();
    expect(rows[1].overallCategory).toBe('issues');

    const summary = buildTrendyolGoModalSessionSummary(session, rows);
    expect(summary.succeededCount).toBe(1);
    expect(summary.issueCount).toBe(1);
    expect(summary.connectionIssueCount).toBe(1);
  });

  it('splits semicolon-separated workflow errors into a compact preview with expandable entries', () => {
    const workflow: ITrendyolGoBatchWorkflowApiDto = {
      id: 'wf-multi',
      kind: 'CatalogCreate',
      batchRequestId: 'batch-multi-1',
      storeId: 100,
      warehouseNo: 120,
      status: 'PartiallySucceeded',
      attemptCount: 1,
      nextAttemptAtUtc: '2026-12-01T12:01:00Z',
      lastError:
        '8690632763053 (NESTLE NESCAFE): Ayni stok kodu mevcut; 8691395713006 (KINIK M.SODA): Ayni stok kodu mevcut',
      createdAtUtc: '2026-12-01T12:00:00Z'
    };

    const parsed = parseTrendyolGoWorkflowSummary(workflow);
    expect(parsed.headline).toContain('NESTLE NESCAFE');
    expect(parsed.extraCount).toBe(1);
    expect(parsed.details.length).toBe(2);
    expect(parsed.hasExpandableDetail).toBeTrue();

    const filtered = filterTrendyolGoWorkflows(
      [workflow],
      'issues',
      'kinik',
      (wh) => `Yunuseli (Depo ${wh})`
    );
    expect(filtered.length).toBe(1);
    expect(filterTrendyolGoWorkflows([workflow], 'succeeded', '', () => '').length).toBe(0);
  });
});
