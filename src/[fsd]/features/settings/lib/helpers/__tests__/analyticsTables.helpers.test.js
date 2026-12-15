import { describe, expect, it } from 'vitest';

import { buildTable } from '../analyticsTables.helpers';

const row = (key, cost, extra = {}) => ({
  key,
  name: key,
  cost,
  tokens: cost * 100,
  costParts: [cost, 0, 0, 0],
  tokenParts: [cost * 100, 0, 0, 0],
  calls: 1,
  ...extra,
});

const context = {
  current: {
    kpi: { cost: 10, tokens: 1000, calls: 4 },
    models: [row('a', 6), row('b', 4)],
    people: [],
    agents: [],
  },
  previous: { models: [row('a', 3)] },
  isTokens: false,
  isPersonalProject: false,
};

describe('buildTable', () => {
  it('has no table for an unknown id', () => {
    expect(buildTable('nope', context)).toBeNull();
  });

  it('builds a cost table sorted by the total, with share and change', () => {
    const table = buildTable('costs-models', context);
    expect(table.title).toBe('Spent by model');
    expect(table.sortBy).toBe('total');
    const keys = table.columns.map(c => c.key);
    expect(keys).toEqual(expect.arrayContaining(['name', 'total', 'share', 'change']));
    const share = table.columns.find(c => c.key === 'share');
    expect(share.format(table.rows[0])).toBe('60.0%');
  });

  it('leaves the change column out when Compare is off', () => {
    const table = buildTable('costs-models', { ...context, previous: null });
    expect(table.columns.some(c => c.key === 'change')).toBe(false);
  });

  it('counts tokens, not money, in the tokens unit', () => {
    const table = buildTable('costs-models', { ...context, isTokens: true });
    expect(table.title).toBe('Tokens by model');
    expect(table.columns.find(c => c.key === 'total').value(table.rows[0])).toBe(600);
  });

  it('sorts a row that grew from nothing above the grown ones', () => {
    const change = buildTable('costs-models', context).columns.find(c => c.key === 'change');
    expect(change.value(context.current.models[1])).toBe(Infinity);
    expect(change.value(context.current.models[0])).toBe(2);
  });

  it('hides the Users column of the model table in a personal project', () => {
    expect(buildTable('models', context).columns.some(c => c.key === 'users')).toBe(true);
    expect(
      buildTable('models', { ...context, isPersonalProject: true }).columns.some(c => c.key === 'users'),
    ).toBe(false);
  });

  it('adds a total row to the automations table', () => {
    expect(
      buildTable('automations', { ...context, current: { ...context.current, automations: [] } }).hasTotal,
    ).toBe(true);
  });
});
