import { useMemo } from 'react';

import { useAgentMonitoringViewQuery } from '@/[fsd]/features/agent-monitoring/api';
import { MONITORING_VIEW_LIMIT } from '@/[fsd]/features/agent-monitoring/lib/constants';
import { useAnalyticsComplexityQuery } from '@/[fsd]/features/settings/api/analyticsApi';
import { useDiscoveryChecksQuery } from '@/[fsd]/features/settings/api/discoveryCheckApi';
import { ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { useAnalyticsAllPages } from '@/[fsd]/features/settings/lib/hooks';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';

import { OVERVIEW_COMPLEXITY_DAYS, PROJECT_QUALITY_TABS } from '../constants/projectQuality.constants';
import { countComplexityLabels, latestTime } from '../helpers/overview.helpers';

// What the Overview reads, and only for the tabs the user may open: the latest monitoring view, the counts of the
// discovery checks (one row asked for) and every scored entity of the last 30 days. Nothing new is requested: these
// are the answers of the three tabs themselves, so they share the cache.
export const useOverviewData = tabIds => {
  const projectId = useSelectedProjectId();
  const hasMonitoring = tabIds.includes(PROJECT_QUALITY_TABS.monitoring);
  const hasComplexity = tabIds.includes(PROJECT_QUALITY_TABS.complexity);
  const hasDiscovery = tabIds.includes(PROJECT_QUALITY_TABS.discoverability);

  const { currentData: monitoring, isError: isMonitoringError } = useAgentMonitoringViewQuery(
    { projectId, search: '', status: '', reason: '', mode: '', limit: MONITORING_VIEW_LIMIT },
    { skip: !projectId || !hasMonitoring },
  );
  const { currentData: discovery, isError: isDiscoveryError } = useDiscoveryChecksQuery(
    { projectId, sortBy: 'check', sortOrder: 'asc', limit: 1, offset: 0 },
    { skip: !projectId || !hasDiscovery },
  );

  const range = useMemo(() => ComplexityHelpers.periodRange(OVERVIEW_COMPLEXITY_DAYS), []);
  const complexityArgs = useMemo(
    () => ({ projectId, ...range, sortBy: 'cu_median', sortOrder: 'desc', search: '' }),
    [projectId, range],
  );
  const { data: complexity, isError: isComplexityError } = useAnalyticsAllPages(
    useAnalyticsComplexityQuery,
    complexityArgs,
    !projectId || !hasComplexity,
  );

  const complexityCounts = useMemo(
    () => (complexity ? countComplexityLabels(complexity.rows) : null),
    [complexity],
  );
  const lastResult = useMemo(
    () => latestTime((monitoring?.items ?? []).map(row => row.finished_at)),
    [monitoring?.items],
  );

  return {
    monitoring,
    discovery,
    complexity,
    complexityCounts,
    range,
    lastResult,
    isError: isMonitoringError || isDiscoveryError || isComplexityError,
  };
};
