import { describe, expect, it } from 'vitest';

import {
  activationRows,
  entityChart,
  entityCuts,
  entitySheet,
  parseSkillId,
} from '../analyticsEntityCard.helpers.js';

const range = { from: new Date('2026-03-10T00:00:00'), to: new Date('2026-03-13T23:59:59') };

describe('parseSkillId', () => {
  it('splits the project from the skill id', () => {
    expect(parseSkillId('406-119')).toEqual({ skillProjectId: '406', skillId: '119' });
  });
});

describe('activationRows', () => {
  it('lists sources, then the callers, then the calls with no caller on record', () => {
    const rows = activationRows({
      sources: [{ key: 'chat', name: 'chat', runs: 4, tokens: 10, cost: 0.1 }],
      callers: [{ id: '7', name: 'Reviewer', calls: 2 }],
      inside: 5,
    });
    expect(rows.map(row => [row.name, row.uses])).toEqual([
      ['Chat', 4],
      ['Reviewer', 2],
      ['Called as a tool, caller not recorded', 3],
    ]);
    expect(rows[1].tokens).toBeNull();
  });

  it('keeps the type of a caller, so a pipeline gets its own icon', () => {
    const rows = activationRows({
      sources: [],
      callers: [
        { id: '7', name: 'Reviewer', kind: 'pipeline', calls: 2 },
        { id: '8', name: 'Helper', calls: 1 },
      ],
      inside: 3,
    });
    expect(rows.map(row => row.kind)).toEqual(['pipeline', 'agent']);
  });

  it('adds no «not recorded» row when every call has a caller', () => {
    const rows = activationRows({ sources: [], callers: [{ id: '7', name: 'A', calls: 2 }], inside: 2 });
    expect(rows).toHaveLength(1);
  });
});

describe('entityCuts', () => {
  const agent = {
    models: [{ key: 'm', name: 'GPT', runs: 1, calls: 2, tokens: 3, cost: 0.1 }],
    tools: [],
    skills: [],
    people: [{ key: '1', id: '1', name: 'Ann', runs: 5, failed: 1, ms: 100 }],
    versions: [],
    sources: [],
  };

  it('drops a cut with no rows', () => {
    expect(entityCuts('agents', { card: agent }).map(([key]) => key)).toEqual(['models', 'people']);
  });

  it('gives a tool the users and agents cuts', () => {
    const tool = { people: [{ key: '1', id: '1', name: 'Ann', calls: 3, failed: 0, ms: 5 }], agents: [] };
    expect(entityCuts('tools', { card: tool }).map(([key]) => key)).toEqual(['people']);
  });

  it('sorts a user name link to the users tab', () => {
    const [, , , columns] = entityCuts('agents', { card: agent }).find(([key]) => key === 'people');
    expect(columns[0].link(agent.people[0])).toEqual({ tab: 'users', id: '1' });
  });
});

describe('entityChart', () => {
  const card = {
    daily: [
      { date: '2026-03-11', runs: 3, failed: 1 },
      { date: '2026-03-12', runs: 2, failed: 0 },
    ],
  };

  it('fills every day of the range and splits success from failed', () => {
    const chart = entityChart({ tab: 'agents', card, before: null, range });
    expect(chart.dates).toHaveLength(4);
    expect(chart.values).toEqual([
      [0, 0],
      [2, 1],
      [2, 0],
      [0, 0],
    ]);
  });

  it('draws nothing for activity on one day', () => {
    expect(entityChart({ tab: 'agents', card: { daily: [card.daily[0]] }, before: null, range })).toBeNull();
  });

  it('says a user has no call of the chosen kind', () => {
    const user = { daily: [{ date: '2026-03-11', llm: 4, toolCalls: 0, agentRuns: 0 }] };
    expect(entityChart({ tab: 'users', card: user, before: null, range, measure: 'toolCalls' }).isEmpty).toBe(
      true,
    );
  });
});

describe('entitySheet', () => {
  it('has the numbers on top and a section for every cut and for the runs', () => {
    const card = {
      name: 'Reviewer',
      kind: 'agent',
      runs: 5,
      failed: 1,
      users: 2,
      cost: 0.5,
      tokens: 100,
      models: [{ key: 'm', name: 'GPT', runs: 1, calls: 2, tokens: 3, cost: 0.1 }],
      tools: [],
      skills: [],
      people: [],
      versions: [],
      sources: [],
    };
    const cuts = entityCuts('agents', { card });
    const sheet = entitySheet({
      tab: 'agents',
      card,
      cuts,
      runs: [
        {
          key: 'r',
          started: '2026-03-12T10:00:00',
          user: 'Ann',
          models: ['GPT'],
          tokens: 3,
          cost: 0.1,
          failed: true,
        },
      ],
      projectName: 'Project',
      range,
    });
    expect(sheet.sheetName).toBe('Agent');
    expect(sheet.sections.map(section => section.title)).toEqual(['Models', 'Runs']);
    expect(sheet.sections[1].rows[0].failed).toBe('Failed');
  });
});
