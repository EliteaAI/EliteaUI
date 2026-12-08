import { describe, expect, it } from 'vitest';

import {
  SKILLS_EDIT_KEY,
  attachSkillItem,
  buildEditedToolRows,
  detachSkillItem,
  diffSkillSelection,
  skillContentEditKey,
  switchSkillItemVersion,
} from '../compareSkills.helpers';
import { splitSkillEdits } from '../editKinds.helpers';
import { hasUnsavedEdits, pickUnsavedEdits } from '../unsavedEdits.helpers';

const skill = (id, versionId, name = `Skill ${id}`) => ({
  skill_id: id,
  id,
  name,
  version_id: versionId,
  version_name: `v${versionId}`,
  entityType: 'skill',
});

const dataWith = (...skills) => ({ tools: [{ id: 9, entityType: 'toolkit', type: 'jira' }, ...skills] });

describe('diffSkillSelection', () => {
  it('attaches what is new and detaches what is gone', () => {
    const result = diffSkillSelection([skill(1, 10), skill(2, 20)], [skill(2, 20), skill(3, 30)]);
    expect(result.detach.map(s => s.skill_id)).toEqual([1]);
    expect(result.attach.map(s => s.skill_id)).toEqual([3]);
  });

  it('moves a skill to another version by detaching and attaching it', () => {
    const result = diffSkillSelection([skill(1, 10)], [skill(1, 11)]);
    expect(result.detach.map(s => s.version_id)).toEqual([10]);
    expect(result.attach.map(s => s.version_id)).toEqual([11]);
  });

  it('changes nothing for the same skills at the same versions', () => {
    expect(diffSkillSelection([skill(1, 10)], [skill(1, 10)])).toEqual({ detach: [], attach: [] });
  });
});

describe('skill selection edits', () => {
  it('attaches a skill once, at the version given', () => {
    const items = attachSkillItem([skill(1, 10)], skill(1, 12));
    expect(items).toHaveLength(1);
    expect(items[0].version_id).toBe(12);
  });

  it('detaches a skill', () => {
    expect(detachSkillItem([skill(1, 10), skill(2, 20)], 1).map(s => s.skill_id)).toEqual([2]);
  });

  it('switches the version of one skill only', () => {
    const items = switchSkillItemVersion([skill(1, 10), skill(2, 20)], 2, { id: 21, name: 'v21' });
    expect(items.map(s => s.version_id)).toEqual([10, 21]);
    expect(items[1].version_name).toBe('v21');
  });
});

describe('buildEditedToolRows', () => {
  it('shows a skill detached from its only side as a row that can be undone', () => {
    const rows = buildEditedToolRows({
      leftData: dataWith(skill(1, 10)),
      rightData: dataWith(),
      leftEdits: { [SKILLS_EDIT_KEY]: { items: [] } },
      rightEdits: {},
    });
    const row = rows.find(r => r.key === 'skill:1');
    expect(row.left).toBeNull();
    expect(row.savedLeft.skill_id).toBe(1);
  });

  it('shows an attached skill on both sides, and leaves tools alone', () => {
    const rows = buildEditedToolRows({
      leftData: dataWith(),
      rightData: dataWith(skill(1, 10)),
      leftEdits: { [SKILLS_EDIT_KEY]: { items: [skill(1, 10)] } },
      rightEdits: {},
    });
    const row = rows.find(r => r.key === 'skill:1');
    expect(row.left.version_id).toBe(10);
    expect(row.right.version_id).toBe(10);
    expect(rows.filter(r => r.key.startsWith('toolkit'))).toHaveLength(1);
  });
});

describe('unsaved skill edits', () => {
  const data = dataWith(skill(1, 10));

  it('is unsaved when the staged skills differ from the attached ones', () => {
    expect(hasUnsavedEdits({ [SKILLS_EDIT_KEY]: { items: [] } }, data)).toBe(true);
  });

  it('is saved again once the change is undone', () => {
    expect(hasUnsavedEdits({ [SKILLS_EDIT_KEY]: { items: [skill(1, 10)] } }, data)).toBe(false);
  });

  it('is unsaved when the skill content differs from the stored one, and saved when reverted', () => {
    const saved = { instructions: 'a', ignoreProjectContext: false };
    const key = skillContentEditKey(1);
    expect(hasUnsavedEdits({ [key]: { ...saved, instructions: 'b', saved } }, data)).toBe(true);
    expect(hasUnsavedEdits({ [key]: { ...saved, saved } }, data)).toBe(false);
  });

  it('picks only the edits that still differ', () => {
    const picked = pickUnsavedEdits(
      { [SKILLS_EDIT_KEY]: { items: [skill(1, 10)] }, instructions: 'x' },
      { ...data, instructions: 'y' },
    );
    expect(Object.keys(picked)).toEqual(['instructions']);
  });
});

describe('splitSkillEdits', () => {
  it('keeps the skill edits apart from the version fields', () => {
    const { skillEdits, fieldEdits } = splitSkillEdits({
      instructions: 'x',
      [SKILLS_EDIT_KEY]: { items: [] },
      [skillContentEditKey(4)]: { saved: {} },
    });
    expect(Object.keys(skillEdits)).toEqual([SKILLS_EDIT_KEY, skillContentEditKey(4)]);
    expect(Object.keys(fieldEdits)).toEqual(['instructions']);
  });
});
