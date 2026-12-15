import { useMemo } from 'react';

import {
  useAnalyticsAgentDetailQuery,
  useAnalyticsAgentRunsQuery,
  useAnalyticsCostsQuery,
  useAnalyticsSkillDetailQuery,
  useAnalyticsToolDetailQuery,
  useAnalyticsToolsQuery,
  useAnalyticsUserDetailQuery,
} from '@/[fsd]/features/settings/api/analyticsApi';

import { parseSkillId } from '../helpers/analyticsEntityCard.helpers.js';
import { normalizeName } from '../helpers/analyticsLists.helpers.js';
import {
  toAgentCard,
  toAgentRuns,
  toKindById,
  toSkillCard,
  toToolCard,
  toToolRows,
  toUserCard,
} from '../serialize/analyticsLists.serialize.js';
import { useAnalyticsAllPages } from './useAnalyticsAllPages.hooks.js';
import { useBounds } from './useAnalyticsLists.hooks.js';

const HTTP_NOT_FOUND = 404;

const insideRow = (rows, name) =>
  toToolRows({ rows: rows ?? [] }).find(row => normalizeName(row.name) === normalizeName(name));

const statusOf = query => {
  const isNotFound = query.error?.status === HTTP_NOT_FOUND;
  return { isNotFound, isError: Boolean(query.error) && !isNotFound };
};

// The card behind a row of Agents & Pipelines, Skills, Tools or Users: its numbers for the range and for the days before
// it. A row with no activity in a range is a 404 there: in the range before that only means «nothing to compare with».
// Every hook runs; the ones of the other kinds are skipped, as hooks cannot be called by a condition.
export const useAnalyticsEntityCard = ({ projectId, range, tab, id, withPrevious }) => {
  const { args, previousArgs } = useBounds(projectId, range, withPrevious);
  const ready = Boolean(projectId && id);
  const skip = kind => !ready || tab !== kind;
  const skipBefore = kind => skip(kind) || !withPrevious;

  const skill = parseSkillId(id ?? '');

  const agent = useAnalyticsAgentDetailQuery({ ...args, entityId: id }, { skip: skip('agents') });
  const agentBefore = useAnalyticsAgentDetailQuery(
    { ...previousArgs, entityId: id },
    { skip: skipBefore('agents') },
  );
  const skillNow = useAnalyticsSkillDetailQuery({ ...args, ...skill }, { skip: skip('skills') });
  const skillBefore = useAnalyticsSkillDetailQuery(
    { ...previousArgs, ...skill },
    { skip: skipBefore('skills') },
  );
  const tool = useAnalyticsToolDetailQuery({ ...args, toolName: id }, { skip: skip('tools') });
  const toolBefore = useAnalyticsToolDetailQuery(
    { ...previousArgs, toolName: id },
    { skip: skipBefore('tools') },
  );
  const user = useAnalyticsUserDetailQuery({ ...args, userId: id }, { skip: skip('users') });
  const userBefore = useAnalyticsUserDetailQuery(
    { ...previousArgs, userId: id },
    { skip: skipBefore('users') },
  );

  // The runs of an agent or a pipeline
  const runsArgs = useMemo(
    () => ({ ...args, entityId: id, sortBy: 'started_at', sortOrder: 'desc' }),
    [args, id],
  );
  const runs = useAnalyticsAllPages(useAnalyticsAgentRunsQuery, runsArgs, skip('agents'));

  // How often an agent ran as a tool of another agent, and which agents called it: the tool row with its name
  const tools = useAnalyticsAllPages(useAnalyticsToolsQuery, args, skip('agents'));
  const toolsBefore = useAnalyticsAllPages(useAnalyticsToolsQuery, previousArgs, skipBefore('agents'));
  const agentName = agent.currentData?.entity_name;
  const insideTool = useMemo(() => insideRow(tools.data?.rows, agentName), [tools.data, agentName]);
  const insideBefore = useMemo(
    () => insideRow(toolsBefore.data?.rows, agentName),
    [toolsBefore.data, agentName],
  );
  const caller = useAnalyticsToolDetailQuery(
    { ...args, toolName: insideTool?.name },
    { skip: skip('agents') || !insideTool },
  );

  // The agents a card lists are agents or pipelines: their type comes from the costs answer, by id
  const costs = useAnalyticsCostsQuery(args, { skip: !ready });
  const kindById = useMemo(() => toKindById(costs.currentData), [costs.currentData]);
  const callers = useMemo(
    () => toToolCard(caller.currentData, kindById)?.agents ?? [],
    [caller.currentData, kindById],
  );

  const current = { agents: agent, skills: skillNow, tools: tool, users: user }[tab];
  const previous = { agents: agentBefore, skills: skillBefore, tools: toolBefore, users: userBefore }[tab];
  const build = { agents: toAgentCard, skills: toSkillCard, tools: toToolCard, users: toUserCard }[tab];

  const card = useMemo(
    () => build?.(current?.currentData, kindById) ?? null,
    [build, current?.currentData, kindById],
  );
  const before = useMemo(
    () => build?.(previous?.currentData, kindById) ?? null,
    [build, previous?.currentData, kindById],
  );
  const agentRuns = useMemo(() => (runs.data ? toAgentRuns({ rows: runs.data.rows }) : null), [runs.data]);

  return {
    card,
    before,
    runs: tab === 'agents' ? agentRuns : (card?.recent ?? []),
    runsTruncated: tab === 'agents' && Boolean(runs.data?.truncated),
    runsTotal: runs.data?.total ?? 0,
    callers,
    inside: insideTool?.runs ?? 0,
    insideBefore: insideBefore?.runs ?? 0,
    ...(current ? statusOf(current) : { isNotFound: false, isError: false }),
  };
};
