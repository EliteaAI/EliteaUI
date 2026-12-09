// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import useCreateApplication from '../useCreateApplication';

const mocks = vi.hoisted(() => ({
  createResult: { data: undefined, error: undefined, isLoading: false, isError: false },
  refetchLimit: vi.fn(),
  createRequest: vi.fn(),
  toastError: vi.fn(),
  savePipeline: { isFromPipeline: false, yamlCode: '', orientation: 'vertical', duplicateNodeError: '' },
}));

// The helpers barrel also re-exports the skill save, which loads the store and the whole API
vi.mock('@/[fsd]/features/agent/lib/helpers', async () => ({
  conversationStartersHelpers: await vi.importActual(
    '@/[fsd]/features/agent/lib/helpers/conversationStarters.helpers',
  ),
}));
vi.mock('@/[fsd]/features/agent/lib/hooks/useConversationStartersLimit.hooks', () => ({
  useRefetchConversationStartersLimit: () => mocks.refetchLimit,
}));
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: selector => selector({ pipelineEditor: { nodes: [] } }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 2,
  useToast: () => ({ toastError: mocks.toastError }),
}));
vi.mock('@/api/applications', () => ({
  useApplicationCreateMutation: () => [mocks.createRequest, mocks.createResult],
}));
vi.mock('@/pages/Pipelines/useSavePipeline', () => ({
  default: () => mocks.savePipeline,
  calculateNodesAndEdges: () => ({ nodes: [], edges: [] }),
}));
vi.mock('@/[fsd]/features/pipelines/flow-editor/lib/constants', () => ({
  FlowEditorConstants: { LAYOUT_VERSION: '1.0', ORIENTATION: { vertical: 'vertical' } },
}));

const formik = { values: { name: 'Agent', version_details: {} }, setFieldError: vi.fn(), resetForm: vi.fn() };

const tooManyStarters = {
  status: 400,
  data: [
    {
      type: 'value_error',
      loc: ['conversation_starters'],
      msg: 'conversation_starters cannot exceed 4 items, got 5',
    },
  ],
};

describe('useCreateApplication', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.savePipeline = {
      isFromPipeline: false,
      yamlCode: '',
      orientation: 'vertical',
      duplicateNodeError: '',
    };
  });

  it('does not create a pipeline whose YAML has two nodes with the same name', async () => {
    mocks.createResult = { data: undefined, error: undefined, isLoading: false, isError: false };
    mocks.savePipeline = {
      isFromPipeline: true,
      yamlCode: 'nodes:\n  - id: Done\n  - id: Done\n',
      orientation: 'vertical',
      duplicateNodeError: 'A node with the name "Done" already exists.',
    };
    const { result } = renderHook(() => useCreateApplication(formik, null, { skipNavigation: true }));

    await act(async () => {
      await result.current.create();
    });

    expect(mocks.toastError).toHaveBeenCalledWith('A node with the name "Done" already exists.');
    expect(mocks.createRequest).not.toHaveBeenCalled();
  });

  it('refetches the starters limit when the create is rejected for too many starters', () => {
    mocks.createResult = { error: tooManyStarters, isError: true, isLoading: false };
    renderHook(() => useCreateApplication(formik, null, { skipNavigation: true }));

    expect(mocks.refetchLimit).toHaveBeenCalledTimes(1);
  });

  it('refetches the starters limit once while the form keeps changing after a rejected create', () => {
    mocks.createResult = { error: tooManyStarters, isError: true, isLoading: false };
    const { rerender } = renderHook(
      ({ currentFormik }) => useCreateApplication(currentFormik, null, { skipNavigation: true }),
      { initialProps: { currentFormik: formik } },
    );

    rerender({ currentFormik: { ...formik } });
    rerender({ currentFormik: { ...formik } });

    expect(mocks.refetchLimit).toHaveBeenCalledTimes(1);
  });

  it('does not refetch the starters limit on other create errors', () => {
    mocks.createResult = {
      error: { status: 400, data: [{ loc: ['name'], msg: 'bad' }] },
      isError: true,
      isLoading: false,
    };
    renderHook(() => useCreateApplication(formik, null, { skipNavigation: true }));

    expect(mocks.refetchLimit).not.toHaveBeenCalled();
    expect(formik.setFieldError).toHaveBeenCalledWith('name', 'bad');
  });
});
