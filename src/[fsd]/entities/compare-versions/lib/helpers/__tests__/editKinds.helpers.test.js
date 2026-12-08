import { describe, expect, it } from 'vitest';

import { EDIT_GROUPS, editKindOfKey, editKindOfValue, splitSkillEdits } from '../editKinds.helpers';

describe('edit kinds', () => {
  it('tells the kind of an edit by its key', () => {
    expect(editKindOfKey('skills').group).toBe(EDIT_GROUPS.skills);
    expect(editKindOfKey('skill-content:3').group).toBe(EDIT_GROUPS.skills);
    expect(editKindOfKey('instructions').group).toBe(EDIT_GROUPS.fields);
  });

  it('tells the kind of an edit by its value', () => {
    expect(editKindOfValue({ items: [] }).group).toBe(EDIT_GROUPS.skills);
    expect(editKindOfValue({ saved: {} }).group).toBe(EDIT_GROUPS.skills);
    expect(editKindOfValue('text').group).toBe(EDIT_GROUPS.fields);
    expect(editKindOfValue(['starter']).group).toBe(EDIT_GROUPS.fields);
  });

  it('takes the saved skills of the data for the skills edit, and nothing for a content edit', () => {
    const data = {
      tools: [
        { entityType: 'skill', skill_id: 1 },
        { entityType: 'tool', id: 2 },
      ],
    };
    expect(editKindOfKey('skills').savedValueOf('skills', data)).toEqual([data.tools[0]]);
    expect(editKindOfKey('skill-content:1').savedValueOf('skill-content:1', data)).toBeUndefined();
  });

  it('splits the edits by the Save button that stores them', () => {
    const { skillEdits, fieldEdits } = splitSkillEdits({ instructions: 'x', skills: { items: [] } });
    expect(Object.keys(skillEdits)).toEqual(['skills']);
    expect(Object.keys(fieldEdits)).toEqual(['instructions']);
  });
});
