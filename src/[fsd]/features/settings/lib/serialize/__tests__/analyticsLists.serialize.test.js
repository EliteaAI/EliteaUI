import { describe, expect, it } from 'vitest';

import {
  toActivityRows,
  toAgentCard,
  toAgentRows,
  toAgentRuns,
  toChatCard,
  toChatResponses,
  toChatRows,
  toChatSummary,
  toKindById,
  toSkillCard,
  toSkillRows,
  toToolCard,
  toToolRows,
  toUserCard,
  toUserRows,
} from '../analyticsLists.serialize.js';

const split = {
  input_cost: 0.1,
  output_cost: 0.2,
  cache_read_cost: 0.03,
  cache_creation_cost: 0.04,
  input_tokens: 100,
  output_tokens: 20,
  cache_read_tokens: 3,
  cache_creation_tokens: 4,
  total_tokens: 127,
};

describe('analyticsLists.serialize', () => {
  it('reads an agent row and its type from the costs answer by id', () => {
    const kinds = toKindById({ by_agent: [{ entity_id: 7, entity_kind: 'pipeline' }, { entity_id: null }] });
    const [row] = toAgentRows(
      {
        rows: [
          {
            entity_id: 7,
            entity_name: 'Bot',
            events: 9,
            errors: 2,
            users: 3,
            avg_duration_ms: 120,
            llm_cost: 0.37,
            ...split,
          },
        ],
      },
      kinds,
    );
    expect(row).toMatchObject({
      id: '7',
      name: 'Bot',
      kind: 'pipeline',
      runs: 9,
      failed: 2,
      users: 3,
      ms: 120,
      cost: 0.37,
      costParts: [0.1, 0.2, 0.03, 0.04],
      tokens: 127,
      tokenParts: [100, 20, 3, 4],
    });
  });

  it('leaves the type empty for an agent the costs answer does not list, and names a nameless one', () => {
    const [row] = toAgentRows({ rows: [{ entity_id: 12, events: 1 }] }, new Map());
    expect(row.kind).toBeNull();
    expect(row.name).toBe('Agent #12');
  });

  it('keys a skill by its project and id, since an id is only unique inside its project', () => {
    const [row] = toSkillRows({
      rows: [
        {
          skill_id: 7,
          skill_project_id: 2,
          skill_name: 'pdf',
          deleted: false,
          runs: 12,
          in_agent_uses: 30,
          errors: 1,
          users: 4,
          agents_using: 3,
          avg_duration_ms: 2100,
          cost: 0.0123,
          last_used: '2025-01-31T10:00:00+00:00',
          ...split,
        },
      ],
    });
    expect(row).toMatchObject({
      id: '2-7',
      name: 'pdf',
      runs: 12,
      inAgents: 30,
      agentsUsing: 3,
      cost: 0.0123,
    });
    expect(row.last).toBe('2025-01-31T10:00:00+00:00');
  });

  it('reads a tool row', () => {
    expect(
      toToolRows({
        rows: [{ tool_name: 'index_data', calls: 111, users: 7, avg_duration_ms: 25707, errors: 1 }],
      }),
    ).toEqual([
      { key: 'index_data', id: 'index_data', name: 'index_data', runs: 111, failed: 1, users: 7, ms: 25707 },
    ]);
  });

  it('opens a chat only when the backend says it can be opened', () => {
    const rows = toChatRows({
      rows: [
        {
          conversation_uuid: 'aaaaaaaa-1',
          chat_name: 'Open one',
          can_open: true,
          conversation_id: 55,
          owner_email: 'a@b.c',
          responses: 4,
          llm_cost: 1,
          avg_cost_per_response: 0.25,
          last_activity: '2026-01-15T14:30:00+00:00',
          ...split,
        },
        {
          conversation_uuid: 'bbbbbbbb-2',
          chat_name: 'Private chat',
          is_private: true,
          can_open: false,
          conversation_id: 56,
          responses: 1,
        },
        { conversation_uuid: 'cccccccc-3', is_deleted: true, responses: 1 },
      ],
    });
    expect(rows[0]).toMatchObject({
      name: 'Open one',
      chatId: 55,
      owner: 'a@b.c',
      perResponse: 0.25,
      runs: 4,
    });
    expect(rows[1]).toMatchObject({ chatId: null, isPrivate: true });
    expect(rows[2]).toMatchObject({ deleted: true, name: 'Chat cccccccc' });
  });

  it('reads a user row with the name the old page showed', () => {
    const [row] = toUserRows({
      rows: [
        {
          user_id: 42,
          user_email: 'tom@x.io',
          user_deleted: false,
          total_events: 320,
          active_days: 14,
          llm_events: 200,
          tool_events: 90,
          agent_events: 60,
          skill_events: 5,
          errors: 7,
          llm_cost: 0.5,
          ...split,
        },
      ],
    });
    expect(row).toMatchObject({
      id: '42',
      name: 'tom@x.io',
      days: 14,
      llm: 200,
      tool: 90,
      agent: 60,
      skill: 5,
      failed: 7,
      events: 320,
    });
  });

  it('reads the chats summary into totals, who answers and daily points', () => {
    const summary = toChatSummary({
      kpis: {
        active_chats: 15,
        responses: 120,
        users: 8,
        errors: 3,
        llm_cost: 0.012,
        total_tokens: 50000,
        avg_cost_per_chat: 0.0008,
        avg_cost_per_response: 0.0001,
        share_of_project_cost: 0.12,
      },
      by_participant_type: [{ type: 'model', responses: 90, total_tokens: 35000, llm_cost: 0.0088 }],
      daily: [{ date: '2026-01-01', responses: 3, total_tokens: 10, llm_cost: 0.5 }],
    });
    expect(summary).toMatchObject({
      chats: 15,
      responses: 120,
      failed: 3,
      cost: 0.012,
      tokens: 50000,
      projectShare: 0.12,
    });
    expect(summary.answers).toEqual([{ type: 'model', responses: 90, tokens: 35000, cost: 0.0088 }]);
    expect(summary.daily[0]).toEqual({ date: '2026-01-01', responses: 3, tokens: 10, cost: 0.5 });
  });

  it('returns empty lists for a missing answer', () => {
    expect(toAgentRows(undefined)).toEqual([]);
    expect(toChatSummary(undefined).answers).toEqual([]);
    expect(toActivityRows(undefined)).toEqual([]);
  });

  it('ends an activity bucket on the day before the next bucket starts', () => {
    expect(
      toActivityRows({
        buckets: [
          {
            bucket_start: '2026-01-05T00:00:00+00:00',
            bucket_end: '2026-01-12T00:00:00+00:00',
            active_users: 4,
            ai_active_users: 3,
          },
          {
            bucket_start: '2026-01-12T00:00:00+00:00',
            bucket_end: '2026-01-13T00:00:00+00:00',
            active_users: 1,
            ai_active_users: 1,
          },
        ],
      }),
    ).toEqual([
      ['2026-01-05', '2026-01-11', 4, 3],
      ['2026-01-12', '2026-01-12', 1, 1],
    ]);
  });
});

describe('chat card serializers', () => {
  it('reads a chat card: numbers, days, participants, models, users and tools', () => {
    const card = toChatCard({
      conversation_uuid: 'abcdef12-0000',
      chat_name: null,
      is_private: true,
      can_open: true,
      conversation_id: 42,
      owner: { id: 7 },
      kpis: { responses: 8, errors: 2, users: 2, llm_cost: 1.5, total_tokens: 100, ...split },
      daily: [{ date: '2026-03-10', responses: 3, total_tokens: 40, llm_cost: 0.5 }],
      by_participant: [
        { participant_type: 'model', participant_id: null, responses: 3, total_tokens: 40, llm_cost: 0.5 },
      ],
      by_model: [
        { model_name: 'gpt', display_name: 'GPT-4o', runs: 8, calls: 12, total_tokens: 100, llm_cost: 1.5 },
      ],
      by_user: [
        { user_id: 7, user_email: 'ann@example.com', responses: 8, total_tokens: 100, llm_cost: 1.5 },
      ],
      tools: [{ tool_name: 'search', calls: 10, errors: 2 }],
    });
    expect(card).toMatchObject({
      name: 'Chat abcdef12',
      isPrivate: true,
      chatId: 42,
      ownerId: 7,
      responses: 8,
      failed: 2,
      cost: 1.5,
      costParts: [0.1, 0.2, 0.03, 0.04],
    });
    expect(card.participants[0]).toMatchObject({ id: null, type: 'model', responses: 3 });
    expect(card.models[0]).toMatchObject({ name: 'GPT-4o', responses: 8, calls: 12 });
    expect(card.people[0]).toMatchObject({ id: '7', name: 'ann@example.com' });
    expect(card.tools[0]).toMatchObject({ name: 'search', calls: 10, failed: 2 });
    expect(toChatCard(null)).toBe(null);
  });

  it('gives a chat nobody can open no chat id', () => {
    expect(toChatCard({ conversation_uuid: 'x', can_open: false, conversation_id: 5, kpis: {} }).chatId).toBe(
      null,
    );
  });

  it('reads a response: when, who, who answered, models and how it ended', () => {
    const [run] = toChatResponses({
      rows: [
        {
          run_id: 'r1',
          started_at: '2026-03-12T14:30:00',
          user_email: 'ann@example.com',
          participant_type: 'agent',
          participant_name: 'Reviewer',
          models: [{ model_name: 'gpt', display_name: 'GPT-4o' }],
          total_tokens: 5,
          llm_cost: 0.1,
          is_error: true,
        },
      ],
    });
    expect(run).toMatchObject({
      id: 'r1',
      user: 'ann@example.com',
      answeredBy: 'Reviewer',
      answerType: 'agent',
      models: ['GPT-4o'],
      tokens: 5,
      failed: true,
    });
  });
});

describe('toAgentCard', () => {
  it('returns null without an answer', () => {
    expect(toAgentCard(null)).toBeNull();
  });

  it('reads the numbers, days and cuts of one agent', () => {
    const card = toAgentCard({
      entity_id: 562,
      entity_name: 'Test Architect',
      kind: 'agent',
      kpis: {
        total_events: 14,
        errors: 12,
        unique_users: 3,
        avg_duration_ms: 900,
        llm_cost: 0.32,
        tokens: 50,
      },
      evaluation: { runs: 2, tokens: 10 },
      daily_usage: [{ date: '2026-03-11', events: 3, errors: 1 }],
      tools: [{ tool_name: 'search', calls: 4 }],
      skills: [{ skill_project_id: 406, skill_id: 119, skill_name: 'Review', uses: 2 }],
      by_version: [{ version_id: 9, version_name: 'latest', runs: 14, total_tokens: 50, cost: 0.32 }],
    });
    expect(card).toMatchObject({
      id: '562',
      name: 'Test Architect',
      kind: 'agent',
      runs: 14,
      failed: 12,
      users: 3,
      ms: 900,
      evaluation: { runs: 2, tokens: 10 },
      daily: [{ date: '2026-03-11', runs: 3, failed: 1 }],
      tools: [{ id: 'search', calls: 4 }],
      skills: [{ id: '406-119', name: 'Review', uses: 2 }],
      versions: [{ key: '9', name: 'latest', runs: 14 }],
    });
  });

  it('names an agent that has no name', () => {
    expect(toAgentCard({ entity_id: 7 }).name).toBe('Agent #7');
  });
});

describe('toAgentRuns', () => {
  it('gives an empty list without rows', () => {
    expect(toAgentRuns(null)).toEqual([]);
  });

  it('maps the rows to runs', () => {
    const [run] = toAgentRuns({
      rows: [{ run_id: 'r1', started_at: '2026-03-11T10:00:00', total_tokens: 5, cost: 0.1, is_error: true }],
    });
    expect(run).toMatchObject({ id: 'r1', tokens: 5, cost: 0.1, failed: true });
  });
});

describe('toSkillCard', () => {
  it('joins the project and the skill into one id and keeps the recent runs', () => {
    const card = toSkillCard({
      skill_id: 119,
      skill_project_id: 406,
      skill_name: 'Review',
      deleted: true,
      kpis: { runs: 15, in_agent_uses: 4, errors: 5, users: 2 },
      daily: [{ date: '2026-03-11', runs: 2, in_agent_uses: 1 }],
      by_source: [{ source: 'agent', uses: 4 }],
      recent_runs: [{ run_id: 'r1', is_error: false }],
    });
    expect(card).toMatchObject({
      id: '406-119',
      name: 'Review',
      deleted: true,
      runs: 15,
      inAgents: 4,
      failed: 5,
      daily: [{ date: '2026-03-11', runs: 2, inAgents: 1 }],
      how: [{ name: 'agent', uses: 4 }],
    });
    expect(card.recent).toHaveLength(1);
  });
});

describe('toToolCard', () => {
  it('reads calls as runs and keeps the agents that call the tool', () => {
    const card = toToolCard({
      tool_name: 'search',
      kpis: { total_calls: 473, errors: 26, unique_users: 4, avg_duration_ms: 24300 },
      daily_usage: [{ date: '2026-03-11', calls: 10, errors: 1 }],
      agents: [{ entity_id: null, entity_name: 'Not recorded', calls: 3 }],
    });
    expect(card).toMatchObject({ id: 'search', runs: 473, failed: 26, ms: 24300 });
    expect(card.daily[0]).toEqual({ date: '2026-03-11', runs: 10, failed: 1 });
    expect(card.agents[0].id).toBeNull();
  });
});

describe('the type of the agents a card lists', () => {
  const kindById = new Map([
    ['1', 'pipeline'],
    ['2', 'agent'],
  ]);

  it('gives a caller of a tool the type the costs answer holds for its id', () => {
    const card = toToolCard(
      {
        tool_name: 'search',
        agents: [
          { entity_id: 1, entity_name: 'Flow', calls: 2 },
          { entity_id: null, entity_name: 'Not recorded', calls: 1 },
        ],
      },
      kindById,
    );
    expect(card.agents.map(agent => agent.kind)).toEqual(['pipeline', null]);
  });

  it('gives the agents of a user the same type', () => {
    const card = toUserCard(
      { user_id: 1, agents: [{ entity_id: 1, entity_name: 'Flow', runs: 3 }] },
      kindById,
    );
    expect(card.agents[0].kind).toBe('pipeline');
  });

  it('prefers the type the answer carries to the costs answer', () => {
    const card = toSkillCard(
      { agents: [{ entity_id: 1, entity_name: 'Flow', kind: 'agent', uses: 1 }] },
      kindById,
    );
    expect(card.agents[0].kind).toBe('agent');
  });

  it('leaves the type empty when nothing knows it', () => {
    const card = toToolCard({ tool_name: 'x', agents: [{ entity_id: 9, entity_name: 'Z', calls: 1 }] });
    expect(card.agents[0].kind).toBeNull();
  });
});

describe('toUserCard', () => {
  it('splits the activity into model calls, tool calls and agent runs', () => {
    const card = toUserCard({
      user_id: 25,
      user_name: 'Marco Rossi',
      kpis: {
        llm_events: 1829,
        tool_events: 10,
        agent_events: 3,
        errors: 62,
        active_days: 9,
        llm_cost: 1.92,
      },
      daily_activity: [{ date: '2026-03-11', llm: 5, tool: 2, agent: 1 }],
      agents: [{ entity_id: 1, entity_name: 'A', runs: 3 }],
      models: [{ model_name: 'gpt', display_name: 'GPT', calls: 7 }],
    });
    expect(card).toMatchObject({
      id: '25',
      llm: 1829,
      toolCalls: 10,
      agentRuns: 3,
      failed: 62,
      days: 9,
      daily: [{ date: '2026-03-11', llm: 5, toolCalls: 2, agentRuns: 1 }],
      agents: [{ id: '1', runs: 3 }],
      models: [{ name: 'GPT', calls: 7 }],
    });
  });
});
