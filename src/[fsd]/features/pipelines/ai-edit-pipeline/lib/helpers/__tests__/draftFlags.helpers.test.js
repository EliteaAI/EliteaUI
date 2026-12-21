import { describe, expect, it } from 'vitest';

import { applyDraftFlags, mergeDraftWithCurrent } from '../draftFlags.helpers';

const ALL_ON = {
  name: true,
  description: true,
  pipeline_yaml: true,
  welcome_message: true,
  conversation_starters: true,
};

const draft = {
  name: 'AI name',
  description: 'AI description',
  pipeline_yaml: 'nodes: []',
  welcome_message: 'AI welcome',
  conversation_starters: ['One', ' ', 'Two'],
  suggested_skills: [{ id: 1 }],
};

const current = {
  name: 'Current name',
  description: 'Current description',
  version_details: {
    instructions: 'current: yaml',
    welcome_message: 'Current welcome',
    conversation_starters: ['Current starter'],
  },
};

describe('applyDraftFlags', () => {
  it('keeps every field when all flags are on, dropping blank starters', () => {
    const applied = applyDraftFlags(draft, ALL_ON);
    expect(applied.name).toBe('AI name');
    expect(applied.pipeline_yaml).toBe('nodes: []');
    expect(applied.conversation_starters).toEqual(['One', 'Two']);
  });

  it('leaves out a field whose flag is off and keeps the rest of the draft', () => {
    const applied = applyDraftFlags(draft, { ...ALL_ON, name: false, conversation_starters: false });
    expect(applied.name).toBeUndefined();
    expect(applied.conversation_starters).toBeUndefined();
    expect(applied.description).toBe('AI description');
    expect(applied.suggested_skills).toEqual([{ id: 1 }]);
  });
});

describe('chat starters of a draft that has none', () => {
  it.each([undefined, null])('are left out, not turned into an empty list, when the draft has %s', value => {
    const applied = applyDraftFlags({ ...draft, conversation_starters: value }, ALL_ON);
    expect(applied.conversation_starters).toBeUndefined();
  });

  it('are cleared only by an explicit empty list', () => {
    expect(applyDraftFlags({ ...draft, conversation_starters: [] }, ALL_ON).conversation_starters).toEqual(
      [],
    );
  });

  it.each([undefined, null])('keep the current ones in the Summary when the draft has %s', value => {
    const merged = mergeDraftWithCurrent({ ...draft, conversation_starters: value }, current, ALL_ON);
    expect(merged.conversation_starters).toEqual(['Current starter']);
  });

  it('show an empty list in the Summary when the draft clears them', () => {
    const merged = mergeDraftWithCurrent({ ...draft, conversation_starters: [] }, current, ALL_ON);
    expect(merged.conversation_starters).toEqual([]);
  });
});

describe('mergeDraftWithCurrent', () => {
  it('shows the draft where applied and the current value where not', () => {
    const merged = mergeDraftWithCurrent(draft, current, {
      ...ALL_ON,
      description: false,
      pipeline_yaml: false,
      conversation_starters: false,
    });
    expect(merged).toEqual({
      name: 'AI name',
      description: 'Current description',
      pipeline_yaml: 'current: yaml',
      welcome_message: 'AI welcome',
      conversation_starters: ['Current starter'],
    });
  });

  it('falls back to empty values when the draft or the pipeline lacks a field', () => {
    expect(mergeDraftWithCurrent({}, {}, ALL_ON)).toEqual({
      name: '',
      description: '',
      pipeline_yaml: '',
      welcome_message: '',
      conversation_starters: [],
    });
    expect(
      mergeDraftWithCurrent({}, undefined, { ...ALL_ON, name: false, conversation_starters: false }),
    ).toMatchObject({
      name: '',
      conversation_starters: [],
    });
  });
});
