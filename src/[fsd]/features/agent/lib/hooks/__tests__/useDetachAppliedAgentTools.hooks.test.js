// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook, waitFor } from '@testing-library/react';

import { useDetachAppliedAgentTools } from '../useDetachAppliedAgentTools.hooks';

const mocks = vi.hoisted(() => ({
  entries: [],
  removed: [],
  dispatch: vi.fn(),
  associateToolkit: vi.fn(),
  updateApplicationRelation: vi.fn(),
  detachSkills: vi.fn(),
  reattach: vi.fn(),
  fetchVersion: vi.fn(),
  resetForm: vi.fn(),
  toastWarning: vi.fn(),
  formik: {},
}));

vi.mock('formik', () => ({ useFormikContext: () => mocks.formik }));
vi.mock('react-redux', () => ({
  useDispatch: () => mocks.dispatch,
  useStore: () => ({ getState: () => ({}) }),
}));
vi.mock('@/[fsd]/features/agent/model', () => ({
  agentAppliedAttachmentsActions: {
    removeAppliedAttachmentsOfVersion: versionId => ({ type: 'remove', payload: versionId }),
  },
  selectAppliedAttachmentsOfVersion: (state, versionId) =>
    mocks.entries.filter(entry => entry.versionId === versionId),
  selectRemovedAttachmentsOfVersion: (state, versionId) =>
    mocks.removed.filter(entry => entry.versionId === versionId),
}));
vi.mock('../useReattachAgentAttachments.hooks', () => ({
  useReattachAgentAttachments: () => mocks.reattach,
}));
vi.mock('@/[fsd]/features/skill/lib/hooks/useDetachSkills.hooks', () => ({
  useDetachSkills: () => mocks.detachSkills,
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 3,
  useToast: () => ({ toastWarning: mocks.toastWarning }),
}));
vi.mock('@/api', () => ({
  useToolkitAssociateMutation: () => [mocks.associateToolkit],
  useUpdateApplicationRelationMutation: () => [mocks.updateApplicationRelation],
  useLazyGetApplicationVersionDetailQuery: () => [mocks.fetchVersion],
}));

const ok = () => ({ unwrap: () => Promise.resolve({}) });
const fail = () => ({ unwrap: () => Promise.reject(new Error('no')) });

const run = () => renderHook(() => useDetachAppliedAgentTools()).result.current();

describe('useDetachAppliedAgentTools', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.removed = [];
    mocks.entries = [
      { kind: 'toolkit', toolkitId: 8, entityId: 2, versionId: 50 },
      {
        kind: 'application',
        applicationId: 7,
        applicationProjectId: 9,
        applicationVersionId: 70,
        entityId: 2,
        versionId: 50,
      },
      { kind: 'skill', skillId: 4, skillProjectId: 3, versionId: 50 },
      { kind: 'toolkit', toolkitId: 99, entityId: 2, versionId: 51 },
    ];
    mocks.associateToolkit.mockImplementation(ok);
    mocks.updateApplicationRelation.mockImplementation(ok);
    mocks.detachSkills.mockResolvedValue(0);
    mocks.fetchVersion.mockResolvedValue({ data: { tools: [{ id: 1 }] } });
    mocks.formik = {
      values: { id: 2, version_details: { id: 50 } },
      initialValues: { id: 2, name: 'Agent', version_details: { id: 50, tools: [{ id: 1 }, { id: 8 }] } },
      resetForm: mocks.resetForm,
    };
  });

  it('detaches the toolkits, agents and skills Apply attached to this version, and forgets them', async () => {
    await run();

    expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'remove', payload: 50 });
    expect(mocks.associateToolkit).toHaveBeenCalledTimes(1);
    expect(mocks.associateToolkit).toHaveBeenCalledWith(
      expect.objectContaining({ toolkitId: 8, entity_version_id: 50, entity_id: 2, has_relation: false }),
    );
    expect(mocks.updateApplicationRelation).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 9,
        selectedApplicationId: 7,
        selectedVersionId: 70,
        application_id: 2,
        version_id: 50,
        has_relation: false,
      }),
    );
    expect(mocks.detachSkills).toHaveBeenCalledWith([
      { kind: 'skill', skillId: 4, skillProjectId: 3, versionId: 50 },
    ]);
  });

  it('shows the agent as the backend has it now: the tools of the version, the rest of the form as it was', async () => {
    await run();

    expect(mocks.fetchVersion).toHaveBeenCalledWith({ projectId: 3, applicationId: 2, versionId: 50 });
    const { values } = mocks.resetForm.mock.calls[0][0];
    expect(values.version_details.tools).toEqual([{ id: 1 }]);
    expect(values.name).toBe('Agent');
  });

  it('attaches again what Apply removed from this version', async () => {
    const removed = { kind: 'toolkit', toolkitId: 3, entityId: 2, versionId: 50, selectedTools: ['a'] };
    mocks.entries = [];
    mocks.removed = [removed, { ...removed, toolkitId: 4, versionId: 51 }];

    await run();

    expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'remove', payload: 50 });
    expect(mocks.reattach).toHaveBeenCalledWith([removed]);
    expect(mocks.fetchVersion).toHaveBeenCalled();
  });

  it('does nothing when no Apply attached anything to this version', async () => {
    mocks.entries = [];

    await run();

    expect(mocks.reattach).not.toHaveBeenCalled();
    expect(mocks.dispatch).not.toHaveBeenCalled();
    expect(mocks.associateToolkit).not.toHaveBeenCalled();
    expect(mocks.fetchVersion).not.toHaveBeenCalled();
  });

  it('warns once about tools that could not be detached and still carries on', async () => {
    mocks.associateToolkit.mockImplementation(fail);

    await run();

    await waitFor(() => expect(mocks.toastWarning).toHaveBeenCalledTimes(1));
    expect(mocks.toastWarning.mock.calls[0][0]).toContain('1 tool(s)');
    expect(mocks.detachSkills).toHaveBeenCalled();
    expect(mocks.resetForm).toHaveBeenCalled();
  });

  it('leaves the form alone when the version cannot be loaded again', async () => {
    mocks.fetchVersion.mockResolvedValue({ data: undefined });

    await run();

    expect(mocks.resetForm).not.toHaveBeenCalled();
  });
});
