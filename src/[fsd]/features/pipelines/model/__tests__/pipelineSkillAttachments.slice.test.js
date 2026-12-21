import { describe, expect, it } from 'vitest';

import reducer, {
  actions,
  name,
  selectAttachedSkills,
  selectAttachedSkillsOfVersion,
} from '../pipelineSkillAttachments.slice';

const entry = (skillId, versionId = 10, skillProjectId = 1) => ({ skillId, skillProjectId, versionId });

describe('pipelineSkillAttachments slice', () => {
  it('starts empty', () => {
    expect(selectAttachedSkills({ [name]: reducer(undefined, { type: 'init' }) })).toEqual([]);
  });

  it('is empty when the slice is not registered yet', () => {
    expect(selectAttachedSkills({})).toEqual([]);
  });

  it('collects the skills of every Apply without listing one twice', () => {
    let state = reducer(undefined, actions.addAttachedSkills([entry(1), entry(2)]));
    state = reducer(state, actions.addAttachedSkills([entry(2), entry(3)]));

    expect(state.attached.map(e => e.skillId)).toEqual([1, 2, 3]);
  });

  it('treats the same skill on another version or from another project as a different entry', () => {
    const state = reducer(
      undefined,
      actions.addAttachedSkills([entry(1, 10, 1), entry(1, 11, 1), entry(1, 10, 2)]),
    );

    expect(state.attached).toHaveLength(3);
  });

  it('clears the list', () => {
    const state = reducer(
      reducer(undefined, actions.addAttachedSkills([entry(1)])),
      actions.clearAttachedSkills(),
    );

    expect(state.attached).toEqual([]);
  });

  it('forgets only the skills of the version that was left', () => {
    const state = reducer(
      reducer(undefined, actions.addAttachedSkills([entry(1, 10), entry(2, 10), entry(3, 11)])),
      actions.removeAttachedSkillsOfVersion(10),
    );

    expect(state.attached.map(e => e.skillId)).toEqual([3]);
  });

  it('selects the skills of one version', () => {
    const root = {
      [name]: reducer(undefined, actions.addAttachedSkills([entry(1, 10), entry(2, 11)])),
    };

    expect(selectAttachedSkillsOfVersion(root, 11).map(e => e.skillId)).toEqual([2]);
    expect(selectAttachedSkillsOfVersion(root, 12)).toEqual([]);
  });
});
