import { describe, expect, it } from 'vitest';

import {
  RUN_FAIL_COLUMNS,
  RUN_TOOL_COLUMNS,
  durationLong,
  runBoxFacts,
  runBoxParts,
  runInfoLine,
  timeLong,
} from '../analyticsRun.helpers.js';

describe('durationLong', () => {
  it('says the seconds of a run of a minute or more', () => {
    expect(durationLong(168000)).toBe('2 min 48 s');
    expect(durationLong(60000)).toBe('1 min 0 s');
  });

  it('keeps the short format under a minute', () => {
    expect(durationLong(0)).toBe('—');
    expect(durationLong(1500)).not.toContain('min');
  });
});

describe('timeLong', () => {
  it('shows a dash without a time', () => {
    expect(timeLong(null)).toBe('—');
  });

  it('shows the month, day and the time with seconds', () => {
    expect(timeLong(new Date(2026, 10, 18, 23, 1, 5).toISOString())).toBe('Nov 18, 23:01:05');
  });
});

describe('runInfoLine', () => {
  it('joins what is known with a middle dot', () => {
    expect(
      runInfoLine({ started: 'Nov 18, 23:01', durationMs: 168000, version: 'base', user: 'Anna Lee' }),
    ).toBe('Started Nov 18, 23:01 · 2 min 48 s · Version base · Anna Lee');
  });

  it('leaves out what is missing', () => {
    expect(runInfoLine({ started: 'Nov 18, 23:01', version: '' })).toBe('Started Nov 18, 23:01');
    expect(runInfoLine({})).toBe('');
  });
});

describe('run table columns', () => {
  const tool = { name: 'search', id: 'search', kind: 'tool', calls: 2, failed: 1, ms: 200 };

  it('links a tool to its own card and an agent to the agent card', () => {
    const [name] = RUN_TOOL_COLUMNS;

    expect(name.link(tool)).toEqual({ tab: 'tools', id: 'search' });
    expect(name.link({ ...tool, kind: 'agent', id: '7' })).toEqual({ tab: 'agents', id: '7' });
  });

  it('sorts a tool never called below the rest by failed calls', () => {
    const failed = RUN_TOOL_COLUMNS.find(column => column.key === 'failed');

    expect(failed.value({ calls: 0, failed: 0 })).toBe(-1);
    expect(failed.value(tool)).toBe(1);
  });

  it('names the type of a failed call', () => {
    const type = RUN_FAIL_COLUMNS.find(column => column.key === 'type');

    expect(type.value({ type: 'llm' })).toBe('Model call');
    expect(type.value({ type: 'tool' })).toBe('Tool call');
  });
});

describe('runBoxFacts', () => {
  it('names each fact and marks the failed calls', () => {
    expect(runBoxFacts({ durationMs: 168000, modelCalls: 4, toolCalls: 3, errors: 2 }, 'base')).toEqual([
      ['Duration', '2 min 48 s'],
      ['Model calls', '4'],
      ['Tool calls', '3'],
      ['Failed calls', '2', true],
      ['Version', 'base'],
    ]);
  });

  it('leaves out what the run does not have', () => {
    expect(runBoxFacts({ durationMs: 0, modelCalls: 1, toolCalls: 0, errors: 0 }, '')).toEqual([
      ['Model calls', '1'],
    ]);
  });
});

describe('runBoxParts', () => {
  it('lists the parts that cost something, the largest first, with their share', () => {
    const parts = runBoxParts([1, 3, 0, 0]);

    expect(parts.map(part => part.label)).toEqual(['Output', 'Input']);
    expect(parts[0].share).toBe(75);
  });

  it('is empty for a run that spent nothing', () => {
    expect(runBoxParts([0, 0, 0, 0])).toEqual([]);
  });
});
