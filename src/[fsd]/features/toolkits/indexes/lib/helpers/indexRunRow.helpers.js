import {
  resolveIndexRunEvent,
  resolveIndexRunStatus,
} from '@/[fsd]/features/toolkits/indexes/lib/helpers/indexRunHistoryRow.helpers';
import { resolveToolEventLabel } from '@/[fsd]/features/toolkits/lib/helpers/toolEvent.helpers';

export const buildRunHistoryRowDecorator = ({ lookup, isLookupReady = true }) => {
  return row => {
    const runs = lookup?.get(row.id);

    if (runs?.length) {
      const lastRun = runs[runs.length - 1];
      const label = resolveIndexRunEvent(lastRun.entry);
      const eventLabel = runs.length > 1 ? `${label} (${runs.length} runs)` : label;
      const indexStatus = lastRun.abandoned
        ? 'stopped'
        : (resolveIndexRunStatus(lastRun.entry) ?? row.run_status);

      return {
        ...row,
        index_name: lastRun.indexName,
        run_status: row.run_status === 'success' || !row.run_status ? indexStatus : row.run_status,
        event_label: eventLabel,
        event_sort: label,
        event_tooltip: `${eventLabel} — ${lastRun.indexName}`,
      };
    }

    const mayStillJoinIndexRun = !isLookupReady && Boolean(row.index_name);
    if (mayStillJoinIndexRun) return { ...row, event_label: null };

    const toolLabel = resolveToolEventLabel(row.operation_type);

    return {
      ...row,
      event_label: toolLabel,
      ...(toolLabel && { event_tooltip: `Started with ${toolLabel}` }),
    };
  };
};
