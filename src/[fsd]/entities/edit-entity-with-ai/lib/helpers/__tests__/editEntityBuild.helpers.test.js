import { describe, expect, it } from 'vitest';

import {
  EMPTY_BUILD_VALUES,
  buildDraftDescriptionFromForm,
  hasBuildFormInput,
  hasToolSuggestions,
  mergeBuildDraftValues,
} from '../editEntityBuild.helpers';

describe('hasBuildFormInput', () => {
  it('is false for nothing or blank values', () => {
    expect(hasBuildFormInput(undefined)).toBe(false);
    expect(hasBuildFormInput(EMPTY_BUILD_VALUES)).toBe(false);
    expect(hasBuildFormInput({ name: ' ', version_details: { conversation_starters: ['', ' '] } })).toBe(
      false,
    );
  });

  it('is true when any field has text', () => {
    expect(hasBuildFormInput({ name: 'A' })).toBe(true);
    expect(hasBuildFormInput({ version_details: { instructions: 'x' } })).toBe(true);
    expect(hasBuildFormInput({ version_details: { conversation_starters: ['', 'hi'] } })).toBe(true);
  });
});

describe('buildDraftDescriptionFromForm', () => {
  it('returns the prompt alone without form input', () => {
    expect(buildDraftDescriptionFromForm('Make it', EMPTY_BUILD_VALUES, 'Instructions')).toBe('Make it');
  });

  it('labels the main text field with the given label', () => {
    const values = { name: 'Bot', version_details: { instructions: 'nodes: []' } };
    const text = buildDraftDescriptionFromForm('Make it', values, 'Pipeline YAML');
    expect(text).toContain('Name: Bot');
    expect(text).toContain('Pipeline YAML: nodes: []');
    expect(text).not.toContain('Instructions:');
  });
});

describe('mergeBuildDraftValues', () => {
  const draft = { name: 'AI', pipeline_yaml: 'ai: yaml', conversation_starters: ['ai'] };
  const values = { name: 'Mine', version_details: { instructions: 'my yaml', conversation_starters: [] } };

  it('keeps the user value of an unchecked field under the body key and takes the draft elsewhere', () => {
    const merged = mergeBuildDraftValues(
      values,
      draft,
      { name: false, pipeline_yaml: false },
      'pipeline_yaml',
    );
    expect(merged.name).toBe('Mine');
    expect(merged.pipeline_yaml).toBe('my yaml');
    expect(merged.conversation_starters).toEqual(['ai']);
    expect(merged).not.toHaveProperty('instructions');
  });

  it('takes the draft for every checked field', () => {
    const merged = mergeBuildDraftValues(values, draft, { name: true, pipeline_yaml: true }, 'pipeline_yaml');
    expect(merged).toMatchObject({ name: 'AI', pipeline_yaml: 'ai: yaml' });
  });
});

describe('hasToolSuggestions', () => {
  it('detects any non-empty suggestion list', () => {
    expect(hasToolSuggestions({})).toBe(false);
    expect(hasToolSuggestions({ suggested_skills: [] })).toBe(false);
    expect(hasToolSuggestions({ suggested_mcp: [{ id: 1 }] })).toBe(true);
  });
});
