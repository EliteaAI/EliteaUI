import { describe, expect, it } from 'vitest';

import {
  buildPipelineDraftDescription,
  computePipelineBuildSteps,
  hasPipelineFormInput,
  mergePipelineBuildDraft,
} from '../pipelineBuild.helpers';

const ALL_APPLIED = {
  name: true,
  description: true,
  pipeline_yaml: true,
  welcome_message: true,
  conversation_starters: true,
};

const draft = {
  name: 'AI name',
  description: 'AI description',
  pipeline_yaml: 'nodes: ai',
  welcome_message: 'AI welcome',
  conversation_starters: ['AI starter'],
};

describe('hasPipelineFormInput', () => {
  it('is false for an untouched form', () => {
    expect(hasPipelineFormInput({ name: ' ', description: '', version_details: {} })).toBe(false);
    expect(hasPipelineFormInput(undefined)).toBe(false);
  });

  it.each([
    [{ name: 'Pipeline 1' }],
    [{ description: 'text' }],
    [{ version_details: { instructions: 'nodes: []' } }],
    [{ version_details: { welcome_message: 'hi' } }],
    [{ version_details: { conversation_starters: ['', 'a'] } }],
  ])('is true when the user entered something (%j)', values => {
    expect(hasPipelineFormInput(values)).toBe(true);
  });
});

describe('buildPipelineDraftDescription', () => {
  it('sends the prompt alone when nothing was entered', () => {
    expect(buildPipelineDraftDescription('Make a pipeline', null)).toBe('Make a pipeline');
  });

  it('adds what the user entered so the suggestion builds on it', () => {
    const text = buildPipelineDraftDescription('Make a pipeline', {
      name: 'My flow',
      description: '',
      version_details: { instructions: 'nodes: x', conversation_starters: ['a', '', 'b'] },
    });

    expect(text).toContain('Make a pipeline');
    expect(text).toContain('Name: My flow');
    expect(text).toContain('Pipeline YAML: nodes: x');
    expect(text).toContain('Conversation starters: a | b');
    expect(text).not.toContain('Description:');
  });
});

describe('mergePipelineBuildDraft', () => {
  const user = {
    name: 'User name',
    description: 'User description',
    version_details: {
      instructions: 'nodes: user',
      welcome_message: 'User welcome',
      conversation_starters: ['User starter'],
    },
  };

  it('takes the suggestion for every field when all are used', () => {
    expect(mergePipelineBuildDraft(user, draft, ALL_APPLIED)).toEqual(draft);
  });

  it('keeps the value the user filled when "Use suggested" is off', () => {
    const merged = mergePipelineBuildDraft(user, draft, {
      ...ALL_APPLIED,
      name: false,
      pipeline_yaml: false,
      conversation_starters: false,
    });

    expect(merged.name).toBe('User name');
    expect(merged.pipeline_yaml).toBe('nodes: user');
    expect(merged.conversation_starters).toEqual(['User starter']);
    expect(merged.description).toBe('AI description');
  });

  it('still takes the suggestion for a field the user left empty, whatever the flag says', () => {
    const merged = mergePipelineBuildDraft({ name: '', description: '', version_details: {} }, draft, {
      ...ALL_APPLIED,
      name: false,
      pipeline_yaml: false,
    });

    expect(merged.name).toBe('AI name');
    expect(merged.pipeline_yaml).toBe('nodes: ai');
  });
});

describe('computePipelineBuildSteps', () => {
  const keys = steps => steps.map(({ key }) => key);

  it('skips Tools & Skills when nothing is suggested', () => {
    expect(keys(computePipelineBuildSteps({ suggested_toolkits: [], suggested_skills: [] }))).toEqual([
      'general',
      'yaml-flow',
      'user-interaction',
      'summary',
    ]);
  });

  it('adds Tools & Skills when something is suggested', () => {
    expect(keys(computePipelineBuildSteps({ suggested_skills: [{ id: 1 }] }))).toContain('tools-skills');
  });
});
