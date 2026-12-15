import { PART_KEYS } from '../constants/analyticsV2.constants.js';
import { formatUserName, triggerSourceLabel } from '../helpers/analyticsCommon.helpers.js';
import { int, toNumber } from '../helpers/analyticsFormat.helpers.js';
import { datesOf } from '../helpers/analyticsPeriod.helpers.js';

const sum = (rows, get) => rows.reduce((total, row) => total + (get(row) || 0), 0);

export const parts = (row, unit, prefix = '') =>
  PART_KEYS.map(key => toNumber(row?.[`${prefix}${key}_${unit}`]));

const spendRow = (row, extra) => ({
  cost: toNumber(row.total_cost),
  costParts: parts(row, 'cost'),
  tokens: toNumber(row.total_tokens),
  tokenParts: parts(row, 'tokens'),
  calls: toNumber(row.calls),
  ...extra,
});

// «Bedrock-GPT-5.6-Luna (shared)»: the scope is shown next to the name
export const modelName = model =>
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
  const dates = datesOf(range);
  return {
    dates,
    cost: dates.map(d => toNumber(spend.get(d)?.total_cost)),
    costParts: dates.map(d => parts(spend.get(d), 'cost')),
    tokenParts: dates.map(d => parts(spend.get(d), 'tokens')),
    calls: dates.map(d => activity.get(d)?.llm_calls || 0),
    active: dates.map(d => activity.get(d)?.active_users || 0),
    agentRuns: dates.map(d => activity.get(d)?.agent_runs || 0),
    toolRuns: dates.map(d => activity.get(d)?.tool_runs || 0),
    skillRuns: dates.map(d => activity.get(d)?.skill_runs || 0),
  };
};

// type -> [calls, failed, average ms]: the Health tab's tiles and its failure rates by type
export const toHealth = core =>
  Object.fromEntries(
    (core.health ?? []).map(h => [h.event_type, [h.total || 0, h.errors || 0, h.avg_duration_ms || 0]]),
  );

// One period out of the page's three answers: /elitea_core/analytics, /usage/analytics, /usage/analytics_costs
export const toPeriod = ({ core, usage, costs, range }) => {
  if (!core || !usage || !costs) return null;
  const { kpis = {} } = usage;
  const costKpis = costs.kpis ?? {};
  const models = core.health?.find(h => h.event_type === 'llm');
  const automations = (usage.automated ?? []).map(a => ({
    key: `${a.trigger_source}/${a.entity_kind ?? ''}`,
    name: triggerSourceLabel(a.trigger_source),
    kind: a.entity_kind,
    runs: a.runs,
    calls: a.llm_calls,
    toolRuns: a.tool_runs,
    cost: toNumber(a.llm_cost),
  }));
  return {
    range,
    hasData: Boolean(kpis.llm_calls || costKpis.total_cost),
    kpi: {
      cost: toNumber(costKpis.total_cost),
      tokens: toNumber(costKpis.total_tokens),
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
      evaluationCost: toNumber(costKpis.total_evaluation_cost),
      evaluationCalls: costKpis.evaluation_calls || 0,
      paidToolCost: sum(costs.by_tool_spend ?? [], t => t.total_cost),
    },
    daily: toDaily(usage, costs, range),
    health: toHealth(core),
    adopters: (usage.top_ai_users ?? []).map(u => ({
      key: u.user_id,
      userId: u.user_id,
      name: formatUserName(u),
      deleted: u.user_deleted,
      events: u.ai_events,
      hint: `${int(u.llm_calls)} model calls · ${int(u.tool_runs)} tool runs · ${int(u.agent_runs)} agent / pipeline runs · ${int(u.skill_runs)} skill runs`,
    })),
    automations,
    models: toModels(usage, costs),
    people: (costs.by_user ?? []).map(u =>
      spendRow(u, { key: formatUserName(u), name: formatUserName(u), deleted: u.user_deleted }),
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
