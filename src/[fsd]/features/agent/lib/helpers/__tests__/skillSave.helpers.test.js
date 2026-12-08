// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/[fsd]/features/skill', () => ({ toRunSettingsPayload: runSettings => runSettings }));
vi.mock('@/common/utils', async importOriginal => ({
  ...(await importOriginal()),
  buildErrorMessage: error => error?.message ?? 'error',
}));

const { applySkillChanges } = await import('../skillSave.helpers');

const ok = value => ({ unwrap: () => Promise.resolve(value) });
const fail = message => ({ unwrap: () => Promise.reject(new Error(message)) });

const skill = (id, versionId) => ({
  skill_id: id,
  id,
  name: `Skill ${id}`,
  version_id: versionId,
  version_name: `v${versionId}`,
  entityType: 'skill',
});

const buildApi = (overrides = {}) => ({
  updateSkillRelation: vi.fn(() => ok({})),
  fetchSkillDetails: vi.fn(() => ok({ version_details: { run_settings: { a: 1 } } })),
  updateSkillVersion: vi.fn(() => ok({})),
  fetchApplicationSkills: vi.fn(() => ok({ skills: [] })),
  ...overrides,
});

const run = (api, edits, data = { tools: [] }, extra = {}) =>
  applySkillChanges({ api, projectId: 7, versionId: 70, data, edits, ...extra });

describe('applySkillChanges', () => {
  it('detaches before it attaches, and moves a skill to another version with both', async () => {
    const api = buildApi();
    await run(api, { skills: { items: [skill(1, 11)] } }, { tools: [skill(1, 10)] });
    expect(api.updateSkillRelation.mock.calls.map(([args]) => args.has_relation)).toEqual([false, true]);
    expect(api.updateSkillRelation.mock.calls[1][0]).toMatchObject({ skillId: 1, skill_version_id: 11 });
  });

  it('does not attach again a skill that could not be detached', async () => {
    const api = buildApi({
      updateSkillRelation: vi.fn(args => (args.has_relation ? ok({}) : fail('locked'))),
    });
    const { failures } = await run(api, { skills: { items: [skill(1, 11)] } }, { tools: [skill(1, 10)] });
    expect(api.updateSkillRelation).toHaveBeenCalledTimes(1);
    expect(failures).toEqual(['Skill 1: locked']);
  });

  it('stores the content of a skill version and reports which edit was saved', async () => {
    const api = buildApi();
    const edit = {
      skillId: 1,
      skillVersionId: 10,
      name: 'Skill 1',
      instructions: 'new',
      ignoreProjectContext: true,
      saved: { instructions: 'old', ignoreProjectContext: false },
    };
    const { savedContentKeys, failures } = await run(api, { 'skill-content:1': edit });
    expect(api.updateSkillVersion).toHaveBeenCalledWith(
      expect.objectContaining({
        skillId: 1,
        versionId: 10,
        instructions: 'new',
        run_settings: { a: 1, ignore_project_context: true },
      }),
    );
    expect(savedContentKeys).toEqual(['skill-content:1']);
    expect(failures).toEqual([]);
  });

  it('keeps going after a failed content save and reports it', async () => {
    const api = buildApi({ updateSkillVersion: vi.fn(() => fail('too long')) });
    const edit = {
      skillId: 1,
      skillVersionId: 10,
      name: 'Skill 1',
      instructions: 'x',
      saved: { instructions: '' },
    };
    const { savedContentKeys, failures } = await run(api, { 'skill-content:1': edit });
    expect(savedContentKeys).toEqual([]);
    expect(failures).toEqual(['Skill 1: too long']);
    expect(api.fetchApplicationSkills).toHaveBeenCalled();
  });

  it('returns what the server has attached, paired by name when asked', async () => {
    const api = buildApi({
      fetchApplicationSkills: vi.fn(() =>
        ok({ skills: [{ skill_id: 1, skill_version_id: 10, name: 'Writer', version_name: 'v10' }] }),
      ),
    });
    const { storedSkills } = await run(api, {}, { tools: [] }, { matchSkillsByName: true });
    expect(storedSkills).toHaveLength(1);
    expect(storedSkills[0]).toMatchObject({ skill_id: 1, matchKey: 'skill:Writer' });
  });

  it('still reports what was stored when the skills cannot be read back', async () => {
    const api = buildApi({ fetchApplicationSkills: vi.fn(() => fail('offline')) });
    const wanted = [skill(1, 11)];
    const result = await run(api, { skills: { items: wanted } }, { tools: [skill(1, 10)] });
    expect(api.updateSkillRelation).toHaveBeenCalledTimes(2);
    expect(result.storedSkills).toEqual(wanted);
    expect(result.failures).toEqual(['The saved skills could not be read again: offline']);
  });
});
