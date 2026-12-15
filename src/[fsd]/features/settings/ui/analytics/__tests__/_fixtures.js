import { AnalyticsOverviewSerialize } from '@/[fsd]/features/settings/lib/serialize';

const range = { from: new Date('2026-03-08T00:00:00'), to: new Date('2026-03-14T23:59:59') };
const rangeBefore = { from: new Date('2026-03-01T00:00:00'), to: new Date('2026-03-07T23:59:59') };

const buildAnswers = factor => ({
  core: { health: [{ event_type: 'llm', errors: Math.round(3 * factor), total: Math.round(100 * factor) }] },
  usage: {
    kpis: {
      llm_calls: Math.round(100 * factor),
      unique_users: 4,
      ai_active_users: 3,
      total_project_users: 10,
      agent_runs: Math.round(20 * factor),
      skill_runs: 2,
    },
    daily_activity: [{ date: '2026-03-09', llm_calls: 30, active_users: 2 }],
    models: [{ model_name: 'gpt', model_scope: 'shared', calls: 90, users: 3 }],
    automated: [
      {
        trigger_source: 'webhook',
        entity_kind: 'agent',
        runs: 3,
        llm_calls: 6,
        tool_runs: 2,
        llm_cost: '1.5',
      },
    ],
    top_ai_users: [{ user_id: 7, user_display_name: 'Ada', ai_events: 12, llm_calls: 9, tool_runs: 3 }],
  },
  costs: {
    kpis: {
      total_cost: String(10 * factor),
      total_tokens: Math.round(5000 * factor),
      total_input_cost: 4 * factor,
      total_output_cost: 6 * factor,
      total_input_tokens: 3000,
      total_output_tokens: 2000,
    },
    daily: [{ date: '2026-03-09', total_cost: 4 * factor, input_cost: 2, output_cost: 2 }],
    by_model: [
      { model_name: 'gpt', model_scope: 'shared', display_name: 'GPT', total_cost: 9 * factor, calls: 90 },
    ],
    by_user: [{ user_id: 7, user_display_name: 'Ada', total_cost: 8 * factor }],
    by_agent: [{ entity_kind: 'agent', entity_id: 1, entity_name: 'Helper', total_cost: 5 * factor }],
    by_skill: [{ skill_id: 3, skill_name: 'Summarize', total_cost: 1 }],
    by_evaluation: [],
    by_tool_spend: [],
  },
});

export const currentPeriod = AnalyticsOverviewSerialize.toPeriod({ ...buildAnswers(1), range });
export const previousPeriod = AnalyticsOverviewSerialize.toPeriod({
  ...buildAnswers(0.5),
  range: rangeBefore,
});
