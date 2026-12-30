// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, renderHook } from '@testing-library/react';

const { mocks } = vi.hoisted(() => ({
  mocks: {
    fetchVersion: vi.fn(),
    updateVersion: vi.fn(),
    createVersion: vi.fn(),
    fetchSkills: vi.fn(),
    updateRelation: vi.fn(),
    fetchSkillDetails: vi.fn(),
    fetchSkillFiles: vi.fn(),
    updateSkill: vi.fn(),
    dispatch: vi.fn(),
    updateQueryData: vi.fn((endpoint, args, recipe) => ({ type: 'patch', endpoint, args, recipe })),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    rebuild: vi.fn(() => ({ nodes: [{ id: 'rebuilt' }], edges: [] })),
  },
}));

vi.mock('react-redux', () => ({ useDispatch: () => mocks.dispatch }));
vi.mock('@/api/applications', () => ({
  useLazyGetApplicationVersionDetailQuery: () => [mocks.fetchVersion],
  useUpdateApplicationVersionMutation: () => [mocks.updateVersion],
  useSaveApplicationNewVersionMutation: () => [mocks.createVersion],
}));
vi.mock('@/[fsd]/features/skill', () => ({
  useLazyGetApplicationSkillsQuery: () => [mocks.fetchSkills],
  useUpdateSkillRelationMutation: () => [mocks.updateRelation],
  useLazySkillDetailsQuery: () => [mocks.fetchSkillDetails],
  useLazySkillVersionFilesQuery: () => [mocks.fetchSkillFiles],
  useSkillUpdateMutation: () => [mocks.updateSkill],
  useResolveDefaultSkillModel: () => async () => null,
  withDefaultSkillModelForCompare: runSettings => runSettings,
  toRunSettingsPayload: runSettings => runSettings,
}));
vi.mock('@/common/utils', () => ({ buildErrorMessage: error => error?.message ?? 'error' }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useToast: () => ({ toastSuccess: mocks.toastSuccess, toastError: mocks.toastError }),
}));
vi.mock('@/api/eliteaApi', () => ({ eliteaApi: { util: { updateQueryData: mocks.updateQueryData } } }));
vi.mock('@/[fsd]/features/pipelines/lib/helpers/pipelineCanvasSync.helpers', () => ({
  rebuildPipelineSettingsFromYaml: mocks.rebuild,
}));
vi.mock('@/[fsd]/entities/compare-versions', async () => {
  const constants = await import('@/[fsd]/entities/compare-versions/lib/constants/compareVersions.constants');
  const helpers = await import('@/[fsd]/entities/compare-versions/lib/helpers/compareVersions.helpers');
  const unsavedEdits = await import('@/[fsd]/entities/compare-versions/lib/helpers/unsavedEdits.helpers');
  const skills = await import('@/[fsd]/entities/compare-versions/lib/helpers/compareSkills.helpers');
  const editKinds = await import('@/[fsd]/entities/compare-versions/lib/helpers/editKinds.helpers');
  return {
    SKILLS_EDIT_KEY: skills.SKILLS_EDIT_KEY,
    buildPublicCompareKey: helpers.buildPublicCompareKey,
    diffSkillSelection: skills.diffSkillSelection,
    getSavedSkillItems: skills.getSavedSkillItems,
    isSkillContentEdit: skills.isSkillContentEdit,
    isSkillSelectionEdit: skills.isSkillSelectionEdit,
    splitSkillEdits: editKinds.splitSkillEdits,
    toCompareSkill: helpers.toCompareSkill,
    COMPARE_ENTITY_TYPES: constants.COMPARE_ENTITY_TYPES,
    COMPARE_MESSAGES: constants.COMPARE_MESSAGES,
    extractAgentCompareData: helpers.extractAgentCompareData,
    extractAgentCompareDataForPublic: helpers.extractAgentCompareDataForPublic,
    buildLocalNestedFetcher: helpers.buildLocalNestedFetcher,
    loadNestedAgents: helpers.loadNestedAgents,
    matchNestedAgents: helpers.matchNestedAgents,
    extractPipelineCompareData: helpers.extractPipelineCompareData,
    isEditUnsaved: unsavedEdits.isEditUnsaved,
  };
});
vi.mock('@/[fsd]/entities/version', () => ({ buildVersionOption: vi.fn(), formatVersionMeta: vi.fn() }));

const { useCompareAgentVersions } = await import('../useCompareAgentVersions.hooks');

const unwrapping = value => ({
  unwrap: () => (value instanceof Error ? Promise.reject(value) : Promise.resolve(value)),
});

const LEFT = {
  id: 1,
  name: 'base',
  instructions: 'nodes:\n  - id: a\n',
  welcome_message: 'Hi',
  conversation_starters: ['Go'],
  meta: { step_limit: 30 },
  pipeline_settings: { nodes: [{ id: 'a', position: { x: 1, y: 2 } }], edges: [] },
  tools: [{ type: 'github', id: 9 }],
};
const RIGHT = { ...LEFT, id: 2, name: 'v2', instructions: 'nodes:\n  - id: b\n' };

const renderPipelineHook = () =>
  renderHook(() => useCompareAgentVersions({ projectId: 3, applicationId: 4, entityType: 'pipeline' }));

const saveArgs = (result, overrides) => ({
  versionId: 1,
  versionName: 'base',
  data: result.leftData,
  edits: {},
  setEdits: vi.fn(),
  setData: vi.fn(),
  ...overrides,
});

describe('useCompareAgentVersions for pipelines', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchVersion.mockImplementation(({ versionId }) => unwrapping(versionId === 1 ? LEFT : RIGHT));
    mocks.updateVersion.mockImplementation(() => unwrapping({}));
  });
  afterEach(() => cleanup());

  it('loads pipeline data without asking for skills', async () => {
    const { result } = renderPipelineHook();
    let loaded;
    await act(async () => {
      loaded = await result.current.loadVersions(1, 2);
    });
    expect(mocks.fetchSkills).not.toHaveBeenCalled();
    expect(loaded.leftData.instructions).toBe(LEFT.instructions);
    expect(loaded.leftData.run_settings.step_limit).toBe(30);
  });

  it('creates a pipeline version from the left source and edited YAML, with a rebuilt canvas', async () => {
    mocks.createVersion.mockImplementation(() => unwrapping({ id: 8 }));
    mocks.fetchVersion.mockImplementation(({ versionId }) =>
      unwrapping({ ...(versionId === 1 ? LEFT : RIGHT), tools: [{ id: 9, settings: {} }] }),
    );
    const { result } = renderPipelineHook();
    let loaded;
    await act(async () => {
      loaded = await result.current.loadVersions(1, 2);
      await result.current.onSaveAsVersion({
        name: 'copy',
        versionId: 1,
        data: loaded.leftData,
        edits: { instructions: 'nodes: []\n', welcome_message: 'New welcome' },
      });
    });
    expect(mocks.createVersion).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'copy',
        copy_skills_from_version_id: 1,
        instructions: 'nodes: []\n',
        welcome_message: 'New welcome',
        pipeline_settings: { nodes: [{ id: 'rebuilt' }], edges: [], trigger: { type: 'chat_message' } },
      }),
    );
    expect(mocks.updateVersion).not.toHaveBeenCalled();
  });

  it('rebuilds the canvas from YAML saved earlier and resets the source trigger', async () => {
    const source = {
      ...LEFT,
      tools: [],
      pipeline_settings: { ...LEFT.pipeline_settings, trigger: { type: 'webhook', webhook_id: 7 } },
    };
    mocks.fetchVersion.mockImplementation(({ versionId }) => unwrapping(versionId === 1 ? source : RIGHT));
    mocks.createVersion.mockImplementation(() => unwrapping({ id: 8 }));
    const { result } = renderPipelineHook();
    let loaded;
    await act(async () => {
      loaded = await result.current.loadVersions(1, 2);
      await result.current.onSaveLeft(saveArgs(loaded, { fieldPayload: { instructions: 'nodes: []\n' } }));
      await result.current.onSaveAsVersion({ name: 'copy', versionId: 1, data: loaded.leftData, edits: {} });
    });
    expect(mocks.rebuild).toHaveBeenCalledWith('nodes: []\n', source.pipeline_settings);
    expect(mocks.createVersion).toHaveBeenCalledWith(
      expect.objectContaining({
        instructions: 'nodes: []\n',
        pipeline_settings: { nodes: [{ id: 'rebuilt' }], edges: [], trigger: { type: 'chat_message' } },
      }),
    );
    expect(source.pipeline_settings.trigger).toEqual({ type: 'webhook', webhook_id: 7 });
  });

  it('does not create a pipeline version when its stored YAML cannot be parsed', async () => {
    mocks.rebuild.mockReturnValueOnce(null);
    const { result } = renderPipelineHook();
    await act(async () => {
      await result.current.loadVersions(1, 2);
      expect(await result.current.onSaveAsVersion({ name: 'copy', versionId: 1, data: {}, edits: {} })).toBe(
        false,
      );
    });
    expect(mocks.createVersion).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith(
      'Failed to create version: The Pipeline YAML could not be parsed.',
    );
  });

  it('reports a creation error without updating the source version', async () => {
    mocks.createVersion.mockImplementation(() => unwrapping(new Error('refused')));
    mocks.fetchVersion.mockImplementation(({ versionId }) =>
      unwrapping({ ...(versionId === 1 ? LEFT : RIGHT), tools: [] }),
    );
    const { result } = renderPipelineHook();
    await act(async () => {
      await result.current.loadVersions(1, 2);
      expect(await result.current.onSaveAsVersion({ name: 'copy', versionId: 1, data: {}, edits: {} })).toBe(
        false,
      );
    });
    expect(mocks.toastError).toHaveBeenCalledWith('Failed to create version: refused');
    expect(mocks.updateVersion).not.toHaveBeenCalled();
  });

  it('saves only the YAML and sends every other field as stored', async () => {
    const { result } = renderPipelineHook();
    let loaded;
    await act(async () => {
      loaded = await result.current.loadVersions(1, 2);
    });
    await act(async () => {
      await result.current.onSaveLeft(
        saveArgs(loaded, {
          fieldPayload: { instructions: 'nodes: []\n' },
          // An unsaved welcome edit in another step must not ride along
          edits: { instructions: 'nodes: []\n', welcome_message: 'unsaved' },
        }),
      );
    });
    const body = mocks.updateVersion.mock.calls[0][0];
    expect(body).toMatchObject({
      instructions: 'nodes: []\n',
      welcome_message: 'Hi',
      conversation_starters: ['Go'],
      meta: LEFT.meta,
      pipeline_settings: LEFT.pipeline_settings,
      tools: LEFT.tools,
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Version "base" has been updated.');
  });

  it('keeps a field typed into while its save ran, and clears the fields saved as they are', async () => {
    const { result } = renderPipelineHook();
    let loaded;
    await act(async () => {
      loaded = await result.current.loadVersions(1, 2);
    });
    const args = saveArgs(loaded, {
      fieldPayload: { welcome_message: 'Hello', conversation_starters: ['Go'] },
    });
    await act(async () => {
      await result.current.onSaveLeft(args);
    });
    const applyEdits = args.setEdits.mock.calls[0][0];
    expect(applyEdits({ welcome_message: 'Hello there', conversation_starters: ['Go', ''] })).toEqual({
      welcome_message: 'Hello there',
    });
  });

  it('keeps a first save when the same version is saved again', async () => {
    const { result } = renderPipelineHook();
    let loaded;
    await act(async () => {
      loaded = await result.current.loadVersions(1, 2);
    });
    await act(async () => {
      await result.current.onSaveLeft(saveArgs(loaded, { fieldPayload: { instructions: 'nodes: []\n' } }));
    });
    await act(async () => {
      await result.current.onSaveLeft(
        saveArgs(loaded, {
          data: { ...loaded.leftData, instructions: 'nodes: []\n' },
          fieldPayload: { welcome_message: 'Hello' },
        }),
      );
    });
    expect(mocks.updateVersion.mock.calls[1][0]).toMatchObject({
      instructions: 'nodes: []\n',
      welcome_message: 'Hello',
    });
  });

  it('keeps a first save when the same version is saved again before it returns', async () => {
    const { result } = renderPipelineHook();
    let loaded;
    await act(async () => {
      loaded = await result.current.loadVersions(1, 2);
    });
    let finishFirstSave;
    mocks.updateVersion.mockImplementationOnce(() => ({
      unwrap: () =>
        new Promise(resolve => {
          finishFirstSave = resolve;
        }),
    }));
    let saves;
    await act(async () => {
      saves = [
        result.current.onSaveLeft(saveArgs(loaded, { fieldPayload: { welcome_message: 'Hello' } })),
        result.current.onSaveLeft(saveArgs(loaded, { fieldPayload: { conversation_starters: ['New'] } })),
      ];
    });
    expect(mocks.updateVersion).toHaveBeenCalledTimes(1);

    await act(async () => {
      finishFirstSave({});
      await Promise.all(saves);
    });
    expect(mocks.updateVersion).toHaveBeenCalledTimes(2);
    expect(mocks.updateVersion.mock.calls[1][0]).toMatchObject({
      welcome_message: 'Hello',
      conversation_starters: ['New'],
    });
  });

  it('keeps the edits and shows the error toast when the save is refused', async () => {
    mocks.updateVersion.mockImplementation(() => unwrapping(new Error('400')));
    const { result } = renderPipelineHook();
    let loaded;
    await act(async () => {
      loaded = await result.current.loadVersions(1, 2);
    });
    const args = saveArgs(loaded, { fieldPayload: { instructions: 'nodes: []\n' } });
    await act(async () => {
      await result.current.onSaveLeft(args);
    });
    expect(mocks.toastError).toHaveBeenCalledWith('Failed to save. Please try again.');
    expect(args.setEdits).not.toHaveBeenCalled();
    expect(args.setData).not.toHaveBeenCalled();
  });

  it('puts a saved base YAML and its rebuilt canvas into both editor caches', async () => {
    const { result } = renderPipelineHook();
    let loaded;
    await act(async () => {
      loaded = await result.current.loadVersions(1, 2);
    });
    await act(async () => {
      await result.current.onSaveLeft(saveArgs(loaded, { fieldPayload: { instructions: 'nodes: []\n' } }));
    });

    let fields;
    act(() => {
      fields = result.current.flushLeftSaves();
    });
    expect(fields).toEqual({ instructions: 'nodes: []\n' });
    const endpoints = mocks.updateQueryData.mock.calls.map(call => call[0]);
    expect(endpoints).toEqual(['applicationDetails', 'getApplicationVersionDetail']);
    expect(mocks.updateQueryData.mock.calls[1][1]).toEqual({ projectId: 3, applicationId: 4, versionId: 1 });

    // Each recipe writes the YAML and the canvas rebuilt from it
    const detailsDraft = { version_details: { pipeline_settings: LEFT.pipeline_settings } };
    mocks.updateQueryData.mock.calls[0][2](detailsDraft);
    expect(detailsDraft.version_details.instructions).toBe('nodes: []\n');
    expect(detailsDraft.version_details.pipeline_settings).toEqual({ nodes: [{ id: 'rebuilt' }], edges: [] });
    expect(mocks.rebuild).toHaveBeenCalledWith('nodes: []\n', LEFT.pipeline_settings);
  });

  it('touches no cache when nothing was saved to the base version', () => {
    const { result } = renderPipelineHook();
    expect(result.current.flushLeftSaves()).toBeNull();
    expect(mocks.dispatch).not.toHaveBeenCalled();
  });

  it('still patches the editor after the versions are loaded again (Change versions, then Compare)', async () => {
    const { result } = renderPipelineHook();
    let loaded;
    await act(async () => {
      loaded = await result.current.loadVersions(1, 2);
    });
    await act(async () => {
      await result.current.onSaveLeft(saveArgs(loaded, { fieldPayload: { instructions: 'nodes: []\n' } }));
    });

    // The user goes back to the selection and compares again, then closes the dialog
    await act(async () => {
      await result.current.loadVersions(1, 2);
    });
    let fields;
    act(() => {
      fields = result.current.flushLeftSaves();
    });

    expect(fields).toEqual({ instructions: 'nodes: []\n' });
    expect(mocks.updateQueryData.mock.calls.map(call => call[0])).toEqual([
      'applicationDetails',
      'getApplicationVersionDetail',
    ]);
  });
});

describe('useCompareAgentVersions for agents with sub-agents', () => {
  const child = (versionId, instructions) => ({
    id: versionId,
    name: `child-v${versionId}`,
    instructions,
    welcome_message: '',
    conversation_starters: [],
    tools: [],
  });
  const link = versionId => ({
    type: 'application',
    name: 'Helper',
    agent_type: 'classic',
    settings: { application_id: 50, application_version_id: versionId },
  });
  const AGENT_LEFT = { ...LEFT, id: 1, tools: [link(11)] };
  const AGENT_RIGHT = { ...LEFT, id: 2, tools: [link(12)] };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchSkills.mockImplementation(() => unwrapping({ skills: [] }));
    mocks.fetchVersion.mockImplementation(({ applicationId, versionId }) => {
      if (applicationId === 50) return unwrapping(child(versionId, versionId === 11 ? 'old' : 'new'));
      return unwrapping(versionId === 1 ? AGENT_LEFT : AGENT_RIGHT);
    });
  });
  afterEach(() => cleanup());

  it('loads the sub-agent each version links to and pairs them by name', async () => {
    const { result } = renderHook(() => useCompareAgentVersions({ projectId: 3, applicationId: 4 }));
    let loaded;
    await act(async () => {
      loaded = await result.current.loadVersions(1, 2);
    });
    expect(loaded.nestedRows).toHaveLength(1);
    expect(loaded.nestedRows[0].status).toBe('changed');
    expect(loaded.nestedRows[0].left.data.instructions).toBe('old');
    expect(loaded.nestedRows[0].right.data.instructions).toBe('new');
  });

  it('asks for the cached result of a sub-agent, so Compare does not refetch the tree', async () => {
    const { result } = renderHook(() => useCompareAgentVersions({ projectId: 3, applicationId: 4 }));
    await act(async () => {
      await result.current.loadVersions(1, 2);
    });
    const childCalls = mocks.fetchVersion.mock.calls.filter(([args]) => args.applicationId === 50);
    expect(childCalls).toHaveLength(2);
    childCalls.forEach(([, preferCached]) => expect(preferCached).toBe(true));
  });

  it('keeps the comparison when a sub-agent cannot be read', async () => {
    mocks.fetchVersion.mockImplementation(({ applicationId, versionId }) => {
      if (applicationId === 50) return unwrapping(new Error('gone'));
      return unwrapping(versionId === 1 ? AGENT_LEFT : AGENT_RIGHT);
    });
    const { result } = renderHook(() => useCompareAgentVersions({ projectId: 3, applicationId: 4 }));
    let loaded;
    await act(async () => {
      loaded = await result.current.loadVersions(1, 2);
    });
    expect(loaded.nestedRows[0].left.unavailable).toBe(true);
    expect(loaded.nestedRows[0].status).toBe('changed');
  });

  it('does not load sub-agents for a pipeline', async () => {
    const { result } = renderPipelineHook();
    let loaded;
    await act(async () => {
      loaded = await result.current.loadVersions(1, 2);
    });
    expect(loaded.nestedRows).toBeUndefined();
  });
});

describe('useCompareAgentVersions with a version loaded by the public comparison', () => {
  const MINE_OPEN = { ...LEFT, id: 1, name: 'base', instructions: 'open text' };
  const MINE_OTHER = { ...LEFT, id: 3, name: 'v3', instructions: 'other text' };
  const renderAgentHook = () => renderHook(() => useCompareAgentVersions({ projectId: 3, applicationId: 4 }));
  const saveTo = (result, detail, fieldPayload) => {
    act(() => result.current.registerLeftVersionDetail(detail));
    return result.current.onSaveLeft({
      versionId: detail.id,
      versionName: detail.name,
      data: { instructions: detail.instructions },
      edits: {},
      setEdits: vi.fn(),
      setData: vi.fn(),
      fieldPayload,
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateVersion.mockImplementation(() => unwrapping({}));
  });
  afterEach(() => cleanup());

  it('saves into the registered version, as the left side', async () => {
    const { result } = renderAgentHook();
    await act(async () => {
      await saveTo(result, MINE_OPEN, { instructions: 'new text' });
    });
    expect(mocks.updateVersion.mock.calls[0][0]).toMatchObject({
      projectId: 3,
      applicationId: 4,
      versionId: 1,
      instructions: 'new text',
    });
    expect(result.current.flushLeftSaves(1)).toEqual({ instructions: 'new text' });
  });

  it('puts only what was saved to the open version into the editor', async () => {
    const { result } = renderAgentHook();
    await act(async () => {
      await saveTo(result, MINE_OPEN, { instructions: 'for the open one' });
      await saveTo(result, MINE_OTHER, { welcome_message: 'for another one' });
    });
    expect(result.current.flushLeftSaves(1)).toEqual({ instructions: 'for the open one' });
  });

  it('leaves the editor alone when only another version was saved', async () => {
    const { result } = renderAgentHook();
    await act(async () => {
      await saveTo(result, MINE_OTHER, { welcome_message: 'for another one' });
    });
    expect(result.current.flushLeftSaves(1)).toBeNull();
    expect(mocks.dispatch).not.toHaveBeenCalled();
  });
});

describe('useCompareAgentVersions saving skills', () => {
  const skill = (id, versionId) => ({
    skill_id: id,
    id,
    name: `Skill ${id}`,
    version_id: versionId,
    entityType: 'skill',
  });
  const AGENT = { id: 1, name: 'base', instructions: 'x', tools: [] };

  const renderAgentHook = async () => {
    mocks.fetchVersion.mockImplementation(() => unwrapping(AGENT));
    mocks.fetchSkills.mockImplementation(() => unwrapping({ skills: [] }));
    const hook = renderHook(() => useCompareAgentVersions({ projectId: 3, applicationId: 4 }));
    await act(async () => {
      await hook.result.current.loadVersions(1, 2);
    });
    return hook;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateRelation.mockImplementation(() => unwrapping({}));
    mocks.updateVersion.mockImplementation(() => unwrapping({}));
  });
  afterEach(() => cleanup());

  it('detaches a skill before it attaches the new version of it', async () => {
    const { result } = await renderAgentHook();
    mocks.fetchSkills.mockImplementation(() => unwrapping({ skills: [{ skill_id: 1, version_id: 11 }] }));
    await act(async () => {
      await result.current.onSaveLeft({
        fieldPayload: { skills: { items: [skill(1, 11)] } },
        data: { tools: [skill(1, 10)] },
        versionId: 1,
        versionName: 'base',
        setEdits: vi.fn(),
        setData: vi.fn(),
      });
    });
    const calls = mocks.updateRelation.mock.calls.map(([arg]) => [arg.has_relation, arg.skill_version_id]);
    expect(calls).toEqual([
      [false, undefined],
      [true, 11],
    ]);
    expect(mocks.toastSuccess).toHaveBeenCalled();
  });

  it('applies the staged skill selection to the new version, not the source', async () => {
    const { result } = await renderAgentHook();
    mocks.createVersion.mockImplementation(() => unwrapping({ id: 8 }));
    await act(async () => {
      expect(
        await result.current.onSaveAsVersion({
          name: 'copy',
          versionId: 1,
          data: { tools: [skill(1, 10)] },
          edits: { skills: { items: [skill(1, 11)] } },
        }),
      ).toEqual({ created: true, complete: true });
    });
    expect(mocks.createVersion).toHaveBeenCalledWith(
      expect.objectContaining({ copy_skills_from_version_id: 1 }),
    );
    expect(
      mocks.updateRelation.mock.calls.map(([args]) => [args.entity_version_id, args.has_relation]),
    ).toEqual([
      [8, false],
      [8, true],
    ]);
    expect(mocks.updateSkill).not.toHaveBeenCalled();
  });

  it('does not create a version while shared skill content is edited', async () => {
    const { result } = await renderAgentHook();
    await act(async () => {
      expect(
        await result.current.onSaveAsVersion({
          name: 'copy',
          versionId: 1,
          data: { tools: [] },
          edits: { 'skill-content:1': { instructions: 'edited', saved: { instructions: 'old' } } },
        }),
      ).toBe(false);
    });
    expect(mocks.createVersion).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith(
      'Save or discard the shared skill edits before creating a version.',
    );
  });

  it('reports an incomplete creation when the new version skill update fails', async () => {
    const { result } = await renderAgentHook();
    mocks.createVersion.mockImplementation(() => unwrapping({ id: 8 }));
    mocks.updateRelation.mockImplementation(() => unwrapping(new Error('locked')));
    await act(async () => {
      expect(
        await result.current.onSaveAsVersion({
          name: 'copy',
          versionId: 1,
          data: { tools: [] },
          edits: { skills: { items: [skill(1, 10)] } },
        }),
      ).toEqual({ created: true, complete: false });
    });
    expect(mocks.toastError).toHaveBeenCalledWith(
      expect.stringContaining('Version "copy" was created, but some skills were not saved'),
    );
  });

  it('does not attach a skill again when it could not be detached', async () => {
    const { result } = await renderAgentHook();
    mocks.updateRelation.mockImplementation(() => unwrapping(new Error('locked')));
    await act(async () => {
      await result.current.onSaveLeft({
        fieldPayload: { skills: { items: [skill(1, 11)] } },
        data: { tools: [skill(1, 10)] },
        versionId: 1,
        versionName: 'base',
        setEdits: vi.fn(),
        setData: vi.fn(),
      });
    });
    expect(mocks.updateRelation).toHaveBeenCalledTimes(1);
    expect(mocks.toastError).toHaveBeenCalled();
  });

  it('stores the fields of the version and the skills with their own requests', async () => {
    const { result } = await renderAgentHook();
    await act(async () => {
      await result.current.onSaveLeft({
        fieldPayload: { instructions: 'new', skills: { items: [skill(2, 20)] } },
        data: { instructions: 'x', conversation_starters: [], tools: [] },
        versionId: 1,
        versionName: 'base',
        setEdits: vi.fn(),
        setData: vi.fn(),
      });
    });
    expect(mocks.updateRelation).toHaveBeenCalledTimes(1);
    expect(mocks.updateVersion).toHaveBeenCalledTimes(1);
  });

  it('stores the content of an edited skill version', async () => {
    const { result } = await renderAgentHook();
    mocks.fetchSkillDetails.mockImplementation(() =>
      unwrapping({ version_details: { id: 10, run_settings: { ignore_project_context: false } } }),
    );
    mocks.updateSkill.mockImplementation(() => unwrapping({}));
    await act(async () => {
      await result.current.onSaveLeft({
        fieldPayload: {
          'skill-content:1': {
            skillId: 1,
            skillVersionId: 10,
            name: 'Skill 1',
            instructions: 'changed',
            ignoreProjectContext: true,
            saved: { instructions: 'old', ignoreProjectContext: false },
          },
        },
        data: { tools: [skill(1, 10)] },
        versionId: 1,
        versionName: 'base',
        setEdits: vi.fn(),
        setData: vi.fn(),
      });
    });
    const sent = mocks.updateSkill.mock.calls[0][0];
    expect(sent).toMatchObject({ skillId: 1, versionId: 10, instructions: 'changed' });
    expect(sent.run_settings.ignore_project_context).toBe(true);
    expect(mocks.updateRelation).not.toHaveBeenCalled();
  });
});
