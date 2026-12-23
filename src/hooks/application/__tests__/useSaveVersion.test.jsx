// @vitest-environment jsdom
import { Formik, useFormikContext } from 'formik';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import useSaveVersion from '../useSaveVersion';

const mocks = vi.hoisted(() => ({
  saveFn: vi.fn(),
  dispatch: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  handleChangeName: vi.fn(),
  syncParticipant: vi.fn(),
  updateQueryData: vi.fn((endpoint, args) => ({ type: 'updateQueryData', endpoint, args })),
  applyAttachments: vi.fn(),
  onSaveTools: vi.fn(),
  duplicateNodeError: '',
}));

const refetchLimit = vi.fn();
// The helpers barrel also re-exports the skill save, which loads the store and the whole API
vi.mock('@/[fsd]/features/agent/lib/helpers', async () => ({
  conversationStartersHelpers: await vi.importActual(
    '@/[fsd]/features/agent/lib/helpers/conversationStarters.helpers',
  ),
}));
vi.mock('@/[fsd]/features/agent/lib/hooks/useConversationStartersLimit.hooks', () => ({
  useRefetchConversationStartersLimit: () => refetchLimit,
}));
vi.mock('react-redux', () => ({
  useDispatch: () => mocks.dispatch,
  useSelector: selector => selector({ pipelineEditor: { nodes: [] }, user: { id: 1 } }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', async () => ({
  // The real guard is the behaviour under test; the rest of the barrel pulls in API modules
  useStaleSaveGuard: (await import('@/[fsd]/shared/lib/hooks/useStaleSaveGuard.hooks')).useStaleSaveGuard,
  useChangeNameInUrlSearchParams: () => mocks.handleChangeName,
  useIsFrom: () => false,
  useSelectedProjectId: () => 406,
  useToast: () => ({ toastError: mocks.toastError, toastSuccess: mocks.toastSuccess }),
}));
vi.mock('@/[fsd]/features/chat/participants/lib/hooks', () => ({
  useSyncChatConfigParticipant: () => ({ syncParticipant: mocks.syncParticipant }),
}));
vi.mock('@/api/applications', () => ({
  useApplicationEditMutation: () => [mocks.saveFn, { isLoading: false, reset: vi.fn() }],
}));
vi.mock('@/api/configurations', () => ({ useListModelsQuery: () => ({ data: { items: [] } }) }));
vi.mock('@/api/eliteaApi', () => ({
  // (#7269) a save invalidates the Save card's readiness
  eliteaApi: {
    util: { updateQueryData: mocks.updateQueryData, invalidateTags: tags => ({ type: 'invalidate', tags }) },
  },
}));
vi.mock('@/pages/Pipelines/useSavePipeline', () => ({
  default: () => ({
    isFromPipeline: true,
    yamlCode: 'nodes: []\n',
    duplicateNodeError: mocks.duplicateNodeError,
  }),
  calculateNodesAndEdges: () => ({ nodes: [], edges: [] }),
}));
vi.mock('@/common/utils', () => ({ buildErrorMessage: error => String(error) }));
vi.mock('@/common/applicationUtils', () => ({ default: tools => tools, filterEmptyStrings: list => list }));
vi.mock('@/slices/applications', () => ({
  actions: { setIsSaving: value => ({ type: 'setIsSaving', value }) },
}));
vi.mock('@/[fsd]/shared/lib/utils', () => ({ cleanLLMSettings: settings => settings }));
vi.mock('@/[fsd]/features/pipelines/flow-editor/lib/constants', () => ({
  FlowEditorConstants: { LAYOUT_VERSION: '1.0', ORIENTATION: { vertical: 'vertical' } },
}));
vi.mock('../useSaveChangedTools', () => ({
  default: () => ({ onSaveTools: mocks.onSaveTools, isSavingToolkit: false }),
}));
vi.mock('@/[fsd]/features/pipelines/tool-picker/lib/hooks/useApplyPipelineAttachments.hooks', () => ({
  useApplyPipelineAttachments: () => ({
    applyAttachments: mocks.applyAttachments,
    isApplyingAttachments: false,
  }),
}));

const pipeline = (id, name, versionId) => ({
  id,
  name,
  description: '',
  version_details: { id: versionId, tools: [], meta: {}, instructions: '' },
});

const PIPELINE_A = pipeline(545, 'CodeExecutor', 1092);
const PIPELINE_B = pipeline(997, 'issue1445_pipeline_B', 1723);

const renderSave = () => {
  const harness = { navigate: null, resetFormSpy: vi.fn(), formValues: { current: PIPELINE_A } };
  const NavigateCapture = () => {
    harness.navigate = useNavigate();
    return null;
  };
  const wrapper = ({ children }) => (
    <MemoryRouter initialEntries={['/pipelines/all/545']}>
      <NavigateCapture />
      <Routes>
        <Route
          path="/pipelines/:tab/:agentId"
          element={
            <Formik
              enableReinitialize
              initialValues={harness.formValues.current}
              onSubmit={vi.fn()}
            >
              {children}
            </Formik>
          }
        />
      </Routes>
    </MemoryRouter>
  );
  // The form is exposed so a test can change a field the way the user does
  const utils = renderHook(() => ({ ...useSaveVersion(), formik: useFormikContext() }), { wrapper });
  return { ...utils, harness };
};

const savedResponse = values => ({
  data: { id: values.id, name: values.name, version_details: values.version_details },
});

describe('useSaveVersion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.applyAttachments.mockImplementation(async ({ tools }) => ({ tools }));
    mocks.onSaveTools.mockResolvedValue(true);
    mocks.duplicateNodeError = '';
  });

  it('does not save a pipeline whose YAML has two nodes with the same name', async () => {
    mocks.duplicateNodeError = 'A node with the name "Classify" already exists.';
    const { result } = renderSave();

    let saved;
    await act(async () => {
      saved = await result.current.onSave();
    });

    expect(saved).toBe(false);
    expect(mocks.toastError).toHaveBeenCalledWith(mocks.duplicateNodeError);
    expect(mocks.applyAttachments).not.toHaveBeenCalled();
    expect(mocks.saveFn).not.toHaveBeenCalled();
  });

  it('applies the pipeline attachments before the version and saves the tools they return', async () => {
    const savedTools = [{ id: 99, type: 'application', settings: { application_id: 7 } }];
    mocks.applyAttachments.mockResolvedValue({ tools: savedTools });
    mocks.saveFn.mockResolvedValue(savedResponse(PIPELINE_A));
    const { result } = renderSave();

    await act(async () => {
      await result.current.onSave();
    });

    expect(mocks.applyAttachments).toHaveBeenCalledWith(
      expect.objectContaining({ applicationId: 545, versionId: 1092, initialTools: [], tools: [] }),
    );
    expect(mocks.onSaveTools).not.toHaveBeenCalled();
    expect(mocks.saveFn).toHaveBeenCalledWith(
      expect.objectContaining({ version: expect.objectContaining({ tools: savedTools }) }),
    );
  });

  it('does not save the version when applying the attachments failed', async () => {
    mocks.applyAttachments.mockResolvedValue(false);
    const { result } = renderSave();

    let saved;
    await act(async () => {
      saved = await result.current.onSave();
    });

    expect(saved).toBe(false);
    expect(mocks.saveFn).not.toHaveBeenCalled();
  });

  it('reverts the applied attachments when the version save fails', async () => {
    const savedTools = [{ id: 99, type: 'application', settings: { application_id: 7 } }];
    mocks.applyAttachments.mockResolvedValueOnce({ tools: savedTools });
    mocks.saveFn.mockResolvedValue({ error: { data: { error: 'boom' } } });
    const { result } = renderSave();

    let saved;
    await act(async () => {
      saved = await result.current.onSave();
    });

    expect(saved).toBe(false);
    expect(mocks.applyAttachments).toHaveBeenCalledTimes(2);
    expect(mocks.applyAttachments).toHaveBeenLastCalledWith(
      expect.objectContaining({ initialTools: savedTools, tools: [] }),
    );
  });

  it('refetches the starters limit when the save is rejected for too many starters', async () => {
    mocks.saveFn.mockResolvedValue({
      error: {
        status: 400,
        data: [
          {
            type: 'value_error',
            loc: ['conversation_starters'],
            msg: 'conversation_starters cannot exceed 4 items, got 5',
          },
        ],
      },
    });
    const { result } = renderSave();

    await act(async () => {
      await result.current.onSave();
    });

    expect(mocks.toastError).toHaveBeenCalled();
    expect(refetchLimit).toHaveBeenCalledTimes(1);
  });

  it('does not refetch the starters limit on other save errors', async () => {
    mocks.saveFn.mockResolvedValue({ error: { data: { error: 'boom' } } });
    const { result } = renderSave();

    await act(async () => {
      await result.current.onSave();
    });

    expect(refetchLimit).not.toHaveBeenCalled();
  });

  it('updates the form and the URL name after a save of the pipeline still on screen', async () => {
    mocks.saveFn.mockResolvedValue(savedResponse(PIPELINE_A));
    const { result } = renderSave();

    let saved;
    await act(async () => {
      saved = await result.current.onSave();
    });

    expect(saved).toBeTruthy();
    expect(mocks.handleChangeName).toHaveBeenCalledWith('CodeExecutor');
    expect(mocks.toastSuccess).toHaveBeenCalledWith('The pipeline has been updated');
  });

  it('forgets what Edit with AI attached straight away once the save succeeded, so Discard keeps it', async () => {
    mocks.saveFn.mockResolvedValue(savedResponse(PIPELINE_A));
    const { result } = renderSave();

    await act(async () => {
      await result.current.onSave();
    });

    expect(mocks.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'agentAppliedAttachments/removeAppliedAttachmentsOfVersion' }),
    );
    expect(mocks.dispatch).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'agentAppliedAttachments/clearAppliedAttachments' }),
    );
  });

  it('keeps what Edit with AI attached when the save failed, so Discard can still detach it', async () => {
    mocks.saveFn.mockResolvedValue({ error: { status: 400 } });
    const { result } = renderSave();

    await act(async () => {
      await result.current.onSave();
    });

    expect(mocks.dispatch).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'agentAppliedAttachments/removeAppliedAttachmentsOfVersion' }),
    );
  });

  it('leaves the next pipeline untouched when the save resolves after the user moved to it', async () => {
    let resolveSave;
    mocks.saveFn.mockReturnValue(new Promise(resolve => (resolveSave = resolve)));
    const { result, harness, rerender } = renderSave();

    let savePromise;
    act(() => {
      savePromise = result.current.onSave();
    });
    // The user leaves A for B while the request is in flight; the page keeps the same instance
    harness.formValues.current = PIPELINE_B;
    act(() => harness.navigate('/pipelines/all/997'));
    rerender();

    let saved;
    await act(async () => {
      resolveSave(savedResponse(PIPELINE_A));
      saved = await savePromise;
    });

    expect(saved).toBe(false);
    expect(mocks.handleChangeName).not.toHaveBeenCalled();
    // A's caches are still updated, keyed by A's id
    expect(mocks.updateQueryData).toHaveBeenCalledWith(
      'applicationDetails',
      { applicationId: 545, projectId: 406 },
      expect.any(Function),
    );
  });

  it('refuses to save when the form holds another pipeline than the URL', async () => {
    const { result, harness, rerender } = renderSave();
    act(() => harness.navigate('/pipelines/all/997'));
    rerender();

    let saved;
    await act(async () => {
      saved = await result.current.onSave();
    });

    expect(saved).toBe(false);
    expect(mocks.saveFn).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalled();
  });
  describe('name', () => {
    it('always sends the name, even when unchanged, since a request with no application field is rejected by the backend', async () => {
      mocks.saveFn.mockResolvedValue(savedResponse(PIPELINE_A));
      const { result } = renderSave();

      await act(async () => {
        await result.current.onSave();
      });

      expect(mocks.saveFn).toHaveBeenCalledTimes(1);
      expect(mocks.saveFn.mock.calls[0][0].name).toBe('CodeExecutor');
    });

    it('sends the trimmed name when the user changed it', async () => {
      mocks.saveFn.mockResolvedValue(savedResponse(PIPELINE_A));
      const { result } = renderSave();
      act(() => {
        result.current.formik.setFieldValue('name', '  Renamed pipeline  ');
      });

      await act(async () => {
        await result.current.onSave();
      });

      expect(mocks.saveFn.mock.calls[0][0].name).toBe('Renamed pipeline');
    });

    it('syncs the participant with the name the server stored, not the older one in the form', async () => {
      // Edit with AI renamed the entity on the server while the Chat form still carries the participant's name
      mocks.saveFn.mockResolvedValue({
        data: { id: 545, name: 'Name from server', version_details: PIPELINE_A.version_details },
      });
      const { result } = renderSave();

      await act(async () => {
        await result.current.onSave();
      });

      expect(mocks.syncParticipant).toHaveBeenCalledWith(
        expect.objectContaining({ applicationId: 545, newName: 'Name from server' }),
      );
    });

    it('syncs the participant with the form name when the response carries none', async () => {
      mocks.saveFn.mockResolvedValue({
        data: { id: 545, version_details: PIPELINE_A.version_details },
      });
      const { result } = renderSave();

      await act(async () => {
        await result.current.onSave();
      });

      expect(mocks.syncParticipant).toHaveBeenCalledWith(
        expect.objectContaining({ applicationId: 545, newName: 'CodeExecutor' }),
      );
    });
  });

  describe('applied attachments', () => {
    it('forgets only the saved version, so another open agent keeps its pending attachments', async () => {
      mocks.saveFn.mockResolvedValue(savedResponse(PIPELINE_A));
      const { result } = renderSave();

      await act(async () => {
        await result.current.onSave();
      });

      expect(mocks.dispatch).toHaveBeenCalledWith({
        type: 'agentAppliedAttachments/removeAppliedAttachmentsOfVersion',
        payload: 1092,
      });
      expect(mocks.dispatch).not.toHaveBeenCalledWith(
        expect.objectContaining({ type: 'agentAppliedAttachments/clearAppliedAttachments' }),
      );
    });
  });
});
