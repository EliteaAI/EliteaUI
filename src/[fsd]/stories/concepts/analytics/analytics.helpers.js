import { differenceInCalendarDays, eachDayOfInterval, endOfDay, format, startOfDay, subDays } from 'date-fns';

import { AnalyticCommonHelpers } from '@/[fsd]/features/settings/lib/helpers';

const PART_KEYS = ['input', 'output', 'cache_read', 'cache_creation'];

/* ---------- range ---------- */

export const presetRange = (days, now) => ({
  from: startOfDay(subDays(now, Math.max(days - 1, 0))),
  to: endOfDay(now),
});

export const rangeDays = ({ from, to }) => differenceInCalendarDays(to, from) + 1;

// The same number of days right before the range
export const previousRange = ({ from, to }) => {
  const days = rangeDays({ from, to });
  return { from: subDays(from, days), to: subDays(to, days) };
};

export const daysLabel = days => (days === 1 ? 'day' : `${days} days`);

export const shortDate = date => format(new Date(`${date}T00:00:00`), 'MMM d');

export const rangeLabel = ({ from, to }) =>
  rangeDays({ from, to }) === 1 ? format(to, 'MMM d') : `${format(from, 'MMM d')} – ${format(to, 'MMM d')}`;

/* ---------- numbers ---------- */

// Two digits after the point everywhere, K from a thousand, M from a million
export const money = value => {
  const v = Number(value) || 0;
  if (v === 0) return '$0.00';
  if (v < 0.01) return '< $0.01';
  return v < 1000 ? `$${v.toFixed(2)}` : `$${short(v)}`;
};

export const int = value => Math.round(Number(value) || 0).toLocaleString('en-US');

export const short = value => {
  const v = Number(value) || 0;
  const size = Math.abs(v);
  if (size >= 999995) return `${(v / 1e6).toFixed(2)}M`;
  if (size >= 1000) return `${(v / 1e3).toFixed(2)}K`;
  return int(v);
};

export const share = (part, total) => (total > 0 ? (part / total) * 100 : 0);

export const percent = value => `${value >= 10 || value === 0 ? Math.round(value) : value.toFixed(1)}%`;

export const axisMoney = value => `$${Number(value).toFixed(value >= 10 ? 0 : 2)}`;

// kind: cost (a rise is a warning), good (a rise is good news)
export const delta = (current, previous, kind = 'good') => {
  if (!previous && !current) return { text: '—', tone: 'flat', arrow: '' };
  if (!previous) return { text: 'New', tone: 'new', arrow: '' };
  const ratio = current / previous;
  const change = (ratio - 1) * 100;
  if (Math.abs(change) < 1) return { text: 'no change', tone: 'flat', arrow: '' };
  const text =
    ratio >= 2
      ? `×${ratio < 10 ? ratio.toFixed(1).replace(/\.0$/, '') : Math.round(ratio)}`
      : `${change > 0 ? '+' : '−'}${Math.abs(Math.round(change))}%`;
  if (change > 0) return { text, tone: kind === 'cost' ? 'up' : 'good', arrow: '▲ ' };
  return { text, tone: kind === 'cost' ? 'down' : 'flat', arrow: '▼ ' };
};

/* ---------- API answers → what the tabs show ---------- */

const sum = (rows, get) => rows.reduce((total, row) => total + (get(row) || 0), 0);

const parts = (row, unit, prefix = '') => PART_KEYS.map(key => Number(row?.[`${prefix}${key}_${unit}`]) || 0);

const spendRow = (row, extra) => ({
  cost: Number(row.total_cost) || 0,
  costParts: parts(row, 'cost'),
  tokens: Number(row.total_tokens) || 0,
  tokenParts: parts(row, 'tokens'),
  calls: Number(row.calls) || 0,
  ...extra,
});

// «Bedrock-GPT-5.6-Luna (shared)» → the scope is shown next to the name
const modelName = model =>
  (model.display_name || model.model_name).replace(/\s*\((shared|project|own)\)\s*$/i, '');
const modelKey = model => `${model.model_name}|${model.model_scope}`;

const toModels = (usage, costs) => {
  const usageModels = new Map((usage.models ?? []).map(m => [modelKey(m), m]));
  const priced = (costs.by_model ?? []).map(m =>
    spendRow(m, {
      key: modelKey(m),
      name: modelName(m),
      tag: m.model_scope,
      users: usageModels.get(modelKey(m))?.users,
    }),
  );
  const known = new Set(priced.map(m => m.key));
  const unpriced = [...usageModels.values()]
    .filter(m => !known.has(modelKey(m)))
    .map(m => spendRow(m, { key: modelKey(m), name: modelName(m), tag: m.model_scope, users: m.users }));
  return [...priced, ...unpriced];
};

const toDaily = (usage, costs, range) => {
  const activity = new Map((usage.daily_activity ?? []).map(d => [d.date, d]));
  const spend = new Map((costs.daily ?? []).map(d => [d.date, d]));
  // One point per day of the range; the API sends only the days with events
  const dates = eachDayOfInterval({ start: range.from, end: range.to }).map(d => format(d, 'yyyy-MM-dd'));
  return {
    dates,
    cost: dates.map(d => Number(spend.get(d)?.total_cost) || 0),
    costParts: dates.map(d => parts(spend.get(d), 'cost')),
    tokenParts: dates.map(d => parts(spend.get(d), 'tokens')),
    calls: dates.map(d => activity.get(d)?.llm_calls || 0),
    active: dates.map(d => activity.get(d)?.active_users || 0),
  };
};

// One period out of the page's three answers: /elitea_core/analytics, /usage/analytics, /usage/analytics_costs
export const toPeriod = ({ core, usage, costs, range }) => {
  if (!core || !usage || !costs) return null;
  const { kpis = {} } = usage;
  const costKpis = costs.kpis ?? {};
  const models = core.health?.find(h => h.event_type === 'llm');
  const automations = (usage.automated ?? []).map(a => ({
    key: `${a.trigger_source}/${a.entity_kind ?? ''}`,
    name: AnalyticCommonHelpers.triggerSourceLabel(a.trigger_source),
    kind: a.entity_kind,
    runs: a.runs,
    calls: a.llm_calls,
    toolRuns: a.tool_runs,
    cost: Number(a.llm_cost) || 0,
  }));
  return {
    range,
    hasData: Boolean(kpis.llm_calls || costKpis.total_cost),
    kpi: {
      cost: Number(costKpis.total_cost) || 0,
      tokens: Number(costKpis.total_tokens) || 0,
      costParts: parts(costKpis, 'cost', 'total_'),
      tokenParts: parts(costKpis, 'tokens', 'total_'),
      automationCost: sum(automations, a => a.cost),
      active: kpis.unique_users || 0,
      usedAi: kpis.ai_active_users || 0,
      team: kpis.total_project_users || 0,
      agentRuns: kpis.agent_runs || 0,
      skillRuns: kpis.skill_runs || 0,
      calls: kpis.llm_calls || 0,
      failed: models?.errors || 0,
      failedOf: models?.total || 0,
      evaluationCost: Number(costKpis.total_evaluation_cost) || 0,
      evaluationCalls: costKpis.evaluation_calls || 0,
      paidToolCost: sum(costs.by_tool_spend ?? [], t => t.total_cost),
    },
    daily: toDaily(usage, costs, range),
    adopters: (usage.top_ai_users ?? []).map(u => ({
      key: u.user_id,
      userId: u.user_id,
      name: AnalyticCommonHelpers.formatUserName(u),
      deleted: u.user_deleted,
      events: u.ai_events,
      hint: `${int(u.llm_calls)} model calls · ${int(u.tool_runs)} tool runs · ${int(u.agent_runs)} agent / pipeline runs · ${int(u.skill_runs)} skill runs`,
    })),
    automations,
    models: toModels(usage, costs),
    people: (costs.by_user ?? []).map(u =>
      spendRow(u, {
        key: AnalyticCommonHelpers.formatUserName(u),
        name: AnalyticCommonHelpers.formatUserName(u),
        deleted: u.user_deleted,
      }),
    ),
    agents: (costs.by_agent ?? []).map(a =>
      spendRow(a, {
        key: `${a.entity_kind}|${a.entity_id}`,
        name: a.entity_name || 'Unattributed',
        kind: a.entity_kind,
      }),
    ),
    skills: (costs.by_skill ?? []).map(s =>
      spendRow(s, { key: String(s.skill_id), name: s.skill_name || 'Unnamed skill', deleted: s.deleted }),
    ),
    evaluations: (costs.by_evaluation ?? []).map(e =>
      spendRow(e, {
        key: `${e.entity_name}|${e.version_name}`,
        name: e.entity_name,
        kind: e.entity_kind,
        version: e.version_name,
        runs: e.eval_runs,
      }),
    ),
    paidTools: (costs.by_tool_spend ?? []).map(t =>
      spendRow(t, {
        key: `${t.feature}|${t.backend}`,
        name: t.label || t.feature,
        tag: t.backend,
        failed: t.failed_calls,
      }),
    ),
  };
};

/* ---------- chart ---------- */

// Weeks end on the last day of the range: the newest one is always whole
const weekSlices = length => {
  const slices = [];
  for (let end = length; end > 0; end -= 7) slices.unshift([Math.max(0, end - 7), end]);
  return slices;
};

const addUp = values =>
  Array.isArray(values[0])
    ? values[0].map((_, i) => values.reduce((total, v) => total + v[i], 0))
    : values.reduce((total, v) => total + v, 0);

export const groupSeries = ({ dates, series, grain }) => {
  if (grain !== 'week') return { dates: dates.map(d => [d]), series };
  const slices = weekSlices(dates.length);
  return {
    dates: slices.map(([start, end]) => dates.slice(start, end)),
    series: slices.map(([start, end]) => addUp(series.slice(start, end))),
  };
};

// The smallest round step (1, 2, 2.5, 5 × 10^k) that covers max in at most five steps
export const niceTicks = max => {
  if (max <= 0) return [0, 1];
  const power = 10 ** Math.floor(Math.log10(max / 5));
  const step = [1, 2, 2.5, 5, 10, 20].map(f => f * power).find(s => Math.ceil(max / s - 1e-9) <= 5);
  const count = Math.max(2, Math.ceil(max / step - 1e-9));
  return Array.from({ length: count + 1 }, (_, i) => step * i);
};
