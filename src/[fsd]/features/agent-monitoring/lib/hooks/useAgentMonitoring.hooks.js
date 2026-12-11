import { useCallback, useEffect, useState } from 'react';

import { useCanManageProjectSettings } from '@/[fsd]/features/settings/lib/hooks';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { buildErrorMessage } from '@/common/utils';

import {
  useAgentMonitoringViewQuery,
  useMonitoredAgentsQuery,
  useRemoveMonitoredAgentMutation,
  useRunMonitoredAgentsNowMutation,
} from '../../api/agentMonitoringApi';
import {
  MONITORING_POLL_INTERVALS_MS,
  MONITORING_POLL_MAX_MS,
  MONITORING_VIEW_LIMIT,
} from '../constants/agentMonitoring.constants';
import { runNowErrorMessage, runNowMessage } from '../helpers/agentMonitoring.helpers';
import { usePageVisible } from './usePageVisible.hooks';

export const NO_MONITORING_FILTERS = { search: '', status: '', reason: '', mode: '' };

// A stable empty list: a fresh [] on each render would look like a new selection to the picker
const NO_ITEMS = [];

// State and actions of the project Monitoring page. Managing (picker, Run now, Remove) is for
// project admins, the same rule the server applies; anyone who can open the page reads it.
export const useAgentMonitoring = () => {
  const projectId = useSelectedProjectId();
  const { canManageSettings: canManage } = useCanManageProjectSettings();
  const { toastSuccess, toastError, toastInfo } = useToast();
  const [filters, setFilters] = useState(NO_MONITORING_FILTERS);
  const [filtersProjectId, setFiltersProjectId] = useState(projectId);

  // A project switch clears the filters before the first request of the new project
  if (filtersProjectId !== projectId) {
    setFiltersProjectId(projectId);
    setFilters(NO_MONITORING_FILTERS);
  }

  // One page holds the whole selection: MONITORING_VIEW_LIMIT is the cap's upper bound
  const viewArgs = { projectId, ...filters, limit: MONITORING_VIEW_LIMIT };
  // currentData is empty while another project or filter loads, so no row of another project shows
  const {
    currentData: view,
    isFetching,
    isError,
    error,
    refetch,
  } = useAgentMonitoringViewQuery(viewArgs, {
    skip: !projectId,
  });

  // Poll while agents are queued or running, in a visible tab, for at most MONITORING_POLL_MAX_MS:
  // `active` also counts scheduled items waiting for the night window, which can take hours.
  const isActive = Boolean(view?.active);
  const isPageVisible = usePageVisible();
  const [pollExpired, setPollExpired] = useState(false);
  useEffect(() => {
    setPollExpired(false);
    if (!isActive) return undefined;
    const timer = setTimeout(() => setPollExpired(true), MONITORING_POLL_MAX_MS);
    return () => clearTimeout(timer);
  }, [isActive]);
  const shouldPoll = isActive && isPageVisible && !pollExpired;
  // Backoff: each refresh that finds the job still open moves to the next, longer interval
  const [pollStep, setPollStep] = useState(0);
  const resetPolling = useCallback(() => setPollStep(0), []);
  useEffect(() => {
    if (!isActive) setPollStep(0);
  }, [isActive]);
  useEffect(() => {
    if (!shouldPoll) return undefined;
    const timer = setTimeout(
      () => setPollStep(step => Math.min(step + 1, MONITORING_POLL_INTERVALS_MS.length - 1)),
      MONITORING_POLL_INTERVALS_MS[pollStep],
    );
    return () => clearTimeout(timer);
  }, [shouldPoll, pollStep]);
  // The same args share one cache entry; this subscription only adds the polling.
  // skipPollingIfUnfocused takes effect only once the store calls setupListeners; isPageVisible above
  // is what stops the poll in a hidden tab today.
  useAgentMonitoringViewQuery(viewArgs, {
    skip: !projectId,
    pollingInterval: shouldPoll ? MONITORING_POLL_INTERVALS_MS[pollStep] : 0,
    skipPollingIfUnfocused: true,
  });

  // The picker needs the stored settings; the view rows carry them too, but not for deleted agents
  const { currentData: selection } = useMonitoredAgentsQuery(
    { projectId },
    { skip: !projectId || !canManage },
  );

  const [runNow, { isLoading: isRunning }] = useRunMonitoredAgentsNowMutation();
  const [removeAgent] = useRemoveMonitoredAgentMutation();

  useEffect(() => {
    if (isError) toastError(buildErrorMessage(error));
  }, [error, isError, toastError]);

  const handleRunNow = useCallback(
    async applicationIds => {
      resetPolling();
      try {
        const result = await runNow({ projectId, applicationIds }).unwrap();
        const message = runNowMessage(result);
        if (result?.started || result?.joined) toastSuccess(message);
        else toastInfo(message);
      } catch (runError) {
        toastError(runNowErrorMessage(runError));
      }
    },
    [runNow, projectId, toastSuccess, toastInfo, toastError, resetPolling],
  );
  const handleRunOne = useCallback(applicationId => handleRunNow([applicationId]), [handleRunNow]);
  const handleRunAll = useCallback(() => handleRunNow(), [handleRunNow]);

  const handleRemove = useCallback(
    async applicationId => {
      try {
        await removeAgent({ projectId, applicationId }).unwrap();
        toastSuccess('Removed from monitoring. Its past results are kept.');
      } catch (removeError) {
        toastError(buildErrorMessage(removeError));
      }
    },
    [removeAgent, projectId, toastSuccess, toastError],
  );

  const hasFilters = Boolean(filters.search || filters.status || filters.reason || filters.mode);
  const handleClearFilters = useCallback(() => setFilters(NO_MONITORING_FILTERS), []);
  const handleSelectStatus = useCallback(status => setFilters(prev => ({ ...prev, status })), []);
  const handleReload = useCallback(() => {
    setPollExpired(false);
    resetPolling();
    refetch();
  }, [refetch, resetPolling]);

  return {
    projectId,
    canManage,
    view,
    rows: isError ? NO_ITEMS : (view?.items ?? NO_ITEMS),
    total: view?.total ?? 0,
    isLoading: isFetching && !view,
    selection: selection?.items ?? NO_ITEMS,
    selectionLoaded: Boolean(selection),
    limit: view?.limit ?? selection?.limit ?? 0,
    historyConsent: Boolean(view?.history_consent),
    // The platform's switch for every monitoring path; an older server that does not send it is on
    monitoringEnabled: view?.monitoring_enabled !== false,
    pollIntervalMs: shouldPoll ? MONITORING_POLL_INTERVALS_MS[pollStep] : 0,
    // Agents still run but the page stopped refreshing (MONITORING_POLL_MAX_MS)
    pollExpired: isActive && pollExpired,
    handleReload,
    filters,
    hasFilters,
    setFilters,
    handleClearFilters,
    handleSelectStatus,
    isRunning,
    handleRunOne,
    handleRunAll,
    handleRemove,
  };
};
