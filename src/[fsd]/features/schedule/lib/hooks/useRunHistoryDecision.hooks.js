import { useCallback, useMemo, useState } from 'react';

import { getRunHistoryDeciderId, getRunHistoryDecisionNote } from '../helpers/waitingRun.helpers';
import { useWaitingRunDecision } from './useWaitingRunDecision.hooks';

/**
 * The decision of a waiting run for the open row of Run History: the same call as the waiting card, for the user
 * `getRunHistoryDeciderId` names. Returns `onHitlResume` for that user, and `undefined` for any other viewer, so the
 * buttons stay disabled. `hitlNote` says why when a viewer may not decide a waiting Test run or schedule run.
 * While a decision is on its way `onHitlResume` is `undefined` too, so a second click cannot send it again.
 */
export const useRunHistoryDecision = ({ row, onDecided }) => {
  const deciderId = getRunHistoryDeciderId(row);
  // A Test run has a run record without a schedule
  const isDraftRun = Boolean(row?.schedule_run) && row.schedule_run.schedule_id == null;
  // Primitives only, so a reloaded list that rebuilds the row keeps one handler
  const run = useMemo(() => ({ decider_id: deciderId, isDraftRun }), [deciderId, isDraftRun]);
  const decide = useWaitingRunDecision({ run, onDecided });
  const [deciding, setDeciding] = useState(false);

  const onHitlResume = useCallback(
    async request => {
      setDeciding(true);
      try {
        await decide(request);
      } finally {
        setDeciding(false);
      }
    },
    [decide],
  );

  return {
    onHitlResume: decide && !deciding ? onHitlResume : undefined,
    hitlNote: decide ? null : getRunHistoryDecisionNote(row),
  };
};
