import { delta, int, money, percent, share, short, shortDate } from './analytics.helpers';
import sample from './sample.json';
import data from './tabs.sample.json';

export const sum = (rows, key) => rows.reduce((total, row) => total + (row[key] || 0), 0);
export const tokens = rows => rows.reduce((total, row) => total + row.tp[4], 0);
export const normalize = name =>
  String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
// An agent called as a tool is found by its name, as the prototype's toolAgent() does.
const agentsByName = new Map();
['d1', 'd7', 'd30', 'd90'].forEach(key => {
  data[key].cur.agents.forEach(row => {
    if (!agentsByName.has(normalize(row.n))) agentsByName.set(normalize(row.n), row);
  });
});
const agentForTool = name => agentsByName.get(normalize(name));
export const inside = (row, tools) => tools.find(tool => normalize(tool.n) === normalize(row.n))?.runs || 0;
export const uses = (rows, tools, mode) =>
  rows.reduce(
    (total, row) => total + (mode === 'ins' ? 0 : row.runs) + (mode === 'own' ? 0 : inside(row, tools)),
    0,
  );
export const toolKind = name => {
  const agent = agentForTool(name);
  return agent ? agent.kind || 'agent' : 'tool';
};
export const duration = ms =>
  !ms
    ? '—'
    : ms >= 60000
      ? `${(ms / 60000).toFixed(1)} min`
      : ms >= 1000
        ? `${(ms / 1000).toFixed(1)} s`
        : `${Math.round(ms)} ms`;
// One number format on every tab (analytics.helpers.js); the six tabs call them by these names
export const compact = short;
export const spend = money;
export const onDay = value => (value ? shortDate(value.slice(0, 10)) : '—');
export const average = rows =>
  sum(rows, 'runs') ? rows.reduce((total, row) => total + row.ms * row.runs, 0) / sum(rows, 'runs') : 0;
export const comparison = (current, previous, days, format = int, kind = 'good') => {
  if (!previous)
    return current
      ? { text: `none in the previous ${days === 1 ? 'day' : `${days} days`}`, tone: 'flat', arrow: '' }
      : null;
  if (format === spend && previous < 0.01 && current >= 0.01)
    return { text: 'from', rest: ` ${format(previous)}`, tone: 'up', arrow: '▲ ' };
  const result = delta(current, previous, kind);
  return result.text === 'no change'
    ? { ...result, text: 'same as before' }
    : { ...result, rest: ` vs ${format(previous)}` }; // the change in colour, «vs $4.01» plain grey, as on Overview
};
export const failureChange = (current, previous) => {
  const rate = share(current[0], current[1]),
    was = share(previous[0], previous[1]);
  return {
    text: `${rate > was + 1 ? 'from ' : rate < was - 1 ? 'from ' : 'was '}${percent(was)}`,
    tone: rate > was + 1 ? 'bad' : rate < was - 1 ? 'down' : 'flat',
    arrow: rate > was + 1 ? '▲ ' : rate < was - 1 ? '▼ ' : '',
  };
};
export const listStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 },
  tiles: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: '1rem', // as the Overview row: one grid for three tiles
    '@container analytics (max-width: 43rem)': { gridTemplateColumns: '1fr' },
  },
});

export const listPeriod = days => {
  const key = `d${days}`;
  const period = data[key];
  const core = sample.periods[key];
  return {
    current: period.cur,
    previous: period.prev,
    kpi: core.cur.usage.kpis,
    previousKpi: core.prev.usage.kpis || {},
    hasBefore: Boolean(core.prev.usage.kpis?.llm_calls || core.prev.costs.kpis?.total_cost),
  };
};

export const activityRows = (activity, grain, role) => {
  return activity[`${grain}-${role}`] || [];
};

export const timeChange = (current, previous) =>
  previous
    ? {
        text: `${current > previous * 1.05 || current < previous * 0.95 ? 'from ' : 'was '}${duration(previous)}`,
        tone: current > previous * 1.05 ? 'up' : current < previous * 0.95 ? 'down' : 'flat',
        arrow: current > previous * 1.05 ? '▲ ' : current < previous * 0.95 ? '▼ ' : '',
      }
    : null;

export const emptyPeriod = (days, range) =>
  days === 1 ? `on ${shortDate(range.to.toISOString().slice(0, 10))}` : `in these ${days} days`;
