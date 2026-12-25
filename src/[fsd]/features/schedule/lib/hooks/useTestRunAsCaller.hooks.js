import { useCallback, useState } from 'react';

import { useLocation, useSearchParams } from 'react-router-dom';

import { APPROVAL_RULE, useStartDraftTestRunMutation } from '@/[fsd]/entities/schedule';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { SearchParams } from '@/common/constants';

import { buildEditValues, toCreateBody } from '../helpers';
import { DRAFT_TEST_ERROR, TEST_RUN_UNAVAILABLE } from './useScheduleSave.hooks';

// Server text reaches the page for 400 and 409 only (the project does not allow the approval rule, or a Test run
// is active). The unavailable-server code gets a fixed text, as the Test Run of the form does.
const testRunErrorText = error => {
  if (error?.status === 503 && error?.data?.code === DRAFT_TEST_ERROR.UNAVAILABLE)
    return TEST_RUN_UNAVAILABLE;
  if ([400, 409].includes(error?.status) && error.data?.error) return error.data.error;
  return 'Failed to start the test run';
};

const getOwnActiveRunId = (error, schedule) =>
  error?.status === 409 && error.data?.code === 'run_active' && schedule.application_id != null
    ? error.data.active_run_id
    : undefined;

/**
 * Starts a Test run of a saved schedule as the viewer. The body is the Save body of the schedule with the rule
 * `pause_and_ask` and no `enabled`, so the server runs it as a run with no schedule row. It acts as the caller,
 * and a run that waits on the schedule does not block it. `start()` resolves true when the run started, false after a failure (a toast names it).
 */
export const useTestRunAsCaller = schedule => {
  const projectId = useSelectedProjectId();
  const { toastError, toastInfo, toastSuccess } = useToast();
  const { state } = useLocation();
  const [, setSearchParams] = useSearchParams();
  const [startDraftTestRun] = useStartDraftTestRunMutation();
  const [pending, setPending] = useState(false);

  const start = useCallback(async () => {
    const startedOn = window.location.pathname;
    const showRun = runId => {
      const hasLeftPage = window.location.pathname !== startedOn;
      if (runId == null || hasLeftPage) return;
      setSearchParams(
        current => {
          const next = new URLSearchParams(current);
          next.set(SearchParams.TestRunId, String(runId));
          return next;
        },
        { replace: true, state },
      );
    };
    setPending(true);
    try {
      // The owner's consent to run without asking and the enabled flag stay behind: the caller's run always asks
      const values = {
        ...buildEditValues(schedule).values,
        approval_rule: APPROVAL_RULE.PAUSE_AND_ASK,
        enabled: undefined,
      };
      const { run_id: runId } = await startDraftTestRun({ projectId, ...toCreateBody(values) }).unwrap();
      showRun(runId);
      toastSuccess('Test run started as you');
      return true;
    } catch (error) {
      const activeRunId = getOwnActiveRunId(error, schedule);
      if (activeRunId == null) toastError(testRunErrorText(error));
      else {
        showRun(activeRunId);
        toastInfo(`You already have an active Test run of this ${schedule.entity_type}`);
      }
      return false;
    } finally {
      setPending(false);
    }
  }, [schedule, projectId, startDraftTestRun, state, setSearchParams, toastError, toastInfo, toastSuccess]);

  return { start, pending };
};
