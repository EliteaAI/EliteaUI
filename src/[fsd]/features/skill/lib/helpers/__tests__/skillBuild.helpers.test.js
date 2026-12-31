import { describe, expect, it } from 'vitest';

import {
  EMPTY_SKILL_VALUES,
  buildDraftDescription,
  computeBuildSteps,
  hasSkillFormInput,
  mergeBuildDraft,
} from '../skillBuild.helpers';

const formWith = (overrides = {}, details = {}) => ({
  name: '',
  description: '',
  version_details: { instructions: '', ...details },
  ...overrides,
});

const ALL_APPLIED = { name: true, description: true, instructions: true };

describe('hasSkillFormInput', () => {
  it('is false for an untouched or missing form', () => {
    expect(hasSkillFormInput(undefined)).toBe(false);
    expect(hasSkillFormInput(formWith())).toBe(false);
    expect(hasSkillFormInput(EMPTY_SKILL_VALUES)).toBe(false);
  });

  it('ignores whitespace', () => {
    expect(hasSkillFormInput(formWith({ name: '   ' }))).toBe(false);
  });

  it.each([
    ['name', formWith({ name: 'pdf-reader' })],
    ['description', formWith({ description: 'x' })],
    ['instructions', formWith({}, { instructions: 'x' })],
  ])('is true for any length of %s', (_label, values) => {
    expect(hasSkillFormInput(values)).toBe(true);
  });
});

describe('buildDraftDescription', () => {
  it('returns the prompt alone when nothing was typed', () => {
    expect(buildDraftDescription('Make a skill', formWith())).toBe('Make a skill');
    expect(buildDraftDescription('Make a skill', null)).toBe('Make a skill');
  });

  it('appends only the filled fields', () => {
    const sent = buildDraftDescription('Make a skill', formWith({ name: 'pdf-reader' }));

    expect(sent).toContain('Make a skill');
    expect(sent).toContain('Name: pdf-reader');
    expect(sent).not.toContain('Description:');
    expect(sent).not.toContain('Instructions:');
  });

  it('names the instructions field "Instructions"', () => {
    expect(buildDraftDescription('p', formWith({}, { instructions: 'Read PDFs' }))).toContain(
      'Instructions: Read PDFs',
    );
  });
});

describe('computeBuildSteps', () => {
  it('always shows General, Instructions and Summary', () => {
    expect(computeBuildSteps().map(step => step.key)).toEqual(['general', 'instructions', 'summary']);
  });
});

describe('mergeBuildDraft', () => {
  const draft = { name: 'ai-name', description: 'AI description', instructions: 'AI instructions' };

  it('uses the AI values when the form was empty', () => {
    expect(mergeBuildDraft(EMPTY_SKILL_VALUES, draft, ALL_APPLIED)).toEqual(draft);
  });

  it('uses the AI value of a filled field while "Use suggested" is checked', () => {
    expect(mergeBuildDraft(formWith({ name: 'mine' }), draft, ALL_APPLIED).name).toBe('ai-name');
  });

  it('keeps the user text of a filled field when "Use suggested" is unchecked', () => {
    const merged = mergeBuildDraft(formWith({ name: 'mine' }, { instructions: 'my instructions' }), draft, {
      ...ALL_APPLIED,
      name: false,
      instructions: false,
    });

    expect(merged).toEqual({
      name: 'mine',
      description: 'AI description',
      instructions: 'my instructions',
    });
  });

  it('still takes the AI value of an empty field when its flag is unchecked', () => {
    expect(mergeBuildDraft(EMPTY_SKILL_VALUES, draft, { ...ALL_APPLIED, name: false }).name).toBe('ai-name');
  });

  it('returns only the fields a skill has', () => {
    expect(Object.keys(mergeBuildDraft(EMPTY_SKILL_VALUES, draft, ALL_APPLIED)).sort()).toEqual([
      'description',
      'instructions',
      'name',
    ]);
  });
});
