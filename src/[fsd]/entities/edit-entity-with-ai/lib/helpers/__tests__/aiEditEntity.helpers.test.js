import { describe, expect, it } from 'vitest';

import { splitToolsAndSkills } from '../aiEditEntity.helpers';

describe('splitToolsAndSkills', () => {
  it('puts skills in their own group and keeps the order', () => {
    const items = [
      { id: 1, entityType: 'toolkit' },
      { id: 2, entityType: 'skill' },
      { id: 3, entityType: 'agent' },
      { id: 4, entityType: 'skill' },
      { id: 5, entityType: 'mcp' },
      { id: 6, entityType: 'pipeline' },
    ];

    const { tools, skills } = splitToolsAndSkills(items);

    expect(tools.map(item => item.id)).toEqual([1, 3, 5, 6]);
    expect(skills.map(item => item.id)).toEqual([2, 4]);
  });

  it('accepts a custom way to read the type and an empty list', () => {
    const { tools, skills } = splitToolsAndSkills(
      [{ kind: 'skill' }, { kind: 'toolkit' }],
      item => item.kind,
    );

    expect(tools).toHaveLength(1);
    expect(skills).toHaveLength(1);
    expect(splitToolsAndSkills()).toEqual({ tools: [], skills: [] });
  });
});
