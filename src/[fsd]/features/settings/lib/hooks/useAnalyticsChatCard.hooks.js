import { useMemo } from 'react';

import {
  useAnalyticsChatDetailQuery,
  useAnalyticsChatRunsQuery,
} from '@/[fsd]/features/settings/api/analyticsApi';

import { toChatCard, toChatResponses } from '../serialize/analyticsLists.serialize.js';
import { useAnalyticsAllPages } from './useAnalyticsAllPages.hooks.js';
import { useBounds } from './useAnalyticsLists.hooks.js';

const HTTP_NOT_FOUND = 404;

// The card behind a chat: its numbers for the range and for the days before it, and every response in the range.
// A chat with no response in a range is a 404 there: in the range before that only means «nothing to compare with».
export const useAnalyticsChatCard = ({ projectId, range, conversationUuid, withPrevious }) => {
  const { args, previousArgs } = useBounds(projectId, range, withPrevious);
  const skip = !projectId || !conversationUuid;

  const current = useAnalyticsChatDetailQuery({ ...args, conversationUuid }, { skip });
  const before = useAnalyticsChatDetailQuery(
    { ...previousArgs, conversationUuid },
    { skip: skip || !withPrevious },
  );

  const runsArgs = useMemo(
    () => ({ ...args, conversationUuid, sortBy: 'started_at', sortOrder: 'desc' }),
    [args, conversationUuid],
  );
  const runs = useAnalyticsAllPages(useAnalyticsChatRunsQuery, runsArgs, skip);

  const card = useMemo(() => toChatCard(current.currentData), [current.currentData]);
  const cardBefore = useMemo(() => toChatCard(before.currentData), [before.currentData]);
  const responses = useMemo(
    () => (runs.data ? toChatResponses({ rows: runs.data.rows }) : null),
    [runs.data],
  );

  const isNotFound = current.error?.status === HTTP_NOT_FOUND;
  const isError = Boolean(current.error) && !isNotFound;

  return {
    card,
    before: cardBefore,
    responses,
    responsesTruncated: Boolean(runs.data?.truncated),
    responsesTotal: runs.data?.total ?? 0,
    isFetching: current.isFetching || before.isFetching,
    isNotFound,
    isError,
  };
};
