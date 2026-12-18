import { describe, expect, it } from 'vitest';

import { getSuggestedToolKeys, snapshotCurrentTools } from '../aiEditEntity.helpers';

describe('getSuggestedToolKeys', () => {
  it('builds type:id keys for every suggestion kind', () => {
    const keys = getSuggestedToolKeys({
      suggested_toolkits: [{ id: 1 }],
      suggested_mcp: [{ id: 2 }],
      suggested_agents: [{ id: 3 }],
      suggested_pipelines: [{ id: 4 }],
      suggested_skills: [{ id: 5 }],
    });
    expect([...keys]).toEqual(['toolkit:1', 'mcp:2', 'agent:3', 'pipeline:4', 'skill:5']);
  });

  it('is empty without a draft', () => {
    expect(getSuggestedToolKeys(undefined).size).toBe(0);
  });
});

describe('snapshotCurrentTools', () => {
  it('points application tools at their application and appends skills by skill id', () => {
    const result = snapshotCurrentTools(
      [
        { id: 10, type: 'application', settings: { application_id: 77 } },
        { id: 11, type: 'toolkit' },
      ],
      [{ id: 900, skill_id: 31 }],
    );
    expect(result).toEqual([
      { id: 77, toolRecordId: 10, type: 'application', settings: { application_id: 77 } },
      { id: 11, type: 'toolkit' },
      { id: 31, skill_id: 31, type: 'skill' },
    ]);
  });

  it('copes with missing lists', () => {
    expect(snapshotCurrentTools()).toEqual([]);
  });
});
