import { useCallback } from 'react';

import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';

import { useRunMonitoredAgentsNowMutation } from '../../api/agentMonitoringApi';
import { runNowErrorMessage, runNowMessage } from '../helpers/agentMonitoring.helpers';

// Run now for the given agents (all monitored ones without a list) and its outcome as a toast: a started or joined
// job is a success, anything else (cooling down, already queued) is information, a refusal is explained.
// `onBeforeRun` is called before the request, e.g. to restart a poll.
export const useRunMonitoredAgents = ({ onBeforeRun } = {}) => {
  const projectId = useSelectedProjectId();
  const { toastSuccess, toastError, toastInfo } = useToast();
  const [runNow, { isLoading: isRunning }] = useRunMonitoredAgentsNowMutation();

  const run = useCallback(
    async applicationIds => {
      onBeforeRun?.();
      try {
        const result = await runNow({ projectId, applicationIds }).unwrap();
        const message = runNowMessage(result);
        if (result?.started || result?.joined) toastSuccess(message);
        else toastInfo(message);
      } catch (runError) {
        toastError(runNowErrorMessage(runError));
      }
    },
    [onBeforeRun, runNow, projectId, toastSuccess, toastInfo, toastError],
  );

  return { run, isRunning };
};
