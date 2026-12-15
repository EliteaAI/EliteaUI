import { useEffect, useMemo, useState } from 'react';

import {
  useAnalyticsActivityQuery,
  useAnalyticsAgentsQuery,
  useAnalyticsChatsQuery,
  useAnalyticsChatsSummaryQuery,
  useAnalyticsCostsQuery,
  useAnalyticsSkillsQuery,
  useAnalyticsToolsQuery,
  useAnalyticsUsersQuery,
  useProjectAnalyticsQuery,
} from '@/[fsd]/features/settings/api/analyticsApi';

import { toValidISOString } from '../helpers/analyticsCommon.helpers.js';
import { previousRange } from '../helpers/analyticsPeriod.helpers.js';
import {
  toActivityRows,
  toAgentRows,
  toChatRows,
  toChatSummary,
  toKindById,
  toSkillRows,
  toToolRows,
  toUserRows,
} from '../serialize/analyticsLists.serialize.js';
import { toHealth } from '../serialize/analyticsOverview.serialize.js';
import { useAnalyticsCollection } from './useAnalyticsAllPages.hooks.js';

// The bounds of a range as the endpoints take them
export const useBounds = (projectId, range, withPrevious) => {
  const rangeBefore = useMemo(() => previousRange(range), [range]);
  const args = useMemo(
    () => ({ projectId, dateFrom: toValidISOString(range.from), dateTo: toValidISOString(range.to) }),
    [projectId, range],
  );
  const previousArgs = useMemo(
    () => ({
      projectId,
      dateFrom: toValidISOString(rangeBefore.from),
      dateTo: toValidISOString(rangeBefore.to),
    }),
    [projectId, rangeBefore],
  );
  return { args, previousArgs, rangeBefore, withPrevious };
};

// How much of the list is on screen: the list endpoints are read up to a cap, a longer list is cut
const cutOf = shown => ({ total: shown?.current?.total ?? 0, truncated: Boolean(shown?.current?.truncated) });

const mapPair = (shown, toRows) =>
  shown && { current: toRows(shown.current), before: shown.before ? toRows(shown.before) : null };

// Agents & Pipelines: the rows of the two periods, typed by the costs answer, and the tool rows
// (an agent called as a tool by another agent is counted there)
export const useAnalyticsAgentsList = ({ projectId, range, skip, withPrevious }) => {
  const { args, previousArgs } = useBounds(projectId, range, withPrevious);
  const lists = useAnalyticsCollection({
    useQuery: useAnalyticsAgentsQuery,
    args,
    previousArgs,
    skip,
    withPrevious,
  });
  const tools = useAnalyticsCollection({
    useQuery: useAnalyticsToolsQuery,
    args,
    previousArgs,
    skip,
    withPrevious,
  });
  const costs = useAnalyticsCostsQuery(args, { skip: skip || !projectId });
  const kinds = useMemo(() => toKindById(costs.currentData), [costs.currentData]);

  const { shown } = lists;
  const rows = useMemo(
    () => mapPair(shown, answer => toAgentRows({ rows: answer.rows }, kinds)),
    [shown, kinds],
  );
  const toolRows = useMemo(
    () => mapPair(tools.shown, answer => toToolRows({ rows: answer.rows })),
    [tools.shown],
  );

  // One object per pair of answers: the Health hook waits for it in an effect
  const cut = useMemo(() => cutOf(shown), [shown]);
  const data = useMemo(
    () => (rows && toolRows ? { rows, tools: toolRows, cut } : null),
    [rows, toolRows, cut],
  );

  return {
    data,
    isFetching: lists.isFetching || tools.isFetching || costs.isFetching,
    isError: lists.isError || tools.isError,
  };
};

export const useAnalyticsSkillsList = ({ projectId, range, skip, withPrevious }) => {
  const { args, previousArgs } = useBounds(projectId, range, withPrevious);
  const { shown, isFetching, isError } = useAnalyticsCollection({
    useQuery: useAnalyticsSkillsQuery,
    args,
    previousArgs,
    skip,
    withPrevious,
  });
  const rows = useMemo(() => mapPair(shown, answer => toSkillRows({ rows: answer.rows })), [shown]);
  const cut = useMemo(() => cutOf(shown), [shown]);
  const data = useMemo(() => rows && { rows, cut }, [rows, cut]);
  return { data, isFetching, isError };
};

export const useAnalyticsToolsList = ({ projectId, range, skip, withPrevious }) => {
  const { args, previousArgs } = useBounds(projectId, range, withPrevious);
  const { shown, isFetching, isError } = useAnalyticsCollection({
    useQuery: useAnalyticsToolsQuery,
    args,
    previousArgs,
    skip,
    withPrevious,
  });
  const rows = useMemo(() => mapPair(shown, answer => toToolRows({ rows: answer.rows })), [shown]);
  const agents = useAnalyticsCollection({
    useQuery: useAnalyticsAgentsQuery,
    args,
    previousArgs: args,
    skip,
    withPrevious: false,
  });
  const kinds = useAnalyticsCostsQuery(args, { skip: skip || !projectId });
  const kindOfAgent = useMemo(() => toKindById(kinds.currentData), [kinds.currentData]);
  const agentRows = useMemo(
    () => agents.shown && toAgentRows({ rows: agents.shown.current.rows }, kindOfAgent),
    [agents.shown, kindOfAgent],
  );
  const cut = useMemo(() => cutOf(shown), [shown]);
  const data = useMemo(() => rows && { rows, agents: agentRows ?? [], cut }, [rows, agentRows, cut]);
  return {
    // `agents` names the tools that are agents or pipelines called by another agent
    data,
    isFetching: isFetching || agents.isFetching,
    isError,
  };
};

// Chats: the page's rows of both periods, the summary of both (with the day by day series)
export const useAnalyticsChatsList = ({ projectId, range, skip, withPrevious }) => {
  const { args, previousArgs } = useBounds(projectId, range, withPrevious);
  const lists = useAnalyticsCollection({
    useQuery: useAnalyticsChatsQuery,
    args,
    previousArgs,
    skip,
    withPrevious,
  });
  const summaryArgs = useMemo(() => ({ ...args, includeDaily: true }), [args]);
  const summaryPreviousArgs = useMemo(() => ({ ...previousArgs, includeDaily: true }), [previousArgs]);
  const current = useAnalyticsChatsSummaryQuery(summaryArgs, { skip: skip || !projectId });
  const before = useAnalyticsChatsSummaryQuery(summaryPreviousArgs, {
    skip: skip || !projectId || !withPrevious,
  });

  const rows = useMemo(
    () => mapPair(lists.shown, answer => toChatRows({ rows: answer.rows })),
    [lists.shown],
  );
  const summary = useMemo(
    () => ({
      current: current.currentData && toChatSummary(current.currentData),
      before: before.currentData ? toChatSummary(before.currentData) : null,
    }),
    [current.currentData, before.currentData],
  );
  const ready = rows && summary.current && (!withPrevious || summary.before);
  const cut = useMemo(() => cutOf(lists.shown), [lists.shown]);
  const data = useMemo(() => (ready ? { rows, summary, cut } : null), [ready, rows, summary, cut]);
  return {
    data,
    isFetching: lists.isFetching || current.isFetching || before.isFetching,
    isError: lists.isError || current.isError || before.isError,
  };
};

// Users: the rows of both periods and the active users by day, week or month and role
export const useAnalyticsUsersList = ({ projectId, range, skip, withPrevious, grain, role }) => {
  const { args, previousArgs } = useBounds(projectId, range, withPrevious);
  const lists = useAnalyticsCollection({
    useQuery: useAnalyticsUsersQuery,
    args,
    previousArgs,
    skip,
    withPrevious,
  });
  const activityArgs = useMemo(
    () => ({ ...args, granularity: grain, roles: role === 'all' ? [] : [role] }),
    [args, grain, role],
  );
  const activityBefore = useMemo(
    () => ({ ...previousArgs, granularity: 'day', roles: role === 'all' ? [] : [role] }),
    [previousArgs, role],
  );
  const activity = useAnalyticsActivityQuery(activityArgs, { skip: skip || !projectId });
  const activityPrevious = useAnalyticsActivityQuery(activityBefore, {
    skip: skip || !projectId || !withPrevious,
  });

  const rows = useMemo(
    () => mapPair(lists.shown, answer => toUserRows({ rows: answer.rows })),
    [lists.shown],
  );
  const data = useMemo(
    () =>
      rows && activity.currentData
        ? {
            rows,
            cut: cutOf(lists.shown),
            activity: toActivityRows(activity.currentData),
            activityBefore: activityPrevious.currentData
              ? toActivityRows(activityPrevious.currentData)
              : null,
            roles: activity.currentData?.available_roles ?? [],
          }
        : null,
    [rows, lists.shown, activity.currentData, activityPrevious.currentData],
  );

  return {
    data,
    isFetching: lists.isFetching || activity.isFetching || activityPrevious.isFetching,
    isError: lists.isError || activity.isError,
  };
};

// Health: the failure counts of both periods by type, with the agents and tools rows for «What fails most»
export const useAnalyticsHealth = ({ projectId, range, skip, withPrevious }) => {
  const { args, previousArgs } = useBounds(projectId, range, withPrevious);
  const core = useProjectAnalyticsQuery(args, { skip: skip || !projectId });
  const coreBefore = useProjectAnalyticsQuery(previousArgs, { skip: skip || !projectId || !withPrevious });
  const agents = useAnalyticsAgentsList({ projectId, range, skip, withPrevious: false });

  // The payload is kept with the arguments it was read for and given out only for them, so the failures of the
  // project or range before never stay on screen while the current ones load
  const key = useMemo(
    () => JSON.stringify([args, previousArgs, withPrevious]),
    [args, previousArgs, withPrevious],
  );
  const [last, setLast] = useState(null);
  const fetching = core.isFetching || coreBefore.isFetching || agents.isFetching;
  useEffect(() => {
    if (fetching || !core.currentData || !agents.data) return;
    setLast({
      key,
      health: {
        current: toHealth(core.currentData),
        before: coreBefore.currentData ? toHealth(coreBefore.currentData) : null,
        agents: agents.data.rows.current,
        tools: agents.data.tools.current,
      },
    });
  }, [key, fetching, core.currentData, coreBefore.currentData, agents.data]);

  return {
    data: last?.key === key ? last.health : null,
    isFetching: fetching,
    isError: core.isError || agents.isError,
  };
};
