import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useLocation, useSearchParams } from 'react-router-dom';

import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { useApplicationDetailsQuery } from '@/api/applications';
import { SearchParams } from '@/common/constants';

import { mergeRuns } from '../helpers/scheduleRunsCard.helpers';
import { findWaitingRun } from '../helpers/waitingRun.helpers';
import {
  useDraftTestRuns,
  useScheduleRuns,
  useScheduleRunsLoaded,
  useScheduleRunsTotal,
} from './useScheduleRuns.hooks';

const matches = query => window.matchMedia?.(query).matches === true;
const scrollBehavior = () => (matches('(prefers-reduced-motion: reduce)') ? 'auto' : 'smooth');

/**
 * The state of the Runs card of the schedule pages: the saved schedule's runs and the Test runs of the unsaved
 * form in one list and the one run that is open. A new page has no `scheduleId` yet.
 * For a toolkit index `applicationId` is the toolkit id and `indexName` names the index.
 * Test runs that were already on the server when the page opened stay out of the card (see `mergeRuns`).
 */
export const useScheduleRunsView = (scheduleId, applicationId, indexName) => {
  const projectId = useSelectedProjectId();
  const savedRuns = useScheduleRuns(scheduleId);
  const isSaved = scheduleId != null;
  const [searchParams] = useSearchParams();
  const { hash, key: locationKey } = useLocation();
  const linkedTestRunId = isSaved ? searchParams.get(SearchParams.TestRunId) : null;
  const {
    rows: draftRuns,
    loaded: draftLoaded,
    failed: draftFailed,
    settled: draftSettled,
  } = useDraftTestRuns(applicationId, isSaved && linkedTestRunId == null, indexName);
  const runsLoaded = useScheduleRunsLoaded(scheduleId);
  const savedTotal = useScheduleRunsTotal(scheduleId);
  // The approval notice links here with the conversation of the waiting run
  const linkedConversationId = searchParams.get(SearchParams.HistoryRunId);
  // undefined: nothing chosen yet, so the notice link decides; null: all cards closed
  const [chosenRunId, setChosenRunId] = useState();
  const cardRef = useRef(null);

  // The draft runs of an earlier visit are not part of this page: the newest id seen at the first load is the
  // baseline for this entity
  const targetKey = `${applicationId}:${indexName ?? ''}`;
  const [baseline, setBaseline] = useState({ targetKey: null, id: 0 });
  useEffect(() => {
    // A failed first list counts as an empty one, so every later run is new
    if (!draftLoaded && !draftFailed) return;
    setBaseline(current =>
      current.targetKey === targetKey
        ? current
        : { targetKey, id: draftRuns.reduce((max, run) => Math.max(max, run.id), 0) },
    );
  }, [targetKey, draftLoaded, draftFailed, draftRuns]);

  const { currentData: details } = useApplicationDetailsQuery(
    { projectId, applicationId },
    { skip: !projectId || applicationId == null || !!indexName },
  );
  const versionNames = useMemo(
    () => Object.fromEntries((details?.versions ?? []).map(version => [version.id, version.name])),
    [details],
  );

  const linkedTestRun = useMemo(
    () => (linkedTestRunId == null ? undefined : draftRuns.find(run => String(run.id) === linkedTestRunId)),
    [draftRuns, linkedTestRunId],
  );
  const runs = useMemo(() => {
    if (isSaved) return linkedTestRun ? [linkedTestRun, ...savedRuns] : savedRuns;
    return mergeRuns(savedRuns, baseline.targetKey === targetKey ? draftRuns : [], baseline.id);
  }, [isSaved, linkedTestRun, savedRuns, draftRuns, targetKey, baseline]);
  const draftCount = runs.length - savedRuns.length;
  const total = Number.isFinite(savedTotal)
    ? savedTotal + draftCount
    : scheduleId == null
      ? runs.length
      : undefined;

  // A run the user starts (Test Run, Run Now) opens by itself, so its log shows at once. A scheduled run that
  // starts meanwhile must not close the card the user reads.
  const newestRunId = (isSaved ? savedRuns : runs)[0]?.id;
  const previousNewestId = useRef(newestRunId);
  const expectingRun = useRef(false);
  const expectRun = useCallback(() => {
    expectingRun.current = true;
  }, []);
  // A start that failed must not leave the card waiting for a run
  const cancelExpectRun = useCallback(() => {
    expectingRun.current = false;
  }, []);
  useEffect(() => {
    if (newestRunId !== previousNewestId.current && newestRunId != null && expectingRun.current) {
      expectingRun.current = false;
      setChosenRunId(newestRunId);
    }
    previousNewestId.current = newestRunId;
  }, [newestRunId]);

  useEffect(() => {
    if (linkedTestRunId != null) setChosenRunId(undefined);
  }, [linkedTestRunId, locationKey]);

  const linkedRun =
    linkedConversationId != null && runs.find(run => String(run.conversation_id) === linkedConversationId);
  // Nothing chosen yet: the Test run of the URL, else the linked run, else the run that waits for a decision
  const expandedRunId =
    chosenRunId === undefined ? (linkedTestRun ?? (linkedRun || findWaitingRun(runs)))?.id : chosenRunId;

  const onExpand = useCallback(
    runId => setChosenRunId(runId === expandedRunId ? null : runId),
    [expandedRunId],
  );

  // A #runs, history_run_id or test_run_id link brings the card into view once the runs are there
  const handledLink = useRef(null);
  useEffect(() => {
    if (hash !== '#runs' && linkedConversationId == null && linkedTestRunId == null) {
      handledLink.current = null;
      return;
    }
    const testRunLink = linkedTestRunId == null ? '' : `${linkedTestRunId}|${locationKey}`;
    const key = `${hash}|${linkedConversationId}|${testRunLink}`;
    if (!runsLoaded || !draftSettled || handledLink.current === key) return;
    handledLink.current = key;
    cardRef.current?.scrollIntoView?.({ behavior: scrollBehavior(), block: 'start' });
    cardRef.current?.focus?.({ preventScroll: true });
  }, [hash, linkedConversationId, linkedTestRunId, locationKey, runsLoaded, draftSettled]);

  return {
    runs,
    total,
    versionNames,
    expandedRunId,
    onExpand,
    expectRun,
    cancelExpectRun,
    draftSettled,
    cardRef,
  };
};
