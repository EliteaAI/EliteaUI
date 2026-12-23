import { useCallback, useEffect, useRef, useState } from 'react';

import { useStore } from 'react-redux';
import { useSearchParams } from 'react-router-dom';

import { agentMonitoringApi } from '@/[fsd]/features/agent-monitoring/api';
import { MONITORING_VIEW_LIMIT } from '@/[fsd]/features/agent-monitoring/lib/constants';
import { analyticsApi } from '@/[fsd]/features/settings/api/analyticsApi';
import { discoveryCheckApi } from '@/[fsd]/features/settings/api/discoveryCheckApi';
import { ComplexityConstants } from '@/[fsd]/features/settings/lib/constants';
import { ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { useSelectedProjectId, useSelectedProjectName } from '@/[fsd]/shared/lib/hooks';
import { exportToExcel } from '@/[fsd]/shared/lib/utils';

import { PROJECT_QUALITY_TABS } from '../constants/projectQuality.constants';
import { buildWorkbook } from '../helpers/projectQualityExport.helpers';
import { fetchAllRows, fetchEndpoint } from '../utils/fetchEndpoint.utils';

const { LIST_SEARCH_PARAMS, DEFAULT_PERIOD_DAYS } = ComplexityConstants;

// One Excel workbook for the page: a sheet for each tab the user may open. The Complexity sheet follows the period
// of the address (30 days when the Complexity tab is not the open one).
export const useProjectQualityExport = tabIds => {
  const projectId = useSelectedProjectId();
  const projectName = useSelectedProjectName();
  const { dispatch } = useStore();
  const [searchParams] = useSearchParams();
  const [isExporting, setIsExporting] = useState(false);
  const [isError, setIsError] = useState(false);
  const mounted = useRef(true);
  // Set on setup too: StrictMode runs setup, cleanup, setup in development
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const period = searchParams.get(LIST_SEARCH_PARAMS.period) ?? DEFAULT_PERIOD_DAYS;

  const exportAll = useCallback(async () => {
    setIsExporting(true);
    setIsError(false);
    try {
      const range = ComplexityHelpers.periodRange(period);
      const has = id => tabIds.includes(id);
      const [monitoring, complexity, discovery] = await Promise.all([
        has(PROJECT_QUALITY_TABS.monitoring)
          ? fetchEndpoint(dispatch, agentMonitoringApi.endpoints.agentMonitoringView, {
              projectId,
              search: '',
              status: '',
              reason: '',
              mode: '',
              limit: MONITORING_VIEW_LIMIT,
            })
          : null,
        has(PROJECT_QUALITY_TABS.complexity)
          ? fetchAllRows(dispatch, analyticsApi.endpoints.analyticsComplexity, {
              projectId,
              ...range,
              sortBy: 'cu_median',
              sortOrder: 'desc',
              search: '',
            })
          : null,
        has(PROJECT_QUALITY_TABS.discoverability)
          ? fetchAllRows(dispatch, discoveryCheckApi.endpoints.discoveryChecks, {
              projectId,
              sortBy: 'check',
              sortOrder: 'asc',
            })
          : null,
      ]);
      const { fileName, sheets } = buildWorkbook({ projectName, monitoring, complexity, range, discovery });
      await exportToExcel(fileName, sheets);
    } catch {
      if (mounted.current) setIsError(true);
    } finally {
      if (mounted.current) setIsExporting(false);
    }
  }, [dispatch, period, projectId, projectName, tabIds]);

  const clearError = useCallback(() => setIsError(false), []);

  return { exportAll, isExporting, isError, clearError };
};
