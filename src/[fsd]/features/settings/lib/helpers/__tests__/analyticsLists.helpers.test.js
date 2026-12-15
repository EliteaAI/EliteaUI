import { describe, expect, it } from 'vitest';

import { money } from '../analyticsFormat.helpers.js';
import {
  agentUses,
  averageTime,
  comparison,
  failureChange,
  failureTypes,
  insideRuns,
  listColumns,
  normalizeName,
  skillUses,
  sum,
  timeChange,
  worstRows,
} from '../analyticsLists.helpers.js';

const agent = (name, runs, extra = {}) => ({ name, runs, failed: 0, ms: 100, users: 1, ...extra });

describe('analyticsLists.helpers', () => {
  it('sums a key and ignores missing values', () => {
    expect(sum([{ a: 2 }, { a: undefined }, { a: 3 }], 'a')).toBe(5);
  });

  it('matches a tool to an agent by name, ignoring case and signs', () => {
    expect(normalizeName('Fairy-Tale File_Creator')).toBe('fairytalefilecreator');
    expect(
      insideRuns(agent('Fairy Tale File Creator', 3), [{ name: 'fairy_tale_file_creator', runs: 7 }]),
    ).toBe(7);
    expect(insideRuns(agent('Other', 3), [{ name: 'x', runs: 7 }])).toBe(0);
  });

  it('counts agent uses as own runs, runs inside others, or both', () => {
    const rows = [agent('A', 10), agent('B', 5)];
    const tools = [{ name: 'a', runs: 4 }];
    expect(agentUses(rows, tools, 'all')).toBe(19);
    expect(agentUses(rows, tools, 'own')).toBe(15);
    expect(agentUses(rows, tools, 'inside')).toBe(4);
  });

  it('counts skill uses the same three ways', () => {
    const rows = [{ runs: 3, inAgents: 5 }];
    expect([skillUses(rows, 'all'), skillUses(rows, 'own'), skillUses(rows, 'inside')]).toEqual([8, 3, 5]);
  });

  it('averages time weighted by runs', () => {
    expect(averageTime([agent('a', 1, { ms: 100 }), agent('b', 3, { ms: 200 })])).toBe(175);
    expect(averageTime([])).toBe(0);
  });

  describe('comparison', () => {
    it('says nothing when there is nothing now and nothing before', () => {
      expect(comparison(0, 0, 7)).toBeNull();
    });

    it('says none in the previous days when nothing was there before', () => {
      expect(comparison(5, 0, 30)).toMatchObject({ text: 'none in the previous 30 days', tone: 'flat' });
      expect(comparison(5, 0, 1).text).toBe('none in the previous day');
    });

    it('shows a rise with the previous value in plain text', () => {
      expect(comparison(150, 100, 7)).toMatchObject({ text: '+50%', rest: ' vs 100' });
    });

    it('does not show a ratio when money rises from almost nothing', () => {
      expect(comparison(2, 0.001, 7, money, 'cost')).toMatchObject({ text: 'from', rest: ' < $0.01' });
    });

    it('says same as before when it did not move', () => {
      expect(comparison(100, 100, 7).text).toBe('same as before');
    });
  });

  it('colours a failure share that rose more than a point as bad', () => {
    expect(failureChange([10, 100], [2, 100])).toMatchObject({ text: 'from 2.0%', tone: 'bad', arrow: '▲ ' });
    expect(failureChange([2, 100], [10, 100])).toMatchObject({ tone: 'down', arrow: '▼ ' });
    expect(failureChange([5, 100], [5, 100])).toMatchObject({ text: 'was 5.0%', tone: 'flat', arrow: '' });
  });

  it('reads the time change with a five percent margin', () => {
    expect(timeChange(1000, 0)).toBeNull();
    expect(timeChange(1040, 1000)).toMatchObject({ text: 'was 1.0 s', tone: 'flat' });
    expect(timeChange(2000, 1000)).toMatchObject({ text: 'from 1.0 s', tone: 'up' });
  });

  describe('listColumns', () => {
    it('gives each tab its usage columns', () => {
      const keys = tab => listColumns(tab, 'usage', []).map(({ key }) => key);
      expect(keys('agents')).toEqual(['runs', 'inside', 'failed', 'cost', 'ms', 'users']);
      expect(keys('tools')).toEqual(['runs', 'failed', 'ms', 'users']);
      expect(keys('users')).toEqual(['llm', 'days', 'tool', 'agent', 'skill', 'failed']);
    });

    it('gives the same spent and token columns to every tab, chats with a column per response', () => {
      expect(listColumns('agents', 'cost', []).map(({ key }) => key)).toEqual([
        'cost',
        'in',
        'out',
        'cr',
        'cw',
      ]);
      expect(listColumns('agents', 'tokens', []).map(({ key }) => key)).toEqual([
        'tokens',
        'in',
        'out',
        'cr',
        'cw',
      ]);
      expect(listColumns('chats', 'cost', []).map(({ key }) => key)[1]).toBe('perResponse');
    });

    it('shows a skill that only ran inside agents with no spent and no time of its own', () => {
      const [cost, time] = listColumns('skills', 'usage', []).filter(({ key }) =>
        ['cost', 'ms'].includes(key),
      );
      const row = { runs: 0, inAgents: 4, cost: 0, ms: 0, costParts: [], tokenParts: [] };
      expect(cost.format(row)).toBe('—');
      expect(time.format(row)).toBe('—');
    });

    it('sorts a failed cell with nothing to divide by last', () => {
      const failedColumn = listColumns('agents', 'usage', []).find(({ key }) => key === 'failed');
      expect(failedColumn.value({ runs: 0, failed: 0 })).toBe(-1);
      expect(failedColumn.value({ runs: 4, failed: 1 })).toBe(1);
    });

    it('counts the uses inside other agents from the tool rows', () => {
      const inside = listColumns('agents', 'usage', [{ name: 'a', runs: 9 }]).find(
        ({ key }) => key === 'inside',
      );
      expect(inside.value(agent('A', 1))).toBe(9);
    });
  });

  it('lists the ten worst of agents and tools, filtered', () => {
    const agents = [agent('A', 5, { failed: 2, kind: 'pipeline' }), agent('B', 5)];
    const tools = [agent('t', 5, { failed: 4 })];
    const kindOfTool = () => 'tool';
    const all = worstRows({ agents, tools, filter: 'all', kindOfTool });
    expect(all.map(row => row.name)).toEqual(['t', 'A']);
    expect(all[1].type).toBe('Pipeline');
    expect(worstRows({ agents, tools, filter: 'tools', kindOfTool }).map(row => row.name)).toEqual(['t']);
  });

  it('puts the failure types that happened in order of their failure share', () => {
    const health = { llm: [100, 10, 5], tool: [10, 5, 5], api: [0, 0, 0], rpc: [50, 5, 1] };
    expect(failureTypes(health)).toEqual(['tool', 'llm', 'rpc']);
  });
});
