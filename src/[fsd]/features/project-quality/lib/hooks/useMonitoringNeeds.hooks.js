import { useMemo } from 'react';

import { useAgentMonitoringViewQuery } from '@/[fsd]/features/agent-monitoring/api';
import { MONITORING_VIEW_LIMIT } from '@/[fsd]/features/agent-monitoring/lib/constants';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';

import { getVisibleNeeds } from '../helpers/monitoring.helpers';

const ALL_AGENTS = { search: '', status: '', reason: '', mode: '' };

// The «What needs you» chips of Monitoring. The table's own answer holds only the filtered rows, so the reasons are
// read from the unfiltered view: the same request as the Overview's and the table's before a filter is set, so it
// shares their cache.
export const useMonitoringNeeds = ({ tiles, activeId }) => {
  const projectId = useSelectedProjectId();
  const { currentData: all } = useAgentMonitoringViewQuery(
    { projectId, ...ALL_AGENTS, limit: MONITORING_VIEW_LIMIT },
    { skip: !projectId },
  );

  return useMemo(() => getVisibleNeeds({ tiles, rows: all?.items, activeId }), [tiles, all?.items, activeId]);
};
