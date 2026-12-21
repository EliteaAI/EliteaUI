import { describe, expect, it, vi } from 'vitest';

import {
  buildPipelineRunSettingsRows,
  buildRunSettingsRows,
  extractPipelineCompareData,
  extractSkillCompareData,
  getChangedRowKeys,
  loadAttachedSkills,
  matchDependencies,
} from '@/[fsd]/entities/compare-versions/lib/helpers/compareVersions.helpers';

vi.mock('@/[fsd]/entities/version', () => ({ buildVersionOption: vi.fn(), formatVersionMeta: vi.fn() }));

const valuesOf = rows => Object.fromEntries(rows.map(row => [row.key, row.value]));

describe('extractSkillCompareData', () => {
  it('carries the run settings of the version', () => {
    const runSettings = { ignore_project_context: true };
    expect(
      extractSkillCompareData({ version_details: { instructions: 'x', run_settings: runSettings } }),
    ).toEqual({ instructions: 'x', run_settings: runSettings });
  });
});

describe('buildRunSettingsRows', () => {
  it('describes a version without run settings as including the project context', () => {
    expect(valuesOf(buildRunSettingsRows(null))).toEqual({ project_context: 'Included' });
  });

  it('shows only the project context, not the model settings', () => {
    const rows = buildRunSettingsRows({
      llm_settings: { model_name: 'gpt-4.1', temperature: 0.3, reasoning_effort: 'medium', max_tokens: -1 },
      ignore_project_context: true,
    });
    expect(valuesOf(rows)).toEqual({ project_context: 'Excluded' });
  });
});

describe('extractPipelineCompareData', () => {
  const detail = {
    instructions: 'nodes: []\n',
    welcome_message: 'Hi',
    conversation_starters: ['Go'],
    meta: { step_limit: 40, ignore_project_context: true },
    pipeline_settings: { nodes: [], trigger: { type: 'schedule', cron: '0 9 * * *', timezone: 'UTC' } },
    tools: [
      { type: 'github', id: 11, name: 'GitHub' },
      { type: 'application', agent_type: 'pipeline', id: 5, settings: { application_id: 22 }, name: 'Sub' },
      // A linked agent whose version is gone: the version API sends no agent_type for it
      { type: 'application', id: 7, settings: { application_id: 30 }, name: 'Deleted agent' },
      { type: 'application', id: 6, settings: {}, name: 'Gone agent' },
    ],
  };

  it('takes the YAML, user interaction, run settings and legacy trigger of the version', () => {
    expect(extractPipelineCompareData(detail)).toMatchObject({
      instructions: 'nodes: []\n',
      welcome_message: 'Hi',
      conversation_starters: ['Go'],
      run_settings: { step_limit: 40, ignore_project_context: true },
      legacy_trigger: { cron: '0 9 * * *', timezone: 'UTC' },
    });
  });

  it('matches tools by type and id and marks the ones that are gone', () => {
    const tools = extractPipelineCompareData(detail).tools;
    expect(tools.map(tool => [tool.entityType, tool.id, tool.isAvailable])).toEqual([
      ['toolkit', 11, true],
      ['pipeline', 22, true],
      ['agent', 30, false],
      ['agent', 6, false],
    ]);
    expect(matchDependencies(tools, tools.slice(0, 1)).map(row => Boolean(row.right))).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });

  it('has no legacy trigger without a cron and defaults the run settings', () => {
    expect(
      extractPipelineCompareData({ pipeline_settings: { trigger: { type: 'chat_message' } } }),
    ).toMatchObject({
      instructions: '',
      tools: [],
      run_settings: { step_limit: null, ignore_project_context: false },
      legacy_trigger: null,
    });
  });
});

describe('buildPipelineRunSettingsRows', () => {
  it('shows the step limit and project context, and flags the rows that differ', () => {
    const left = buildPipelineRunSettingsRows({ step_limit: null, ignore_project_context: false });
    const right = buildPipelineRunSettingsRows({ step_limit: 40, ignore_project_context: false });
    expect(valuesOf(left)).toEqual({ step_limit: 'Default' });
    expect(valuesOf(right)).toEqual({ step_limit: '40' });
    expect([...getChangedRowKeys(left, right)]).toEqual(['step_limit']);
  });
});

describe('loadAttachedSkills', () => {
  // A read that fails (the version was removed, a storage error) must not fail the whole load
  const rejected = () => ({ unwrap: () => Promise.reject(new Error('404')) });
  const fulfilled = value => ({ unwrap: () => Promise.resolve(value) });

  it('keeps a skill whose details cannot be read, and marks its project context unknown', async () => {
    const api = {
      fetchSkills: () => fulfilled({ skills: [{ skill_id: 1, version_id: 10, name: 'Writer' }] }),
      fetchSkillDetails: () => rejected(),
      fetchSkillFiles: () => fulfilled([]),
    };
    const [skill] = await loadAttachedSkills({ api, projectId: 7, appVersionId: 3 });
    expect(skill.name).toBe('Writer');
    expect(skill.contextUnknown).toBe(true);
    expect(skill.instructions).toBe('');
  });

  it('keeps a skill whose files cannot be read, with no files, and not marked unknown for the files', async () => {
    const api = {
      fetchSkills: () => fulfilled({ skills: [{ skill_id: 1, version_id: 10, name: 'Writer' }] }),
      fetchSkillDetails: () =>
        fulfilled({
          version_details: { instructions: 'Write well', run_settings: { ignore_project_context: false } },
        }),
      fetchSkillFiles: () => rejected(),
    };
    const [skill] = await loadAttachedSkills({ api, projectId: 7, appVersionId: 3 });
    expect(skill.instructions).toBe('Write well');
    expect(skill.files).toEqual([]);
    expect(skill.contextUnknown).toBe(false);
  });
});
