import { describe, expect, it } from 'vitest';

import {
  EMPTY_AGENT_VALUES,
  buildDraftDescription,
  computeBuildSteps,
  hasAgentFormInput,
  mergeBuildDraft,
  pickSelectedSuggestions,
} from '../agentBuild.helpers';

const formWith = (overrides = {}, details = {}) => ({
  name: '',
  description: '',
  version_details: { instructions: '', welcome_message: '', conversation_starters: [], ...details },
  ...overrides,
});

describe('hasAgentFormInput', () => {
  it('is false for an untouched or missing form', () => {
    expect(hasAgentFormInput(undefined)).toBe(false);
    expect(hasAgentFormInput(formWith())).toBe(false);
    expect(hasAgentFormInput(EMPTY_AGENT_VALUES)).toBe(false);
  });

  it('ignores whitespace and blank starters', () => {
    expect(hasAgentFormInput(formWith({ name: '   ' }, { conversation_starters: ['', '  '] }))).toBe(false);
  });

  it.each([
    ['name', formWith({ name: 'HR bot' })],
    ['description', formWith({ description: 'x' })],
    ['instructions', formWith({}, { instructions: 'x' })],
    ['welcome message', formWith({}, { welcome_message: 'hi' })],
    ['a starter', formWith({}, { conversation_starters: ['', 'Hello'] })],
  ])('is true for any length of %s', (_label, values) => {
    expect(hasAgentFormInput(values)).toBe(true);
  });
});

describe('buildDraftDescription', () => {
  it('returns the prompt alone when nothing was typed', () => {
    expect(buildDraftDescription('make an agent', formWith())).toBe('make an agent');
  });

  it('adds what the user entered', () => {
    const text = buildDraftDescription(
      'make an agent',
      formWith({ name: 'HR bot' }, { instructions: 'Be kind' }),
    );
    expect(text).toContain('make an agent');
    expect(text).toContain('Name: HR bot');
    expect(text).toContain('Instructions: Be kind');
    expect(text).not.toContain('Description:');
  });
});

describe('computeBuildSteps', () => {
  it('always shows the first three steps and the summary', () => {
    expect(computeBuildSteps({}).map(step => step.key)).toEqual([
      'general',
      'instructions',
      'user-interaction',
      'summary',
    ]);
  });

  it('adds Tools & Skills only when something is suggested', () => {
    const keys = computeBuildSteps({ suggested_skills: [{ id: 1 }] }).map(step => step.key);
    expect(keys).toEqual(['general', 'instructions', 'user-interaction', 'tools-skills', 'summary']);
  });
});

describe('mergeBuildDraft', () => {
  const draft = {
    name: 'AI name',
    description: 'AI description',
    instructions: 'AI instructions',
    welcome_message: 'AI welcome',
    conversation_starters: ['AI starter'],
  };
  const allOn = {
    name: true,
    description: true,
    instructions: true,
    welcome_message: true,
    conversation_starters: true,
  };

  it('takes the AI values when "Use suggested" is on', () => {
    const values = formWith({ name: 'mine' }, { instructions: 'mine' });
    expect(mergeBuildDraft(values, draft, allOn)).toEqual(draft);
  });

  it('keeps what the user filled when "Use suggested" is off', () => {
    const values = formWith({ name: 'mine' }, { conversation_starters: ['my starter'] });
    const merged = mergeBuildDraft(values, draft, { ...allOn, name: false, conversation_starters: false });
    expect(merged.name).toBe('mine');
    expect(merged.conversation_starters).toEqual(['my starter']);
    expect(merged.description).toBe('AI description');
  });

  it('takes the AI value for a field the user left empty even when its flag is off', () => {
    const merged = mergeBuildDraft(formWith(), draft, { ...allOn, name: false, instructions: false });
    expect(merged.name).toBe('AI name');
    expect(merged.instructions).toBe('AI instructions');
  });

  it('defaults missing AI values to empty', () => {
    expect(mergeBuildDraft(formWith(), {}, allOn)).toEqual({
      name: '',
      description: '',
      instructions: '',
      welcome_message: '',
      conversation_starters: [],
    });
  });
});

describe('pickSelectedSuggestions', () => {
  it('returns only the checked suggestions, grouped by how they are created', () => {
    const draft = {
      suggested_toolkits: [{ id: 1 }, { id: 2 }],
      suggested_mcp: [{ id: 3 }],
      suggested_agents: [{ id: 4 }],
      suggested_pipelines: [{ id: 5 }],
      suggested_skills: [{ id: 6 }, { id: 7 }],
    };
    const picked = pickSelectedSuggestions(
      draft,
      new Set(['toolkit:2', 'mcp:3', 'agent:4', 'pipeline:5', 'skill:7']),
    );
    expect(picked.toolkits).toEqual([{ id: 2 }, { id: 3 }]);
    expect(picked.applications).toEqual([{ id: 4 }, { id: 5 }]);
    expect(picked.skills).toEqual([{ id: 7 }]);
  });
});
