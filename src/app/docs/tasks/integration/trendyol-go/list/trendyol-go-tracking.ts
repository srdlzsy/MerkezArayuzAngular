import type { ITrendyolGoBranchPosSyncTaskApiDto } from '@interfaces';
import {
  classifyTrendyolGoBranchConnectionError,
  formatTrendyolGoBranchErrorSummary,
  formatTrendyolGoBranchPosStatus,
  isWorkflowIssue,
  normalizeWorkflowSearchText,
  type DirectDispatchModalFilter,
  type ITrendyolGoModalStoreRowView
} from './trendyol-go-batch.helpers';
import { issueSourceLabels, type IssueSource } from './trendyol-go-reporting';

type SourceFilter = IssueSource | 'all';
type TrackingStatus = Pick<ITrendyolGoBranchPosSyncTaskApiDto, 'status' | 'lastError'>;

export function filterPosTasks(tasks: readonly ITrendyolGoBranchPosSyncTaskApiDto[], source: SourceFilter, search: string) {
  if (source !== 'all' && source !== 'pos' && source !== 'connection') return [];
  const query = normalizeWorkflowSearchText(search.trim());
  return tasks.filter(item => {
    if (source === 'connection' && (!isWorkflowIssue(item) ||
      !classifyTrendyolGoBranchConnectionError(item.lastError).isConnectionIssue)) return false;
    return !query || normalizeWorkflowSearchText([
      'depo ' + item.warehouseNo, item.storeName, item.storeId, item.id, item.lastError,
      formatTrendyolGoBranchErrorSummary(item.lastError), formatTrendyolGoBranchPosStatus(item)
    ].join(' ')).includes(query);
  });
}

export function countTrackingStatuses(rows: readonly TrackingStatus[]) {
  const counts = { all: rows.length, active: 0, issues: 0, succeeded: 0 };
  for (const item of rows) {
    if (item.status === 'Pending' || item.status === 'Processing') counts.active++;
    if (isWorkflowIssue(item)) counts.issues++;
    if (item.status === 'Succeeded') counts.succeeded++;
  }
  return counts;
}

export function countLiveIssues(rows: readonly ITrendyolGoModalStoreRowView[], selected: SourceFilter) {
  const counts = new Map<IssueSource, number>();
  for (const row of rows) {
    for (const source of row.sources) counts.set(source, (counts.get(source) ?? 0) + 1);
  }
  // Keep a resolved source selectable so a user can clear that filter after the next refresh.
  if (selected !== 'all' && !counts.has(selected)) counts.set(selected, 0);
  return (Object.keys(issueSourceLabels) as IssueSource[]).filter(source => counts.has(source))
    .map(source => ({ source, count: counts.get(source) }));
}

function matchesStatus(row: ITrendyolGoModalStoreRowView, filter: DirectDispatchModalFilter) {
  switch (filter) {
    case 'all': return true;
    case 'connection': return row.hasConnectionIssue;
    case 'warning': return row.outcome === 'warning' || row.outcome === 'cancelled';
    case 'failed': return row.outcome === 'failed';
    default: return row.overallCategory === filter;
  }
}

export function filterLiveStores(
  rows: readonly ITrendyolGoModalStoreRowView[], filter: DirectDispatchModalFilter, source: SourceFilter, search: string
) {
  const query = normalizeWorkflowSearchText(search.trim());
  return rows.filter(row => {
    if (source !== 'all' && !row.sources.includes(source)) return false;
    if (!matchesStatus(row, filter)) return false;
    return !query || normalizeWorkflowSearchText([
      row.storeName, row.warehouseNo, row.storeId, row.trendyol.label, row.branchPos.label,
      row.trendyol.detail, row.branchPos.detail, ...row.batchRequestIds, ...row.catalogBatchRequestIds,
      ...row.sources.map(key => issueSourceLabels[key]), ...row.metrics.errorDetails,
      ...row.metrics.errorGroups.flatMap(group => [group.reason, group.productHint, group.action])
    ].join(' ')).includes(query);
  });
}
