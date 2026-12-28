import type {
  ITrendyolGoBatchWorkflowApiDto,
  ITrendyolGoBranchPosSyncTaskApiDto,
  ITrendyolGoDirectPriceStockDispatchResultApiDto
} from '@interfaces';

import {
  buildTrendyolGoDirectConfirmScopeDetail,
  buildTrendyolGoDirectDispatchButtonLabel,
  buildTrendyolGoDirectDispatchSummary,
  buildTrendyolGoFailedExcelRows,
  buildTrendyolGoModalSessionSummary,
  buildTrendyolGoModalStoreRows,
  buildTrendyolGoOrderCardView,
  canDispatchTrendyolGoDirectPriceStock,
  classifyTrendyolGoBranchConnectionError,
  extractTrendyolGoOrderLines,
  extractTrendyolGoProductBrandPrefix,
  filterTrendyolGoWorkflows,
  formatTrendyolGoBatchWorkflowKindLabel,
  formatTrendyolGoBatchWorkflowLabel,
  formatTrendyolGoBranchErrorSummary,
  formatTrendyolGoBranchPosStatus,
  getTrendyolGoOrderStatus,
  getTrendyolGoPackageId,
  type ITrendyolGoDirectDispatchSession,
  parseTrendyolGoClaimsResponse,
  parseTrendyolGoStoreProductsResponse,
  parseTrendyolGoWorkflowSummary,
  rankTrendyolGoBrandMatches,
  rankTrendyolGoCategorySuggestions,
  resolveTrendyolGoBatchChipTone,
  resolveTrendyolGoConnectionLabel,
  resolveTrendyolGoDirectPreviewStoreId,
  resolveTrendyolGoDirectStoreLiveStatus,
  shortTrendyolGoBatchId
} from './trendyol-go-batch.helpers';

describe('trendyol-go-batch.helpers', () => {
  it('keeps direct POS failure separate from confirmed Trendyol items without waiting for a worker', () => {
    const store = { storeId: 101, warehouseNo: 116, storeName: 'Test' };
    const session: ITrendyolGoDirectDispatchSession = {
      id: 1, startedAtMs: 1, modeLabel: 'Test', scopeDetail: 'Test', autoCreateMissingCatalog: false,
      isSending: false, cancelRequested: false, currentStoreIndex: 0,
      stores: [{
        ...store, stage: 'dispatched', clientError: null, startedAtMs: 1, dispatchedAtMs: 2,
        result: {
          ...store, success: false, batchCount: 1, itemCount: 2, workflowStatus: 'DirectReview',
          batchRequestIds: ['abc'], errorMessage: 'Kasa kontrolü',
          directOutcome: {
            confirmedCount: 2, rejectedCount: 0, unconfirmedCount: 0,
            posRequiredCount: 2, posWrittenCount: 0, posError: 'Kasa kontrolü', success: false,
            packages: [{ batchRequestId: 'abc', kind: 'PriceStock', confirmedCount: 2, rejectedCount: 0, unconfirmedCount: 0 }]
          }
        }
      }]
    };
    const [row] = buildTrendyolGoModalStoreRows(session, [], [], true);
    expect(row.trendyol.tone).toBe('success');
    expect(row.branchPos.tone).toBe('danger');
    expect(row.branchPos.isPending).toBeFalse();
    expect(row.metrics.succeededItemCount).toBe(2);
    expect(row.overallCategory).toBe('issues');
  });

  it('does not label superseded work as written to POS', () => {
    expect(formatTrendyolGoBranchPosStatus({status: 'Superseded'})).toBe('Yeni pakete devredildi');
  });

  it('distinguishes access denial from network failure and never labels the source IP as the branch', () => {
    const error = '28000: no pg_hba.conf entry for host "10.0.0.100", user "market"';
    expect(formatTrendyolGoBranchErrorSummary(error)).toContain('erişimi reddetti');
    expect(formatTrendyolGoBranchErrorSummary(error)).not.toContain('10.0.0.100');
    const targeted = formatTrendyolGoBranchErrorSummary(`POS hedefi 192.168.3.2:5432; ${error}`);
    expect(targeted).toContain('192.168.3.2:5432');
    expect(targeted).not.toContain('10.0.0.100');
    expect(classifyTrendyolGoBranchConnectionError('28P01: password authentication failed').shortMessage)
      .toContain('şifre');
    expect(classifyTrendyolGoBranchConnectionError('Npgsql.PostgresException: 42P01 relation host_prices does not exist').isConnectionIssue)
      .toBeFalse();
  });

  it('shows processing separately from waiting and keeps Trendyol and POS completion distinct', () => {
    expect(formatTrendyolGoBranchPosStatus({ status: 'Processing', lastError: 'previous timeout' })).toBe('Şubeye yazılıyor');
    expect(formatTrendyolGoBranchPosStatus({ status: 'Pending', lastError: null })).toBe('Sıra bekliyor');
    expect(formatTrendyolGoBranchPosStatus({ status: 'Pending', lastError: 'timeout' })).toBe('Tekrar denenecek');
    expect(formatTrendyolGoBranchPosStatus({ status: 'Failed', lastError: '42P01' })).toBe('Aktarım durduruldu');
    expect(formatTrendyolGoBranchPosStatus({ status: 'Succeeded', lastError: null })).toBe('Şubeye yazıldı');
    expect(formatTrendyolGoBatchWorkflowLabel({ status: 'Succeeded' } as ITrendyolGoBatchWorkflowApiDto)).toBe('Trendyol tamamlandı');
  });
  it('bekleyen batch durumlarini insan onayi gibi gostermemeli', () => {
    const base: ITrendyolGoBatchWorkflowApiDto = {
      id: 'task-1',
      kind: 'PriceStock',
      batchRequestId: 'batch-1',
      storeId: 426716,
      warehouseNo: 116,
      status: 'Pending',
      attemptCount: 0,
      nextAttemptAtUtc: '2026-12-02T10:45:00Z',
      createdAtUtc: '2026-12-02T10:45:00Z'
    };

    expect(formatTrendyolGoBatchWorkflowLabel(base)).toBe('Trendyol İşliyor');
    expect(formatTrendyolGoBatchWorkflowLabel({ ...base, kind: 'CatalogThenPriceStock' }))
      .toBe('Trendyol Kataloğu İşliyor');
    expect(formatTrendyolGoBatchWorkflowLabel({ ...base, kind: 'SaleStatus', status: 'Processing' }))
      .toBe('Kapatma Kontrol Ediliyor');
  });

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

  it('counts issues instead of explanations and prefers report groups over technical summaries', () => {
    const issue = {
      title: 'Ürün katalogda yok', cause: 'Ürün bulunamadı', code: 'CATALOG_PRODUCT_NOT_FOUND',
      affectedItemCount: 1, impact: 'Fiyat güncellenmedi', recommendedAction: 'Eşleştirmeyi kontrol edin'
    };
    const workflow = {
      ...makeWorkflow('pkg', 'Failed'), resultSummary: 'Batch basarisiz; Hatali=1',
      reporting: { itemCount: 1, succeededItemCount: 0, failedItemCount: 1, pendingItemCount: 0,
        source: 'api', groups: [issue] },
      issues: [{ ...issue, title: 'Eski açıklama' }]
    };
    const view = parseTrendyolGoWorkflowSummary(workflow);
    expect(view.headline).toBe(issue.title);
    expect(view.extraCount).toBe(0);
    expect(view.issues).toEqual([issue]);
    expect(view.details).toEqual([workflow.resultSummary]);
    for (const query of ['urun katalogda', 'eslestirme', 'catalog_product_not_found']) {
      expect(filterTrendyolGoWorkflows([workflow], 'issues', query, () => '').length).toBe(1);
    }
  });

  it('preserves technical details when showing a compact batch summary', () => {
    const workflow = { ...makeWorkflow('pkg', 'PartiallySucceeded'),
      resultSummary: 'TGO batch tamamlandi. Basarili=24, Hatali=1.', lastError: 'Fiyat hatası' };
    const view = parseTrendyolGoWorkflowSummary(workflow);
    expect(view.headline).toBe('24 başarılı · 1 hatalı');
    expect(view.hasExpandableDetail).toBeTrue();
    expect(view.details).toEqual([workflow.resultSummary, workflow.lastError]);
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

    // Aggregate recovery counts cannot prove which original operation rows recovered.
    expect(rows[0].trendyol.tone).toBe('warning');
    expect(rows[0].branchPos.tone).toBe('success');
    expect(rows[0].overallCategory).toBe('issues');

    // Zumrutevler: TGO succeeded, but branch POS has no connection => flagged as issue!
    expect(rows[1].trendyol.tone).toBe('warning');
    expect(rows[1].branchPos.tone).toBe('danger');
    expect(rows[1].branchPos.isConnectionIssue).toBeTrue();
    expect(rows[1].hasConnectionIssue).toBeTrue();
    expect(rows[1].overallCategory).toBe('active');

    const summary = buildTrendyolGoModalSessionSummary(session, rows);
    expect(summary.succeededCount).toBe(0);
    expect(summary.warningCount).toBe(1);
    expect(summary.issueCount).toBe(1);
    expect(summary.activeCount).toBe(1);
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

  it('allows direct dispatch without preview for all/multiple scopes while requiring preview for single store', () => {
    expect(
      canDispatchTrendyolGoDirectPriceStock({
        canUpdate: true,
        scope: 'all',
        hasPreview: false,
        previewCount: 0,
        selectedStoreId: 50,
        selectedMultiStoreCount: 0,
        totalStoreCount: 60
      })
    ).toBeTrue();

    expect(
      canDispatchTrendyolGoDirectPriceStock({
        canUpdate: true,
        scope: 'multiple',
        hasPreview: false,
        previewCount: 0,
        selectedStoreId: 50,
        selectedMultiStoreCount: 3,
        totalStoreCount: 60
      })
    ).toBeTrue();

    expect(
      canDispatchTrendyolGoDirectPriceStock({
        canUpdate: true,
        scope: 'multiple',
        hasPreview: true,
        previewCount: 36,
        selectedStoreId: 50,
        selectedMultiStoreCount: 0,
        totalStoreCount: 60
      })
    ).toBeFalse();

    expect(
      canDispatchTrendyolGoDirectPriceStock({
        canUpdate: true,
        scope: 'single',
        hasPreview: false,
        previewCount: 0,
        selectedStoreId: 50,
        selectedMultiStoreCount: 0,
        totalStoreCount: 60
      })
    ).toBeFalse();

    expect(
      canDispatchTrendyolGoDirectPriceStock({
        canUpdate: true,
        scope: 'single',
        hasPreview: true,
        previewCount: 36,
        selectedStoreId: 50,
        selectedMultiStoreCount: 0,
        totalStoreCount: 60
      })
    ).toBeTrue();
  });

  it('resolves multi-store preview target from checked stores instead of unrelated header store', () => {
    const stores = [{ storeId: 50 }, { storeId: 103 }, { storeId: 116 }];

    expect(resolveTrendyolGoDirectPreviewStoreId('multiple', 50, new Set([103, 116]), stores)).toBe(103);
    expect(resolveTrendyolGoDirectPreviewStoreId('multiple', 116, new Set([103, 116]), stores)).toBe(116);
    expect(resolveTrendyolGoDirectPreviewStoreId('multiple', 50, new Set(), stores)).toBeNull();
    expect(resolveTrendyolGoDirectPreviewStoreId('single', 50, new Set([103]), stores)).toBe(50);
  });

  it('formats dispatch button, confirm scope detail, and Turkish connection status labels accurately', () => {
    expect(
      buildTrendyolGoDirectDispatchButtonLabel({
        scope: 'all',
        totalStoreCount: 60,
        selectedMultiStoreCount: 0,
        selectedBarcodeCount: 0,
        previewCount: 36
      })
    ).toBe('Tüm Şubelere Gönder (60 Şube)');

    expect(
      buildTrendyolGoDirectDispatchButtonLabel({
        scope: 'multiple',
        totalStoreCount: 60,
        selectedMultiStoreCount: 5,
        selectedBarcodeCount: 0,
        previewCount: 36
      })
    ).toBe('Seçili 5 Şubeye Gönder');

    expect(
      buildTrendyolGoDirectDispatchButtonLabel({
        scope: 'multiple',
        totalStoreCount: 60,
        selectedMultiStoreCount: 5,
        selectedBarcodeCount: 4,
        previewCount: 36
      })
    ).toBe('Seçili 5 Şubeye Gönder (4 seçili barkod)');

    expect(buildTrendyolGoDirectConfirmScopeDetail('all', 0, 36)).toBe('Filtreye uyan şube bazlı tüm ürünler');
    expect(buildTrendyolGoDirectConfirmScopeDetail('multiple', 0, 36)).toBe('Filtreye uyan şube bazlı tüm ürünler');
    expect(buildTrendyolGoDirectConfirmScopeDetail('single', 0, 36)).toBe('36 ürün');
    expect(buildTrendyolGoDirectConfirmScopeDetail('all', 4, 36)).toBe('Seçili 4 barkod');

    expect(resolveTrendyolGoConnectionLabel({ enabled: true, isConnected: null, message: 'Configuration loaded.' })).toBe(
      'Yapılandırma hazır'
    );
    expect(resolveTrendyolGoConnectionLabel({ enabled: false, isConnected: false, message: 'Integration is disabled.' })).toBe(
      'Kapalı'
    );
    expect(resolveTrendyolGoConnectionLabel({ enabled: true, isConnected: true, message: 'OK' })).toBe('Bağlı');
  });

  it('aggregates multi-batch store product totals and grouped failure reasons for the live modal', () => {
    const startedAtMs = Date.parse('2026-12-03T07:45:00Z');
    const session: ITrendyolGoDirectDispatchSession = {
      id: 9,
      startedAtMs,
      modeLabel: 'Tüm Ürünler',
      scopeDetail: '4903 ürün',
      autoCreateMissingCatalog: true,
      isSending: false,
      cancelRequested: false,
      currentStoreIndex: 0,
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
            itemCount: 2000,
            batchCount: 2,
            success: true,
            batchRequestIds: ['batch-1', 'batch-2'],
            catalogBatchRequestIds: [],
            workflowStatus: 'PriceStockQueued'
          },
          clientError: null,
          startedAtMs,
          dispatchedAtMs: startedAtMs + 1000
        }
      ]
    };

    const workflows: ITrendyolGoBatchWorkflowApiDto[] = [
      {
        id: 'wf-b1',
        kind: 'PriceStock',
        batchRequestId: 'batch-1',
        storeId: 426716,
        warehouseNo: 116,
        status: 'PartiallySucceeded',
        attemptCount: 1,
        nextAttemptAtUtc: '2026-12-03T07:46:00Z',
        resultSummary: 'TGO fiyat/stok batch tamamlandi. Basarili=977, Hatali=23. Farkli barkodla kayitli 10 urun Trendyol barkodu ile otomatik yeniden gonderildi.',
        lastError: 'Trendyol Go batch basarisiz. Hatali=23. Barkodlu Ürün bulunamadı (20 urun) | Fiyat limiti aşıldı (3 urun)',
        createdAtUtc: '2026-12-03T07:45:02Z'
      },
      {
        id: 'wf-b2',
        kind: 'PriceStock',
        batchRequestId: 'batch-2',
        storeId: 426716,
        warehouseNo: 116,
        status: 'PartiallySucceeded',
        attemptCount: 1,
        nextAttemptAtUtc: '2026-12-03T07:46:00Z',
        resultSummary: 'TGO fiyat/stok batch tamamlandi. Basarili=985, Hatali=15.',
        lastError: 'Trendyol Go batch basarisiz. Hatali=15. Barkodlu Ürün bulunamadı (15 urun)',
        createdAtUtc: '2026-12-03T07:45:04Z'
      },
      {
        id: 'wf-b1-alt',
        kind: 'PriceStock',
        batchRequestId: 'batch-alt-1',
        storeId: 426716,
        warehouseNo: 116,
        status: 'Succeeded',
        attemptCount: 1,
        nextAttemptAtUtc: '2026-12-03T07:46:15Z',
        resultSummary: 'TGO fiyat/stok batch tamamlandi. Basarili=10, Hatali=0.',
        createdAtUtc: '2026-12-03T07:45:10Z'
      }
    ];

    const rows = buildTrendyolGoModalStoreRows(session, workflows, [], false);
    expect(rows.length).toBe(1);
    expect(rows[0].metrics.succeededItemCount).toBe(1972); // Successful operation rows, including a separate recovery stage.
    expect(rows[0].metrics.failedItemCount).toBe(38); // Historical failures remain uncorrelated.
    expect(rows[0].metrics.countsUncertain).toBeTrue();
    expect(rows[0].metrics.alternateBarcodeRecoveredCount).toBe(10);
    expect(rows[0].metrics.batches.length).toBe(3);
    expect(rows[0].metrics.errorGroups[0]).toEqual({
      reason: 'Barkodlu Ürün bulunamadı', count: 35, source: 'trendyol', action: jasmine.any(String), countIsExact: false
    });
    expect(rows[0].branchPos.label).toBe('Kasa aktarımı kapalı');

    const summary = buildTrendyolGoModalSessionSummary(session, rows);
    expect(summary.totalSucceededItems).toBe(1972);
    expect(summary.totalFailedItems).toBe(38);
    expect(summary.totalAlternateRecoveredItems).toBe(10);
  });

  it('parses naive UTC POS timestamps, handles grace window, and builds failed Excel rows cleanly', () => {
    const startedAtMs = Date.parse('2026-12-08T07:25:00Z');
    const session: ITrendyolGoDirectDispatchSession = {
      id: 10,
      startedAtMs,
      modeLabel: 'Sadece Değişenler',
      scopeDetail: '13 ürün',
      autoCreateMissingCatalog: true,
      isSending: false,
      cancelRequested: false,
      currentStoreIndex: 0,
      stores: [
        {
          storeId: 1486964,
          warehouseNo: 50,
          storeName: 'Merkez Test Subesi',
          stage: 'dispatched',
          result: {
            storeId: 1486964,
            warehouseNo: 50,
            storeName: 'Merkez Test Subesi',
            itemCount: 13,
            batchCount: 1,
            success: true,
            batchRequestIds: ['batch-pos-1'],
            catalogBatchRequestIds: [],
            workflowStatus: 'PriceStockQueued'
          },
          clientError: null,
          startedAtMs,
          dispatchedAtMs: startedAtMs + 1000
        }
      ]
    };

    const workflows: ITrendyolGoBatchWorkflowApiDto[] = [
      {
        id: 'wf-pos-1',
        kind: 'PriceStock',
        batchRequestId: 'batch-pos-1',
        storeId: 1486964,
        warehouseNo: 50,
        status: 'Succeeded',
        attemptCount: 1,
        nextAttemptAtUtc: '2026-12-08T07:25:10',
        resultSummary: 'TGO fiyat/stok batch tamamlandi. Basarili=13, Hatali=0.',
        createdAtUtc: '2026-12-08T07:25:02',
        completedAtUtc: '2026-12-08T07:25:10'
      }
    ];

    // 1. Within 20s grace window with no POS task yet => keeps polling (isPending: true)
    const graceRows = buildTrendyolGoModalStoreRows(
      session,
      workflows,
      [],
      true,
      Date.parse('2026-12-08T07:25:18Z')
    );
    expect(graceRows[0].branchPos.label).toBe('Kasa görevi bekleniyor...');
    expect(graceRows[0].branchPos.isPending).toBeTrue();

    // 2. A missing task is not proof that nothing was written to the register.
    const settledRows = buildTrendyolGoModalStoreRows(
      session,
      workflows,
      [],
      true,
      Date.parse('2026-12-08T07:25:35Z')
    );
    expect(settledRows[0].branchPos.label).toBe('Kasa görevi görünmüyor');
    expect(settledRows[0].branchPos.isPending).toBeFalse();

    // 3. Naive UTC POS task (no trailing 'Z') must still match sessionFloorMs and report "Şubeye yazıldı"
    const posTasks: ITrendyolGoBranchPosSyncTaskApiDto[] = [
      {
        id: 'pos-naive-1',
        storeId: 1486964,
        warehouseNo: 50,
        storeName: 'Merkez Test Subesi',
        status: 'Succeeded',
        attemptCount: 1,
        nextAttemptAtUtc: '2026-12-08T07:25:15',
        itemCount: 13,
        blockedItemCount: 0,
        createdAtUtc: '2026-12-08T07:25:12',
        completedAtUtc: '2026-12-08T07:25:15'
      }
    ];
    const writtenRows = buildTrendyolGoModalStoreRows(
      session,
      workflows,
      posTasks,
      true,
      Date.parse('2026-12-08T07:25:20Z')
    );
    expect(writtenRows[0].branchPos.label).toBe('Şubeye yazıldı');
    expect(writtenRows[0].branchPos.tone).toBe('success');
    expect(writtenRows[0].branchPos.detail).toContain('13 ürün şube kasasına yazıldı');

    // 4. Failed Excel rows builder enriches barcodes from preview lookup
    const excelRows = buildTrendyolGoFailedExcelRows(
      writtenRows,
      {
        'batch-pos-1': {
          items: [
            {
              status: 'FAILED',
              barcode: '8690000000011',
              failureReasons: ['Fiyat limiti aşıldı']
            }
          ]
        }
      },
      new Map([['8690000000011', { stockCode: 'FURPA001', productName: 'Örnek Ürün' }]])
    );
    expect(excelRows.length).toBe(1);
    expect(excelRows[0].barcode).toBe('8690000000011');
    expect(excelRows[0].stockCode).toBe('FURPA001');
    expect(excelRows[0].productName).toBe('Örnek Ürün');
    expect(excelRows[0].reason).toBe('Fiyat limiti aşıldı');
  });

  it('parses Trendyol Go grocery order packageId, packageStatus, real item quantity and line totals accurately', () => {
    const pagedOrderResponse = {
      content: [
        {
          id: '1000286121643',
          orderId: '1011918814042',
          orderNumber: '11918814042',
          storeId: 426716,
          packageStatus: 'Picking',
          prevStatus: 'Created',
          deliveryModel: 'GO',
          scheduleType: 'INSTANT',
          eta: '35 - 45 dk',
          similarProduct: 'CALL_ME',
          isCourierNearby: true,
          customer: { firstName: 'seçil', lastName: 't.', note: 'Zile basmayın' },
          grossAmount: 558.6,
          totalDiscount: 0,
          totalPrice: 558.6,
          orderDate: 1796714710542,
          lines: [
            {
              amount: 71.45,
              price: 71.45,
              barcode: '8690526037028',
              vatBaseAmount: 1,
              product: {
                name: 'Etimek Tuzsuz Kızarmış Ekmek 148 Gr',
                brandName: 'Eti',
                imageUrls: ['https://cdn.tgoapps.com/etimek.jpg']
              },
              items: [
                { id: '1', isCancelled: false, price: 71.45, discount: 0, isAlternative: false, isCollected: true },
                { id: '2', isCancelled: false, price: 71.45, discount: 0, isAlternative: false, isCollected: true }
              ]
            },
            {
              amount: 108.95,
              price: 108.95,
              barcode: '8690508600646',
              vatBaseAmount: 1,
              product: {
                name: 'Patlıcan Közlenmiş 650 Gr',
                brandName: 'Tukaş',
                imageUrls: ['https://cdn.tgoapps.com/patlican.jpg']
              },
              items: [
                { id: '3', isCancelled: false, price: 108.95, discount: 0, isAlternative: true, isCollected: false }
              ]
            }
          ]
        }
      ]
    };

    expect(getTrendyolGoPackageId(pagedOrderResponse)).toBe('1000286121643');
    expect(getTrendyolGoOrderStatus(pagedOrderResponse)).toBe('Picking');

    const lines = extractTrendyolGoOrderLines(pagedOrderResponse);
    expect(lines.length).toBe(2);
    expect(lines[0].quantity).toBe('2');
    expect(lines[0].quantityNumber).toBe(2);
    expect(lines[0].unitPriceNumber).toBeCloseTo(71.45, 2);
    expect(lines[0].totalPriceNumber).toBeCloseTo(142.9, 2);
    expect(lines[0].brandName).toBe('Eti');
    expect(lines[0].status).toBe('Toplandı');
    expect(lines[1].quantity).toBe('1');
    expect(lines[1].totalPriceNumber).toBeCloseTo(108.95, 2);
    expect(lines[1].status).toBe('Alternatif Ürün');

    const card = buildTrendyolGoOrderCardView(pagedOrderResponse);
    expect(card.orderNumber).toBe('11918814042');
    expect(card.packageId).toBe('1000286121643');
    expect(card.statusLabel).toBe('Hazırlanıyor');
    expect(card.similarProductNote).toBe('Alternatif veya iptal ürün için müşteriyi ara');
    expect(card.customerNote).toBe('Zile basmayın');
    expect(card.isCourierNearby).toBeTrue();
    expect(card.hasAlternativeItems).toBeTrue();
    expect(card.totalItemUnits).toBe(3);
  });

  it('handles StockOnly workflow labels and allows single-store dispatch when syncWebProductStocks is enabled', () => {
    const stockWf: ITrendyolGoBatchWorkflowApiDto = {
      id: 'task-stock-1',
      kind: 'StockOnly',
      batchRequestId: 'batch-stock-1',
      storeId: 426716,
      warehouseNo: 116,
      status: 'Pending',
      attemptCount: 0,
      nextAttemptAtUtc: '2026-12-09T09:00:00Z',
      lastError: null,
      resultSummary: null,
      createdAtUtc: '2026-12-09T09:00:00Z',
      completedAtUtc: null
    };

    expect(formatTrendyolGoBatchWorkflowKindLabel(stockWf)).toBe('Sadece Stok');
    expect(formatTrendyolGoBatchWorkflowLabel(stockWf)).toBe('Stok Senkronu İşleniyor');
    expect(formatTrendyolGoBatchWorkflowKindLabel({ ...stockWf, kind: 'CatalogThenStockOnly' })).toBe(
      'Katalog → Sadece Stok'
    );
    expect(formatTrendyolGoBatchWorkflowLabel({ ...stockWf, kind: 'CatalogThenStockOnly' })).toBe(
      'Trendyol Kataloğu İşliyor'
    );

    expect(canDispatchTrendyolGoDirectPriceStock({
      canUpdate: true,
      scope: 'single',
      hasPreview: true,
      previewCount: 0,
      selectedStoreId: 426716,
      selectedMultiStoreCount: 0,
      totalStoreCount: 60,
      syncWebProductStocks: true
    })).toBeTrue();

    expect(canDispatchTrendyolGoDirectPriceStock({
      canUpdate: true,
      scope: 'single',
      hasPreview: true,
      previewCount: 0,
      selectedStoreId: 426716,
      selectedMultiStoreCount: 0,
      totalStoreCount: 60,
      syncWebProductStocks: false
    })).toBeFalse();

    const stockOnlySession: ITrendyolGoDirectDispatchSession = {
      id: 11,
      startedAtMs: Date.parse('2026-12-09T09:00:00Z'),
      modeLabel: 'Değişen Fiyatlar ve Stoklar',
      scopeDetail: '0 ürün',
      autoCreateMissingCatalog: true,
      isSending: false,
      cancelRequested: false,
      currentStoreIndex: 0,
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
            itemCount: 0,
            batchCount: 0,
            stockSyncItemCount: 420,
            stockSyncBatchCount: 1,
            success: true,
            batchRequestIds: ['batch-stock-1'],
            catalogBatchRequestIds: [],
            workflowStatus: 'StockOnlyQueued'
          },
          clientError: null,
          startedAtMs: Date.parse('2026-12-09T09:00:00Z'),
          dispatchedAtMs: Date.parse('2026-12-09T09:00:02Z')
        }
      ]
    };

    const stockOnlyRows = buildTrendyolGoModalStoreRows(
      stockOnlySession,
      [{ ...stockWf, status: 'Succeeded', resultSummary: 'Basarili=420, Hatali=0.' }],
      [],
      true,
      Date.parse('2026-12-09T09:00:10Z')
    );
    expect(stockOnlyRows[0].itemCount).toBe(420);
    expect(stockOnlyRows[0].overallTone).toBe('success');
    expect(stockOnlyRows[0].branchPos.label).toBe('Gerekli değil');
    expect(stockOnlyRows[0].branchPos.detail).toContain('şube kasasına fiyat yazılmaz');

    const stockOnlySummary = buildTrendyolGoModalSessionSummary(stockOnlySession, stockOnlyRows);
    expect(stockOnlySummary.totalItemsDispatched).toBe(420);
    expect(stockOnlySummary.subtitle).toContain('420 ürün');

    expect(formatTrendyolGoBranchErrorSummary('Failed to connect to 192.168.16.2:5432')).toBe(
      'Şube kasasına bağlantı yok (192.168.16.2:5432)'
    );
    expect(resolveTrendyolGoConnectionLabel({ message: 'Yapılandırma hazır.' })).toBe('Yapılandırma hazır');

    // Backend itemCount already includes stockSyncItemCount -> must NOT double count (4929, not 9728)
    // and partial errors with succeeded items must report warning tone + group FURPA alphanumeric barcodes.
    const combinedSession: ITrendyolGoDirectDispatchSession = {
      id: 12,
      startedAtMs: Date.parse('2026-12-09T10:50:00Z'),
      modeLabel: 'Değişen Fiyatlar ve Stoklar',
      scopeDetail: '130 ürün',
      autoCreateMissingCatalog: true,
      isSending: false,
      cancelRequested: false,
      currentStoreIndex: 0,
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
            itemCount: 4929,
            batchCount: 6,
            stockSyncItemCount: 4799,
            stockSyncBatchCount: 5,
            success: true,
            batchRequestIds: ['batch-comb-1'],
            catalogBatchRequestIds: [],
            workflowStatus: 'PriceStockAndStockSyncQueued'
          },
          clientError: null,
          startedAtMs: Date.parse('2026-12-09T10:50:00Z'),
          dispatchedAtMs: Date.parse('2026-12-09T10:50:05Z')
        }
      ]
    };

    const combinedRows = buildTrendyolGoModalStoreRows(
      combinedSession,
      [
        {
          id: 'wf-comb-1',
          kind: 'PriceStock',
          batchRequestId: 'batch-comb-1',
          storeId: 426716,
          warehouseNo: 116,
          status: 'PartiallySucceeded',
          attemptCount: 1,
          nextAttemptAtUtc: '2026-12-09T10:52:00Z',
          lastError: 'FURPA2900751 barkodlu Ürün bulunamadı.; FURPA2700182 barkodlu Ürün bulunamadı.; 8690000000011 barkodlu Ürün bulunamadı.',
          resultSummary: 'Basarili=4704, Hatali=225.',
          createdAtUtc: '2026-12-09T10:50:05Z',
          completedAtUtc: '2026-12-09T10:52:00Z'
        }
      ],
      [
        {
          id: 'pos-comb-1',
          storeId: 426716,
          warehouseNo: 116,
          storeName: 'Ozluce Premium',
          status: 'Succeeded',
          attemptCount: 1,
          nextAttemptAtUtc: '2026-12-09T10:53:00Z',
          itemCount: 119,
          blockedItemCount: 0,
          createdAtUtc: '2026-12-09T10:52:05Z',
          completedAtUtc: '2026-12-09T10:53:00Z'
        }
      ],
      true,
      Date.parse('2026-12-09T10:53:10Z')
    );

    expect(combinedRows[0].itemCount).toBe(4929);
    expect(combinedRows[0].metrics.errorGroups.length).toBe(1);
    expect(combinedRows[0].metrics.errorGroups[0].reason).toBe('Barkodlu Ürün bulunamadı');
    expect(combinedRows[0].metrics.errorGroups[0].count).toBe(3);

    const combinedSummary = buildTrendyolGoModalSessionSummary(combinedSession, combinedRows);
    expect(combinedSummary.totalItemsDispatched).toBe(4929);
    expect(combinedSummary.tone).toBe('warning');
    expect(combinedSummary.headline).toBe('Gönderim kısmi hata ile tamamlandı');
  });

  it('parseTrendyolGoClaimsResponse iade kayitlarini ve kalemlerini temizce ayristirmali', () => {
    const page = parseTrendyolGoClaimsResponse({
      totalElements: 1,
      totalPages: 1,
      content: [
        {
          id: 'claim-101',
          orderNumber: '11918827230',
          customerFirstName: 'Ali',
          customerLastName: 'Yilmaz',
          claimDate: 1796800000000,
          items: [
            {
              orderLine: { productName: 'Sut 1L', barcode: '8690001', price: 49.9 },
              claimItems: [
                {
                  id: 'ci-1',
                  claimItemStatus: { name: 'WaitingInAction' },
                  customerClaimItemReason: { name: 'Eksik urun' },
                  customerNote: 'Paket acikti'
                }
              ]
            }
          ]
        }
      ]
    });

    expect(page.totalElements).toBe(1);
    expect(page.items.length).toBe(1);
    expect(page.items[0].claimId).toBe('claim-101');
    expect(page.items[0].statusTone).toBe('warning');
    expect(page.items[0].items.length).toBe(1);
    expect(page.items[0].items[0].claimLineItemId).toBe('ci-1');
    expect(page.items[0].items[0].reasonName).toBe('Eksik urun');
  });

  it('parseTrendyolGoStoreProductsResponse magaza urunlerini durumlariyla ayristirmali', () => {
    const page = parseTrendyolGoStoreProductsResponse({
      totalElements: 2,
      totalPages: 1,
      content: [
        {
          barcode: '8690001',
          stockCode: '001',
          title: 'Sut 1L',
          brand: 'Teksut',
          brandId: 12,
          categoryName: 'Sut',
          categoryId: 34,
          sellingPrice: 49.9,
          originalPrice: 54.9,
          stock: 15,
          vatRate: 1,
          onSale: true,
          approved: true
        },
        {
          barcode: '8690002',
          stockCode: '002',
          title: 'Kilitli Urun',
          onSale: false,
          rejected: true,
          rejectReasonDetails: [{ rejectReasonDetail: 'Gorsel eksik' }]
        }
      ]
    });

    expect(page.totalElements).toBe(2);
    expect(page.items[0].statusLabel).toBe('Satışta');
    expect(page.items[0].statusTone).toBe('success');
    expect(page.items[1].statusLabel).toBe('Reddedildi');
    expect(page.items[1].statusTone).toBe('danger');
    expect(page.items[1].rejectReason).toBe('Gorsel eksik');
  });

  it('rankTrendyolGoBrandMatches tam eslesen markayi en uste onerilen olarak cikarmali', () => {
    const ranked = rankTrendyolGoBrandMatches('ÜLKER', [
      { id: 1246378, name: 'Ülker Pazarlama' },
      { id: 20780, name: 'Ülker' },
      { id: 1507009, name: 'Ülker Alpella' }
    ]);

    expect(ranked[0].id).toBe(20780);
    expect(ranked[0].isRecommended).toBeTrue();
    expect(ranked[0].matchLabel).toBe('Tam Eşleşme');
  });

  it('rankTrendyolGoCategorySuggestions cogul ekleri ve ornek urun adlariyla en uygun kategoriyi onermeli', () => {
    const suggestions = rankTrendyolGoCategorySuggestions(
      'YUMURTALAR',
      ['GEZEN TAVUK YUMURTA 15Lİ'],
      [
        { categoryId: 101, name: 'Yumurta', path: 'Süt & Kahvaltılık > Yumurta' },
        { categoryId: 102, name: 'Sebze', path: 'Meyve & Sebze > Sebze' },
        { categoryId: 103, name: 'Sürülebilir Peynir', path: 'Süt & Kahvaltılık > Sürülebilir Peynir' }
      ]
    );

    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions[0].categoryId).toBe(101);
    expect(suggestions[0].isTopRecommendation).toBeTrue();
  });

  it('extractTrendyolGoProductBrandPrefix marka kodu bos urunleri ilk marka kelimesine gore gruplamali', () => {
    expect(extractTrendyolGoProductBrandPrefix('EMEL GRANİT TAVA 24CM*12')).toBe('EMEL');
    expect(extractTrendyolGoProductBrandPrefix('MNV BROKOLİ KG')).toBe('BROKOLİ');
    expect(extractTrendyolGoProductBrandPrefix('SUFF EUPHRATE TELESKOPİK MOP')).toBe('SUFF');
  });
});
