import { collectFailedRunCalls } from '../helpers/analyticsCommon.helpers.js';
import { toNumber as number } from '../helpers/analyticsFormat.helpers.js';
import { normalizeName } from '../helpers/analyticsLists.helpers.js';
import { modelName, parts } from './analyticsOverview.serialize.js';

// The page of one run in one shape: its totals, its parts, the three lists of the Costs tab, the tools, the failed calls.
// It is read from two answers: /usage/analytics_run_detail (the trace) and /usage/analytics_costs (the money), both
// scoped to the run.

const average = calls =>
  calls.length ? calls.reduce((a, c) => a + number(c.duration_ms), 0) / calls.length : 0;

// [calls, failed, average ms]: the shape of the Health tab's types
const healthOf = calls => [calls.length, calls.filter(call => call.is_error).length, average(calls)];

// Calls of one tool added up: its row of the Tools table. A tool that is an agent or a pipeline another agent called
// wears that type and opens that agent's card; `agents` are the rows of the run's costs.
export const toToolRows = (toolCalls, agents = []) => {
  const kinds = new Map(agents.map(agent => [normalizeName(agent.name), agent]));
  const byName = new Map();
  toolCalls.forEach(call => {
    const name = call.tool_name || 'Unnamed tool';
    const agent = kinds.get(normalizeName(name));
    const row = byName.get(name) ?? {
      key: name,
      id: agent?.id ?? name,
      name,
      kind: agent?.kind || (agent ? 'agent' : 'tool'),
      calls: 0,
      failed: 0,
      total: 0,
    };
    row.calls += 1;
    row.failed += call.is_error ? 1 : 0;
    row.total += number(call.duration_ms);
    byName.set(name, row);
  });
  return [...byName.values()].map(({ total, ...row }) => ({ ...row, ms: total / row.calls }));
};

export const toRunPage = ({ detail, costs }) => {
  if (!detail || !costs) return null;
  const kpis = costs.kpis ?? {};
  const llmCalls = detail.llm_calls ?? [];
  const toolCalls = detail.tool_calls ?? [];
  const agents = (costs.by_agent ?? []).map(agent => ({
    key: `${agent.entity_kind}|${agent.entity_id}`,
    id: agent.entity_id == null ? null : String(agent.entity_id),
    name: agent.entity_name || 'Unattributed',
    kind: agent.entity_kind,
    cost: number(agent.total_cost),
    tokens: number(agent.total_tokens),
  }));
  return {
    startedAt: detail.started_at ?? null,
    durationMs: number(detail.duration_ms),
    cost: number(kpis.total_cost),
    tokens: number(kpis.total_tokens),
    costParts: parts(kpis, 'cost', 'total_'),
    tokenParts: parts(kpis, 'tokens', 'total_'),
    modelCalls: number(detail.kpis?.llm_calls ?? llmCalls.length),
    toolCalls: number(detail.kpis?.tool_calls ?? toolCalls.length),
    errors: number(detail.kpis?.errors),
    models: (costs.by_model ?? []).map(model => ({
      key: `${model.model_name}|${model.model_scope}`,
      name: modelName(model),
      cost: number(model.total_cost),
      tokens: number(model.total_tokens),
      calls: number(model.calls),
      failed: llmCalls.filter(call => call.model_name === model.model_name && call.is_error).length,
    })),
    // The agents and pipelines this run called, with how many events each left
    subAgents: (detail.sub_agents ?? []).map(agent => ({
      key: `${agent.entity_type}|${agent.entity_id}`,
      name: agent.entity_name || 'Unnamed agent',
      calls: number(agent.event_count),
    })),
    agents,
    skills: (costs.by_skill ?? []).map(skill => ({
      key: `${skill.skill_project_id}-${skill.skill_id}`,
      id: `${skill.skill_project_id}-${skill.skill_id}`,
      name: skill.skill_name || 'Unnamed skill',
      deleted: Boolean(skill.deleted),
      cost: number(skill.total_cost),
      tokens: number(skill.total_tokens),
    })),
    tools: toToolRows(toolCalls, agents),
    health: { llm: healthOf(llmCalls), tool: healthOf(toolCalls) },
    fails: collectFailedRunCalls(detail, costs.by_model).map(call => ({
      key: call.key,
      ts: call.ts,
      type: call.eventType,
      name: call.name,
      ms: number(call.durationMs),
    })),
  };
};
