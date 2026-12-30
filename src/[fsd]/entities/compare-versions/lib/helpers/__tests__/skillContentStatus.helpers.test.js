import { describe, expect, it } from 'vitest';

import {
  SKILL_STATUS,
  buildSkillModelSettingsRows,
  getSkillStatus,
  isSkillContentChanged,
  sameSkillLists,
} from '../compareSkills.helpers';

const LABELS = { reasoning: 'Reasoning effort', maxTokens: 'Max Tokens', temperature: 'Temperature' };

const skill = (overrides = {}) => ({
  matchKey: 'skill:Writer',
  version_id: 1,
  instructions: 'Write well',
  run_settings: { ignore_project_context: false, llm_settings: { reasoning_effort: 'low', max_tokens: 500 } },
  files: [{ path: 'a.md', sha256: 'h1' }],
  ...overrides,
});

describe('isSkillContentChanged', () => {
  it('is not a change for identical content', () => {
    expect(isSkillContentChanged(skill(), skill())).toBe(false);
  });

  it('is not a change when the instructions differ only by whitespace at the end', () => {
    expect(isSkillContentChanged(skill(), skill({ instructions: 'Write well\n' }))).toBe(false);
  });

  it('is not a change when max tokens is unset on one side and -1 (Default) on the other', () => {
    const withMaxTokens = maxTokens => ({
      run_settings: {
        ignore_project_context: false,
        llm_settings: { model_name: 'luna', reasoning_effort: 'low', max_tokens: maxTokens },
      },
    });
    expect(isSkillContentChanged(skill(withMaxTokens(undefined)), skill(withMaxTokens(-1)))).toBe(false);
    expect(isSkillContentChanged(skill(withMaxTokens(null)), skill(withMaxTokens(-1)))).toBe(false);
    expect(isSkillContentChanged(skill(withMaxTokens(500)), skill(withMaxTokens(-1)))).toBe(true);
  });

  it('is a change when the instructions differ', () => {
    expect(isSkillContentChanged(skill(), skill({ instructions: 'Write badly' }))).toBe(true);
  });

  it('is a change when "Include project context" differs', () => {
    const other = skill({
      run_settings: {
        ignore_project_context: true,
        llm_settings: { reasoning_effort: 'low', max_tokens: 500 },
      },
    });
    expect(isSkillContentChanged(skill(), other)).toBe(true);
  });

  it('is a change when a model setting differs, such as the reasoning effort or the max tokens', () => {
    const effort = skill({
      run_settings: {
        ignore_project_context: false,
        llm_settings: { reasoning_effort: 'high', max_tokens: 500 },
      },
    });
    const tokens = skill({
      run_settings: {
        ignore_project_context: false,
        llm_settings: { reasoning_effort: 'low', max_tokens: 900 },
      },
    });
    expect(isSkillContentChanged(skill(), effort)).toBe(true);
    expect(isSkillContentChanged(skill(), tokens)).toBe(true);
  });

  it('ignores the order of the settings and the settings that are not set', () => {
    const left = skill({
      run_settings: {
        ignore_project_context: false,
        llm_settings: { max_tokens: 500, reasoning_effort: null },
      },
    });
    const right = skill({
      run_settings: {
        ignore_project_context: false,
        llm_settings: { reasoning_effort: undefined, max_tokens: 500 },
      },
    });
    expect(isSkillContentChanged(left, right)).toBe(false);
  });

  it('ignores the model and the project id, which differ between a fork and its public twin', () => {
    const left = skill({
      run_settings: {
        ignore_project_context: false,
        llm_settings: { reasoning_effort: 'low', model_name: 'gpt-a', model_project_id: 1 },
      },
    });
    const right = skill({
      run_settings: {
        ignore_project_context: false,
        llm_settings: { reasoning_effort: 'low', model_name: 'gpt-b', model_project_id: 2 },
      },
    });
    expect(isSkillContentChanged(left, right)).toBe(false);
  });

  it('is a change when a file differs in content, or is on one side only', () => {
    expect(isSkillContentChanged(skill(), skill({ files: [{ path: 'a.md', sha256: 'h2' }] }))).toBe(true);
    expect(isSkillContentChanged(skill(), skill({ files: [] }))).toBe(true);
  });

  it('is not a change when the files are the same, whatever their order', () => {
    const left = skill({
      files: [
        { path: 'a.md', sha256: '1' },
        { path: 'b.md', sha256: '2' },
      ],
    });
    const right = skill({
      files: [
        { path: 'b.md', sha256: '2' },
        { path: 'a.md', sha256: '1' },
      ],
    });
    expect(isSkillContentChanged(left, right)).toBe(false);
  });

  it('treats the version as a change only in the same-agent comparison', () => {
    const other = skill({ version_id: 2 });
    expect(isSkillContentChanged(skill(), other)).toBe(false);
    expect(isSkillContentChanged(skill(), other, { comparePinnedVersion: true })).toBe(true);
  });

  it('is a change when the files of one side could not be read, even with equal content and no files', () => {
    const unreadable = skill({ files: [], contentUnknown: true });
    expect(isSkillContentChanged(skill({ files: [] }), unreadable)).toBe(true);
    expect(isSkillContentChanged(unreadable, skill({ files: [] }))).toBe(true);
  });

  it('never shows a skill as equal while its project context is unknown', () => {
    const unknown = skill({ contentUnknown: true });
    expect(isSkillContentChanged(skill(), unknown)).toBe(true);
    expect(isSkillContentChanged(unknown, skill())).toBe(true);
  });
});

describe('getSkillStatus', () => {
  it('is only-left or only-right for a skill on one side', () => {
    expect(getSkillStatus(skill(), null)).toBe(SKILL_STATUS.onlyLeft);
    expect(getSkillStatus(null, skill())).toBe(SKILL_STATUS.onlyRight);
  });

  it('is same or changed for a skill on both sides', () => {
    expect(getSkillStatus(skill(), skill())).toBe(SKILL_STATUS.same);
    expect(getSkillStatus(skill(), skill({ instructions: 'x' }))).toBe(SKILL_STATUS.changed);
  });
});

describe('sameSkillLists', () => {
  it('is true for the same skills with the same content, in any order', () => {
    const a = skill({ matchKey: 'skill:A' });
    const b = skill({ matchKey: 'skill:B' });
    expect(sameSkillLists([a, b], [b, a])).toBe(true);
  });

  it('is false when a skill is missing on one side, or its content differs', () => {
    const a = skill({ matchKey: 'skill:A' });
    const b = skill({ matchKey: 'skill:B' });
    expect(sameSkillLists([a, b], [a])).toBe(false);
    expect(sameSkillLists([a], [skill({ matchKey: 'skill:A', instructions: 'other' })])).toBe(false);
  });

  it('is true for two empty lists', () => {
    expect(sameSkillLists([], [])).toBe(true);
  });
});

describe('buildSkillModelSettingsRows', () => {
  it('shows the stored reasoning effort, max tokens and temperature as they are saved', () => {
    const rows = buildSkillModelSettingsRows(
      { llm_settings: { reasoning_effort: 'medium', max_tokens: 800, temperature: 0.8 } },
      LABELS,
      'Default',
    );
    expect(rows.map(row => [row.key, row.label, row.value])).toEqual([
      ['reasoning_effort', 'Reasoning effort', 'Medium'],
      ['max_tokens', 'Max Tokens', '800'],
      ['temperature', 'Temperature', '0.8'],
    ]);
  });

  it('shows every reasoning effort value by the name the app gives it and leaves the unset label as it is', () => {
    const effortOf = effort =>
      buildSkillModelSettingsRows({ llm_settings: { reasoning_effort: effort } }, LABELS, 'Default')[0].value;
    expect(['low', 'medium', 'high'].map(effortOf)).toEqual(['Low', 'Medium', 'High']);
    expect(['none', 'xhigh'].map(effortOf)).toEqual(['Off', 'Extra high']);
    expect(effortOf('custom-level')).toBe('custom-level');
    expect(effortOf(undefined)).toBe('Default');
  });

  it('shows the max tokens of -1 as Default, the Default option of the model settings', () => {
    const rows = buildSkillModelSettingsRows({ llm_settings: { max_tokens: -1 } }, LABELS, 'Default');
    expect(rows.find(row => row.key === 'max_tokens').value).toBe('Default');
  });

  it('shows the unset label only for a value that is not saved', () => {
    const rows = buildSkillModelSettingsRows({ llm_settings: {} }, LABELS, 'Default');
    expect(rows.map(row => row.value)).toEqual(['Default', 'Default', 'Default']);
  });

  it('never shows the model or the other settings, only the named values', () => {
    const rows = buildSkillModelSettingsRows(
      { llm_settings: { model_name: 'gpt', api_key: 'secret', reasoning_effort: 'low' } },
      LABELS,
      'Default',
    );
    expect(JSON.stringify(rows)).not.toMatch(/gpt|secret/);
  });
});
