import { describe, expect, it, vi } from 'vitest';

import {
  buildPipelineRunSettingsRows,
  buildRunSettingsRows,
  enrichPublicSkill,
  extractPipelineCompareData,
  extractSkillCompareData,
  getChangedRowKeys,
  loadAttachedSkills,
  loadSkillsOrUnknown,
  matchDependencies,
  pairNestedSkillsByOrigin,
  pairSkillsByOrigin,
  readSkillSource,
  toPublicCompareSkill,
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
    expect(skill.contentUnknown).toBe(true);
    expect(skill.instructions).toBe('');
  });

  it('keeps a skill whose files cannot be read, with no files, and marks its content unknown', async () => {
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
    expect(skill.contentUnknown).toBe(true);
  });
});

describe('run settings with defaults', () => {
  const fulfilled = value => ({ unwrap: () => Promise.resolve(value) });
  const withDefaults = runSettings => ({ ...runSettings, seeded: true });

  it('gives an attached skill the run settings it is shown with', async () => {
    const api = {
      fetchSkills: () => fulfilled({ skills: [{ skill_id: 1, version_id: 10, name: 'Writer' }] }),
      fetchSkillDetails: () => fulfilled({ version_details: { instructions: 'x', run_settings: null } }),
      fetchSkillFiles: () => fulfilled([]),
    };
    const [skill] = await loadAttachedSkills({
      api,
      projectId: 7,
      appVersionId: 3,
      withRunSettingsDefaults: withDefaults,
    });
    expect(skill.run_settings).toEqual({ seeded: true });
  });

  it('keeps the stored run settings when no defaults are given', async () => {
    const api = {
      fetchSkills: () => fulfilled({ skills: [{ skill_id: 1, version_id: 10, name: 'Writer' }] }),
      fetchSkillDetails: () => fulfilled({ version_details: { instructions: 'x', run_settings: null } }),
      fetchSkillFiles: () => fulfilled([]),
    };
    const [skill] = await loadAttachedSkills({ api, projectId: 7, appVersionId: 3 });
    expect(skill.run_settings).toBeNull();
  });

  it('gives a public skill the run settings it is shown with', () => {
    const enriched = enrichPublicSkill(
      { skill_id: 1, name: 'Writer' },
      { version_details: { run_settings: null } },
      [],
      withDefaults,
    );
    expect(enriched.run_settings).toEqual({ seeded: true });
  });
});

describe('public skill content that cannot be read', () => {
  const publicSkill = { skill_id: 9, skill_version_id: 90, name: 'Writer', version_name: 'v1' };

  it('keeps a failed details read unknown through enrichPublicSkill and toPublicCompareSkill', () => {
    const enriched = enrichPublicSkill(publicSkill, null, []);
    expect(toPublicCompareSkill(enriched).contentUnknown).toBe(true);
  });

  it('keeps a failed files read unknown through enrichPublicSkill and toPublicCompareSkill', () => {
    const enriched = enrichPublicSkill(publicSkill, { version_details: { run_settings: null } }, null);
    expect(toPublicCompareSkill(enriched).contentUnknown).toBe(true);
  });

  it('is not unknown when both reads succeed', () => {
    const details = { version_details: { run_settings: { ignore_project_context: false } } };
    const enriched = enrichPublicSkill(publicSkill, details, []);
    expect(toPublicCompareSkill(enriched).contentUnknown).toBe(false);
  });
});

describe('loadAttachedSkills when the skill list cannot be read', () => {
  it('rejects, so the caller can keep the sub-agent as unavailable', async () => {
    const api = {
      fetchSkills: () => ({ unwrap: () => Promise.reject(new Error('500')) }),
      fetchSkillDetails: vi.fn(),
      fetchSkillFiles: vi.fn(),
    };
    await expect(loadAttachedSkills({ api, projectId: 7, appVersionId: 3 })).rejects.toThrow('500');
  });
});

describe('loadSkillsOrUnknown', () => {
  it('stands one unknown skill in for a skill list that cannot be read', async () => {
    const api = {
      fetchSkills: () => ({ unwrap: () => Promise.reject(new Error('500')) }),
      fetchSkillDetails: vi.fn(),
      fetchSkillFiles: vi.fn(),
    };
    const skills = await loadSkillsOrUnknown({ api, projectId: 7, appVersionId: 3 });
    expect(skills).toHaveLength(1);
    expect(skills[0]).toMatchObject({ entityType: 'skill', matchKey: 'skill:?', contentUnknown: true });
  });

  it('gives the skills of a readable list as they are', async () => {
    const api = {
      fetchSkills: () => ({
        unwrap: () => Promise.resolve({ skills: [{ skill_id: 1, version_id: 10, name: 'W' }] }),
      }),
      fetchSkillDetails: () => ({
        unwrap: () => Promise.resolve({ version_details: { instructions: 'x' } }),
      }),
      fetchSkillFiles: () => ({ unwrap: () => Promise.resolve([]) }),
    };
    const skills = await loadSkillsOrUnknown({ api, projectId: 7, appVersionId: 3 });
    expect(skills).toHaveLength(1);
    expect(skills[0]).toMatchObject({ name: 'W', matchKey: 'skill:W', contentUnknown: false });
  });
});

describe('pairSkillsByOrigin', () => {
  const local = (name, origin) => ({ name, matchKey: `skill:${name}`, origin });
  // As read from the public project: it has no `matchKey` yet
  const publicSkill = { skill_id: 211, skill_project_id: 1, name: 'skill-a' };

  it('pairs a renamed fork with the public skill it came from', () => {
    const [skill] = pairSkillsByOrigin(
      [local('skill-a-edited', { projectId: 1, skillId: 211 })],
      [publicSkill],
    );
    expect(skill.matchKey).toBe('skill:skill-a');
  });

  it('keeps pairing by name for a skill that is not a fork', () => {
    const [skill] = pairSkillsByOrigin([local('skill-a-edited', null)], [publicSkill]);
    expect(skill.matchKey).toBe('skill:skill-a-edited');
  });

  it('does not pair a fork with an original of another project', () => {
    const [skill] = pairSkillsByOrigin(
      [local('skill-a-edited', { projectId: 2, skillId: 211 })],
      [publicSkill],
    );
    expect(skill.matchKey).toBe('skill:skill-a-edited');
  });

  it('pairs a renamed fork with the twin of the same source when the author published the skill again', () => {
    const source = { projectId: 406, skillId: 229 };
    const republished = { ...publicSkill, skill_id: 300, source };
    const [skill] = pairSkillsByOrigin(
      [{ ...local('skill-a-edited', { projectId: 1, skillId: 211 }), source }],
      [republished],
    );
    expect(skill.matchKey).toBe('skill:skill-a');
  });

  it('does not pair skills of different sources', () => {
    const [skill] = pairSkillsByOrigin(
      [
        {
          ...local('skill-a-edited', { projectId: 1, skillId: 211 }),
          source: { projectId: 406, skillId: 1 },
        },
      ],
      [{ ...publicSkill, skill_id: 300, source: { projectId: 406, skillId: 2 } }],
    );
    expect(skill.matchKey).toBe('skill:skill-a-edited');
  });

  it('never gives two skills the same key', () => {
    const skills = pairSkillsByOrigin(
      [local('skill-a', null), local('skill-a-edited', { projectId: 1, skillId: 211 })],
      [publicSkill],
    );
    expect(skills.map(skill => skill.matchKey)).toEqual(['skill:skill-a', 'skill:skill-a-edited']);
  });
});

describe('pairNestedSkillsByOrigin', () => {
  const entry = (key, skills, children = []) => ({ key, data: { tools: skills }, children });
  const fork = {
    name: 'skill-a-edited',
    entityType: 'skill',
    matchKey: 'skill:skill-a-edited',
    origin: { projectId: 1, skillId: 211 },
  };
  const original = {
    name: 'skill-a',
    entityType: 'skill',
    skill_id: 211,
    skill_project_id: 1,
    matchKey: 'skill:skill-a',
  };

  it('pairs the skills of a sub-agent and of the sub-agents below it, and keeps the other tools in place', () => {
    const toolkit = { name: 'jira', entityType: 'toolkit', matchKey: 'toolkit:jira' };
    const left = [entry('agent:Sub', [toolkit, fork], [entry('agent:Deep', [fork])])];
    const right = [entry('agent:Sub', [original], [entry('agent:Deep', [original])])];
    const [paired] = pairNestedSkillsByOrigin(left, right);
    expect(paired.data.tools.map(tool => tool.matchKey)).toEqual(['toolkit:jira', 'skill:skill-a']);
    expect(paired.children[0].data.tools[0].matchKey).toBe('skill:skill-a');
  });

  it('leaves a sub-agent that only the left side has as it is', () => {
    const left = [entry('agent:Sub', [fork])];
    expect(pairNestedSkillsByOrigin(left, [])).toEqual(left);
  });

  it('leaves a sub-agent that could not be read as it is', () => {
    const left = [{ key: 'agent:Sub', data: null, unavailable: true, children: [] }];
    const right = [entry('agent:Sub', [original])];
    expect(pairNestedSkillsByOrigin(left, right)).toEqual(left);
  });
});

describe('readSkillSource', () => {
  it('reads the source skill a twin was made from, and nothing for a skill that is not a twin', () => {
    expect(
      readSkillSource({ agent_publish_parent_entity_id: 229, agent_publish_parent_project_id: 406 }),
    ).toEqual({
      projectId: 406,
      skillId: 229,
    });
    expect(readSkillSource({ parent_entity_id: 211, parent_project_id: 1 })).toBeNull();
    expect(readSkillSource(undefined)).toBeNull();
  });
});
