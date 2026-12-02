import { useCallback, useEffect, useMemo, useRef } from 'react';

import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { RunHistoryApi } from '@/[fsd]/entities/run-history/api';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';

import { formatRunTimestamp } from '../helpers';
import { serializeRunHistory } from '../serialize';
import { useCloseRun, useOpenRun, useRunListPath } from './useRunNavigation.hooks';

const NO_ROWS = [];
const CONVERSATION_ID = /^\d+$/;
const RUN_UNAVAILABLE_TEXT = 'That run is no longer available.';

const identity = row => row;

/**
 * Everything the page of one run needs. The list hands its rows over in the navigation state, so a run
 * opened from it has its row at once, and previous and next walk that order. A direct link has neither:
 * the row is found in the first page of the list of `entity`, as the list page reads it (the details of
 * a conversation carry no status, schedule or duration), then in the details; an index run is found
 * among `additionalRows`. There is no order to walk. A run that cannot be found says so and returns to
 * the list.
 */
export const useRunPage = ({
  entity,
  additionalRows = NO_ROWS,
  additionalRowsLoading = false,
  decorateRow,
} = {}) => {
  const { runId } = useParams();
  const { search, state } = useLocation();
  const navigate = useNavigate();
  const { toastInfo } = useToast();
  const projectId = useSelectedProjectId();
  const listPath = useRunListPath();
  const openRun = useOpenRun();
  const handleCloseRun = useCloseRun();

  const runs = state?.runs ?? NO_ROWS;
  const isConversation = CONVERSATION_ID.test(runId ?? '');
  // The same number the chat of the run asks for, so both read one cache entry
  const conversationId = isConversation ? Number(runId) : null;
  const decorate = decorateRow ?? identity;

  const stateRow = useMemo(
    () => runs.find(candidate => String(candidate.id) === runId) ?? null,
    [runs, runId],
  );
  const additionalRow = useMemo(
    () => additionalRows.find(candidate => String(candidate.id) === runId) ?? null,
    [additionalRows, runId],
  );

  const needsList = isConversation && !stateRow && Boolean(entity?.entityId);
  const { data: listData, isError: isListError } = RunHistoryApi.useGetRunHistoryListQuery(
    {
      source: entity?.source,
      projectId,
      entityId: entity?.entityId,
      entityProjectId: entity?.entityProjectId,
      page: 0,
    },
    { skip: !needsList || !projectId },
  );
  const listRow = useMemo(() => {
    const found = listData?.rows?.find(candidate => candidate.id === conversationId);
    return found ? decorate(found) : null;
  }, [listData, conversationId, decorate]);
  const isAwaitingList = needsList && !listData && !isListError;

  // Only a run the first page does not hold needs its details for a row
  const { data: details, isError: isDetailsError } = RunHistoryApi.useGetRunHistoryDetailsQuery(
    { projectId, conversationId },
    { skip: !isConversation || Boolean(stateRow) || Boolean(listRow) || isAwaitingList || !projectId },
  );
  const detailsRow = useMemo(() => {
    const serialized = details ? serializeRunHistory(details) : null;
    return serialized ? decorate(serialized) : null;
  }, [details, decorate]);

  // An index run comes from the index query, which holds its `entry`; a conversation from the list
  const row = isConversation ? (stateRow ?? listRow ?? detailsRow) : additionalRow;
  const isMissing = isConversation ? !row && isDetailsError : !row && !additionalRowsLoading;

  const openRunIndex = runs.findIndex(candidate => String(candidate.id) === runId);
  // `replace` keeps one history entry per open run, so closing it goes back to the list
  const openRunAt = useCallback(
    index => openRun(runs[index].id, { replace: true, runs, fromList: state?.fromList ?? false }),
    [openRun, runs, state?.fromList],
  );
  const handlePrevious = useCallback(() => openRunAt(openRunIndex - 1), [openRunAt, openRunIndex]);
  const handleNext = useCallback(() => openRunAt(openRunIndex + 1), [openRunAt, openRunIndex]);

  const reportedMissingRun = useRef(null);
  useEffect(() => {
    if (!isMissing || reportedMissingRun.current === runId) return;

    reportedMissingRun.current = runId;
    toastInfo(RUN_UNAVAILABLE_TEXT);
    navigate({ pathname: listPath, search }, { replace: true });
  }, [isMissing, runId, toastInfo, navigate, listPath, search]);

  useEffect(() => {
    const handleKeyDown = event => {
      if (event.key !== 'Escape') return;
      // Let Esc close an open menu or dialog first
      if (event.defaultPrevented || document.querySelector('[role="dialog"], [role="menu"]')) return;
      handleCloseRun();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleCloseRun]);

  const runDate = formatRunTimestamp(row?.created_at);

  return {
    conversationId,
    row,
    isConversation,
    // The crumb names the run after its date once the run is known
    currentLabel: row ? runDate : undefined,
    runViewProps: {
      runDate,
      selectedRow: row,
      openRunIndex,
      totalRuns: runs.length,
      onPrevious: handlePrevious,
      onNext: handleNext,
      onCloseRun: handleCloseRun,
    },
  };
};
