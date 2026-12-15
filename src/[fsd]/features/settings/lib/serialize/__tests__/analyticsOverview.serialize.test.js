import { describe, expect, it } from 'vitest';

import { toPeriod } from '../analyticsOverview.serialize';

const range = { from: new Date('2026-03-01T00:00:00'), to: new Date('2026-03-03T23:59:59') };

const core = { health: [{ event_type: 'llm', errors: 2, total: 50 }] };
const usage = {
  kpis: {
    llm_calls: 50,
    unique_users: 3,
    ai_active_users: 2,
    total_project_users: 8,
    agent_runs: 5,
    skill_runs: 1,
  },
  daily_activity: [{ date: '2026-03-02', llm_calls: 20, active_users: 2 }],
  models: [
    { model_name: 'gpt', model_scope: 'shared', calls: 40, users: 2 },
    { model_name: 'unpriced', model_scope: 'own', calls: 10, users: 1 },
  ],
  automated: [
    { trigger_source: 'webhook', entity_kind: 'agent', runs: 3, llm_calls: 6, tool_runs: 2, llm_cost: '1.5' },
  ],
  top_ai_users: [{ user_id: 7, user_display_name: 'Ada', ai_events: 12, llm_calls: 9, tool_runs: 3 }],
};
const costs = {
  kpis: { total_cost: '4.5', total_tokens: 1000, total_input_cost: 2, total_output_cost: 2.5 },
  daily: [{ date: '2026-03-02', total_cost: 3 }],
  by_model: [
    { model_name: 'gpt', model_scope: 'shared', display_name: 'GPT (shared)', total_cost: 4, calls: 40 },
  ],
  by_user: [{ user_id: 7, user_display_name: 'Ada', total_cost: 4 }],
  by_agent: [{ entity_kind: 'agent', entity_id: 1, entity_name: 'Helper', total_cost: 2 }, { total_cost: 1 }],
  by_skill: [],
  by_evaluation: [],
  by_tool_spend: [{ feature: 'search', backend: 'x', label: 'Web search', total_cost: 0.5, failed_calls: 1 }],
};

describe('toPeriod', () => {
  it('waits for all three answers', () => {
    expect(toPeriod({ core, usage, costs: undefined, range })).toBeNull();
    expect(toPeriod({ core: undefined, usage, costs, range })).toBeNull();
  });

  const period = toPeriod({ core, usage, costs, range });

  it('builds the numbers of the tiles', () => {
    expect(period.hasData).toBe(true);
    expect(period.kpi).toMatchObject({
      cost: 4.5,
      tokens: 1000,
      active: 3,
      usedAi: 2,
      team: 8,
      agentRuns: 5,
      failed: 2,
      failedOf: 50,
      automationCost: 1.5,
      paidToolCost: 0.5,
    });
    expect(period.kpi.costParts).toEqual([2, 2.5, 0, 0]);
  });

  it('has one point per day of the range, with zero on days the API skipped', () => {
    expect(period.daily.dates).toEqual(['2026-03-01', '2026-03-02', '2026-03-03']);
    expect(period.daily.cost).toEqual([0, 3, 0]);
    expect(period.daily.calls).toEqual([0, 20, 0]);
  });

  it('puts a model without a price after the priced ones, and cuts the scope from a name', () => {
    expect(period.models.map(m => m.name)).toEqual(['GPT', 'unpriced']);
    expect(period.models[0].users).toBe(2);
  });

  it('keeps spend outside any agent as «Unattributed»', () => {
    expect(period.agents.map(a => a.name)).toEqual(['Helper', 'Unattributed']);
  });

  it('names the user once and carries the id for the card', () => {
    expect(period.adopters[0]).toMatchObject({ userId: 7, name: 'Ada', events: 12 });
  });

  it('says there is no data when nothing was called or spent', () => {
    const empty = toPeriod({ core: {}, usage: {}, costs: {}, range });
    expect(empty.hasData).toBe(false);
    expect(empty.models).toEqual([]);
  });
});
