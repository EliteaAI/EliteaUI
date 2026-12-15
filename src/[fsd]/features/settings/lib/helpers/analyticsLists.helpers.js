import { delta, duration, int, money, percent, share, short } from './analyticsFormat.helpers.js';
import { shortDate } from './analyticsPeriod.helpers.js';

// What the six list tabs add up and show. Rows come from AnalyticsListsSerialize.

export const SLOW_MS = 20000;
export const FAILED_SHARE_ALERT = 10;

export const sum = (rows, key) => rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);

export const normalizeName = name =>
  String(name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

// How often an agent or a pipeline ran as a tool of another agent: the tool row with its name
export const insideRuns = (row, tools) =>
  tools.find(tool => normalizeName(tool.name) === normalizeName(row.name))?.runs || 0;

// Uses of agents: their own runs, those in other agents and chats, or both
export const agentUses = (rows, tools, mode) =>
  rows.reduce(
    (total, row) =>
      total + (mode === 'inside' ? 0 : row.runs) + (mode === 'own' ? 0 : insideRuns(row, tools)),
    0,
  );

export const skillUses = (rows, mode) =>
  (mode === 'inside' ? 0 : sum(rows, 'runs')) + (mode === 'own' ? 0 : sum(rows, 'inAgents'));

export const averageTime = rows =>
  sum(rows, 'runs') ? rows.reduce((total, row) => total + row.ms * row.runs, 0) / sum(rows, 'runs') : 0;

// «▲ +12% vs 140», or a plain note when nothing was there before. `format` shows the previous value.
export const comparison = (current, previous, days, format = int, kind = 'good') => {
  if (!previous)
    return current
      ? { text: `none in the previous ${days === 1 ? 'day' : `${days} days`}`, tone: 'flat', arrow: '' }
      : null;
  // From almost nothing to a visible amount: a ratio of thousands says nothing
  if (format === money && previous < 0.01 && current >= 0.01)
    return { text: 'from', rest: ` ${format(previous)}`, tone: 'up', arrow: '▲ ' };
  const result = delta(current, previous, kind);
  return result.text === 'no change'
    ? { ...result, text: 'same as before' }
    : { ...result, rest: ` vs ${format(previous)}` };
};

// The share of failed calls changed by more than a point
export const failureChange = (current, previous) => {
  const rate = share(current[0], current[1]);
  const was = share(previous[0], previous[1]);
  const moved = Math.abs(rate - was) > 1;
  return {
    text: `${moved ? 'from' : 'was'} ${percent(was)}`,
    tone: rate > was + 1 ? 'bad' : rate < was - 1 ? 'down' : 'flat',
    arrow: rate > was + 1 ? '▲ ' : rate < was - 1 ? '▼ ' : '',
  };
};

export const timeChange = (current, previous) => {
  if (!previous) return null;
  const moved = current > previous * 1.05 || current < previous * 0.95;
  return {
    text: `${moved ? 'from' : 'was'} ${duration(previous)}`,
    tone: current > previous * 1.05 ? 'up' : current < previous * 0.95 ? 'down' : 'flat',
    arrow: current > previous * 1.05 ? '▲ ' : current < previous * 0.95 ? '▼ ' : '',
  };
};

export const onDay = value => (value ? shortDate(String(value).slice(0, 10)) : '—');

// ----- columns -----------------------------------------------------------------------------------------------

const PART_LABELS = ['Input', 'Output', 'Cache read', 'Cache write'];

export const column = (key, label, width, value, format = int, extra = {}) => ({
  key,
  label,
  width,
  value,
  format: row => format(value(row), row),
  ...extra,
});

const number = (key, label, width = 84) => column(key, label, width, row => row[key]);

// Count and share of a row; a row with nothing to divide by has no value (it sorts last)
const failed = (of = 'runs') =>
  column('failed', 'Failed', 98, row => (row[of] ? row.failed : -1), int, { cell: 'failed', of });

const time = column('ms', 'Avg time', 90, row => row.ms, duration);

const last = label => column('last', label, 100, row => row.last || '', onDay);

// A skill's cost and time exist only for its own runs; its uses in agents are paid by the agent
const ownOnly = columns =>
  columns.map(item => ({
    ...item,
    value: row => (row.runs ? item.value(row) : -1),
    format: row => (row.runs ? item.format(row) : '—'),
  }));

const costColumns = () => [
  column('cost', 'Spent', 84, row => row.cost, money),
  ...PART_LABELS.map((label, i) =>
    column(['in', 'out', 'cr', 'cw'][i], label, i > 1 ? 110 : 84, row => row.costParts[i], money),
  ),
];

const tokenColumns = () => [
  column('tokens', 'Total', 84, row => row.tokens, short),
  ...PART_LABELS.map((label, i) =>
    column(['in', 'out', 'cr', 'cw'][i], label, i > 1 ? 110 : 84, row => row.tokenParts[i], short),
  ),
];

export const SORT_BY_DEFAULT = {
  agents: 'runs',
  skills: 'runs',
  tools: 'runs',
  chats: 'cost',
  users: 'llm',
  worst: 'failed',
};

export const NAME_LABELS = {
  agents: 'Name',
  skills: 'Skill',
  tools: 'Tool',
  chats: 'Chat',
  users: 'User',
  worst: 'Name',
};

// kind: 'usage' | 'cost' | 'tokens'; tools: the tool rows (the agents tab counts uses in other agents)
export const listColumns = (tab, set, tools = []) => {
  const cost = costColumns();
  if (set !== 'usage') {
    const columns =
      set === 'tokens'
        ? tokenColumns()
        : tab === 'chats'
          ? [
              cost[0],
              column('perResponse', 'Per response', 118, row => row.perResponse, money),
              ...cost.slice(1),
            ]
          : cost;
    return tab === 'skills' ? ownOnly(columns) : columns;
  }
  switch (tab) {
    case 'agents':
      return [
        number('runs', 'Runs', 72),
        column('inside', 'In agents & chats', 150, row => insideRuns(row, tools)),
        failed('runs'),
        cost[0],
        time,
        number('users', 'Users', 72),
      ];
    case 'skills':
      return [
        number('runs', 'Runs', 76),
        number('inAgents', 'In agents & chats', 150),
        failed('runs'),
        ...ownOnly([cost[0], time]),
        number('users', 'Users', 68),
        last('Last used'),
      ];
    case 'tools':
      return [
        number('runs', 'Calls', 80),
        failed('runs'),
        { ...time, cell: 'time' },
        number('users', 'Users', 76),
      ];
    case 'chats':
      return [
        column(
          'owner',
          'Owner',
          138,
          row => row.owner || '',
          value => value || '—',
          { isText: true },
        ),
        number('runs', 'Responses', 98),
        failed('runs'),
        cost[0],
        time,
        number('users', 'Users', 62),
        last('Last active'),
      ];
    case 'users':
      return [
        number('llm', 'Model calls', 112),
        number('days', 'Active days', 102),
        number('tool', 'Tool calls', 98),
        number('agent', 'Agent runs', 102),
        number('skill', 'Skill runs', 96),
        failed('events'),
      ];
    case 'worst':
      return [
        column(
          'type',
          'Type',
          96,
          row => row.type,
          value => value,
          { isText: true },
        ),
        failed('runs'),
        number('runs', 'Runs / calls', 106),
      ];
    default:
      return [];
  }
};

// «What fails most»: agents and tools with at least one failure, the worst ten
export const worstRows = ({ agents, tools, filter, kindOfTool }) =>
  [
    ...agents.map(row => ({
      ...row,
      tab: 'agents',
      type: row.kind === 'pipeline' ? 'Pipeline' : 'Agent',
    })),
    ...tools.map(row => ({
      ...row,
      tab: 'tools',
      type: { pipeline: 'Pipeline', agent: 'Agent', tool: 'Tool' }[kindOfTool(row.name)],
    })),
  ]
    .filter(row => row.failed > 0 && (filter === 'all' || filter === row.tab))
    .sort((a, b) => b.failed - a.failed)
    .slice(0, 10);

// type -> [calls, failed, average ms], the types that happened, the failing ones first
export const failureTypes = health =>
  Object.keys(health)
    .filter(type => health[type]?.[0])
    .sort(
      (a, b) =>
        share(health[b][1], health[b][0]) - share(health[a][1], health[a][0]) || health[b][0] - health[a][0],
    );

export const ACTIVITY_GRAINS = ['day', 'week', 'month'];
