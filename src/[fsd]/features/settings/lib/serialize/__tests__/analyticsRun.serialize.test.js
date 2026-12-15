import { describe, expect, it } from 'vitest';

import { toRunPage, toToolRows } from '../analyticsRun.serialize.js';

const DETAIL = {
  started_at: '2026-11-18T23:01:00+00:00',
  duration_ms: 168000,
  kpis: { llm_calls: 2, tool_calls: 3, errors: 2 },
  llm_calls: [
    { model_name: 'gpt-4o', duration_ms: 1000, ts: '2026-11-18T23:01:01+00:00', is_error: false },
    { model_name: 'gpt-4o', duration_ms: 3000, ts: '2026-11-18T23:01:05+00:00', is_error: true },
  ],
  tool_calls: [
    { tool_name: 'search', duration_ms: 100, ts: '2026-11-18T23:01:02+00:00', is_error: false },
    { tool_name: 'search', duration_ms: 300, ts: '2026-11-18T23:01:03+00:00', is_error: true },
    { tool_name: 'Helper agent', duration_ms: 500, ts: '2026-11-18T23:01:04+00:00', is_error: false },
  ],
};

const COSTS = {
  kpis: { total_cost: 1.5, total_tokens: 3000 },
  by_model: [
    { model_name: 'gpt-4o', model_scope: 'p', display_name: 'GPT-4o', total_cost: 1, total_tokens: 2000 },
  ],
  by_agent: [
    { entity_kind: 'agent', entity_id: 7, entity_name: 'Helper agent', total_cost: 0.5, total_tokens: 900 },
    { entity_kind: 'agent', entity_id: null, entity_name: '', total_cost: 0, total_tokens: 0 },
  ],
  by_skill: [
    { skill_project_id: 2, skill_id: 5, skill_name: 'Summarizer', total_cost: 0.1, total_tokens: 10 },
  ],
};

describe('toToolRows', () => {
  it('adds the calls of one tool into one row with its failed calls and average time', () => {
    const [search] = toToolRows(DETAIL.tool_calls);

    expect(search).toEqual({
      key: 'search',
      id: 'search',
      name: 'search',
      kind: 'tool',
      calls: 2,
      failed: 1,
      ms: 200,
    });
  });

  it('gives a tool that is an agent the agent id and type', () => {
    const rows = toToolRows(DETAIL.tool_calls, [{ id: '7', name: 'helper agent', kind: 'pipeline' }]);

    expect(rows.find(row => row.name === 'Helper agent')).toMatchObject({ id: '7', kind: 'pipeline' });
  });

  it('names a call without a tool name', () => {
    expect(toToolRows([{ duration_ms: 10 }])[0].name).toBe('Unnamed tool');
  });
});

describe('toRunPage', () => {
  it('is empty until both the trace and the costs have arrived', () => {
    expect(toRunPage({ detail: DETAIL })).toBeNull();
    expect(toRunPage({ costs: COSTS })).toBeNull();
  });

  it('reads the totals, the counts and the lists of the run', () => {
    const page = toRunPage({ detail: DETAIL, costs: COSTS });

    expect(page).toMatchObject({
      startedAt: DETAIL.started_at,
      durationMs: 168000,
      cost: 1.5,
      tokens: 3000,
      modelCalls: 2,
      toolCalls: 3,
      errors: 2,
    });
    expect(page.models).toEqual([
      { key: 'gpt-4o|p', name: 'GPT-4o', cost: 1, tokens: 2000, calls: 0, failed: 1 },
    ]);
    expect(page.skills[0]).toMatchObject({ id: '2-5', name: 'Summarizer', cost: 0.1 });
    expect(page.agents[0]).toMatchObject({ id: '7', name: 'Helper agent', kind: 'agent' });
    expect(page.agents[1]).toMatchObject({ id: null, name: 'Unattributed' });
  });

  it('counts the calls and the failed calls of each type for the Health tab', () => {
    const { health } = toRunPage({ detail: DETAIL, costs: COSTS });

    expect(health.llm).toEqual([2, 1, 2000]);
    expect(health.tool[0]).toBe(3);
    expect(health.tool[1]).toBe(1);
  });

  it('lists the failed calls oldest first, named by the model display name', () => {
    const { fails } = toRunPage({ detail: DETAIL, costs: COSTS });

    expect(fails.map(call => call.name)).toEqual(['search', 'GPT-4o']);
    expect(fails.map(call => call.ms)).toEqual([300, 3000]);
  });

  it('counts the calls and the failed calls of each model, and lists the agents the run called', () => {
    const page = toRunPage({
      detail: {
        ...DETAIL,
        sub_agents: [{ entity_type: 'agent', entity_id: 9, entity_name: 'Helper agent', event_count: 4 }],
      },
      costs: { ...COSTS, by_model: [{ ...COSTS.by_model[0], calls: 2 }] },
    });

    expect(page.models[0]).toMatchObject({ calls: 2, failed: 1 });
    expect(page.subAgents).toEqual([{ key: 'agent|9', name: 'Helper agent', calls: 4 }]);
  });

  it('falls back to the length of the traces when the kpis are missing', () => {
    const page = toRunPage({ detail: { llm_calls: [{}], tool_calls: [] }, costs: {} });

    expect(page).toMatchObject({ modelCalls: 1, toolCalls: 0, errors: 0, cost: 0, models: [], tools: [] });
  });
});
