import { describe, expect, it } from 'vitest';

import reducer, {
  actions,
  selectAppliedAttachmentsOfVersion,
  selectRemovedAttachmentsOfVersion,
} from '../agentAppliedAttachments.slice';

const toolkit = { kind: 'toolkit', toolkitId: 1, entityId: 9, versionId: 5 };
const skill = { kind: 'skill', skillId: 1, skillProjectId: 3, versionId: 5 };

const run = (...list) => list.reduce((state, action) => reducer(state, action), undefined);

describe('agentAppliedAttachments slice', () => {
  it('keeps what an Apply attached and does not add the same relation twice', () => {
    const state = run(
      actions.addAppliedAttachments([toolkit, skill]),
      actions.addAppliedAttachments([toolkit]),
    );

    expect(state.attached).toEqual([toolkit, skill]);
  });

  it('tells a toolkit and a skill with the same id apart', () => {
    const state = run(actions.addAppliedAttachments([toolkit, { ...skill, skillId: 1 }]));

    expect(state.attached).toHaveLength(2);
  });

  it('takes the entries of one version out and keeps the others', () => {
    const other = { ...toolkit, versionId: 6 };
    const state = run(
      actions.addAppliedAttachments([toolkit, other]),
      actions.removeAppliedAttachmentsOfVersion(5),
    );

    expect(state.attached).toEqual([other]);
  });

  it('forgets everything after a save', () => {
    const state = run(actions.addAppliedAttachments([toolkit]), actions.clearAppliedAttachments());

    expect(state.attached).toEqual([]);
  });

  it('keeps what an Apply removed, once, so Discard can attach it again', () => {
    const removed = { ...toolkit, selectedTools: ['a'] };
    const state = run(actions.addRemovedAttachments([removed]), actions.addRemovedAttachments([removed]));

    expect(state.removed).toEqual([removed]);
    expect(selectRemovedAttachmentsOfVersion({ agentAppliedAttachments: state }, 5)).toEqual([removed]);
    expect(selectRemovedAttachmentsOfVersion({ agentAppliedAttachments: state }, 6)).toEqual([]);
  });

  it('leaves no trace when an Apply removes what an earlier Apply attached', () => {
    const state = run(actions.addAppliedAttachments([toolkit]), actions.addRemovedAttachments([toolkit]));

    expect(state.attached).toEqual([]);
    expect(state.removed).toEqual([]);
  });

  it('leaves no trace when an Apply attaches again what an earlier Apply removed', () => {
    const state = run(actions.addRemovedAttachments([toolkit]), actions.addAppliedAttachments([toolkit]));

    expect(state.attached).toEqual([]);
    expect(state.removed).toEqual([]);
  });

  it('forgets the removed ones of a version, or all after a save', () => {
    const other = { ...toolkit, versionId: 6 };
    const both = run(actions.addRemovedAttachments([toolkit, other]));

    expect(reducer(both, actions.removeAppliedAttachmentsOfVersion(5)).removed).toEqual([other]);
    expect(reducer(both, actions.clearAppliedAttachments()).removed).toEqual([]);
  });

  it('selects the entries of one version', () => {
    const other = { ...toolkit, versionId: 6 };
    const state = { agentAppliedAttachments: run(actions.addAppliedAttachments([toolkit, other])) };

    expect(selectAppliedAttachmentsOfVersion(state, 6)).toEqual([other]);
    expect(selectAppliedAttachmentsOfVersion({}, 6)).toEqual([]);
  });
});
