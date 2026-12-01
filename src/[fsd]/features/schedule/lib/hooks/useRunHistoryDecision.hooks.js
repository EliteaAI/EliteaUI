import { useMemo } from 'react';

import {
  getRunHistoryDeciderId,
  getRunHistoryDecisionNote,
  isTestRunRow,
} from '../helpers/waitingRun.helpers';
import { useWaitingRunDecision } from './useWaitingRunDecision.hooks';

/**
 * The decision of a waiting run for the open row of Run History: the same call as the waiting card, for the user
 * `getRunHistoryDeciderId` names. Returns `onHitlResume` for that user, and `undefined` for any other viewer, so the
 * buttons stay disabled. `hitlNote` says why when a viewer may not decide a waiting Test run or schedule run.
 * The chat of the run holds the buttons while a decision is on its way.
 */
export const useRunHistoryDecision = ({ row, onDecided }) => {
  const deciderId = getRunHistoryDeciderId(row);
  const isDraftRun = isTestRunRow(row);
  // Primitives only, so a reloaded list that rebuilds the row keeps one handler. No `schedule` is passed on
  // purpose: the no-chat branch of `useWaitingRunDecision` needs `schedule` and `runId`, and `handleHitlResume`
  // sends neither. Run History gives the handler only when the open run has a conversation id, so that branch
  // never runs here.
  const run = useMemo(() => ({ decider_id: deciderId, isDraftRun }), [deciderId, isDraftRun]);
  const onHitlResume = useWaitingRunDecision({ run, onDecided });

  return {
    onHitlResume,
    hitlNote: onHitlResume ? null : getRunHistoryDecisionNote(row),
  };
};
