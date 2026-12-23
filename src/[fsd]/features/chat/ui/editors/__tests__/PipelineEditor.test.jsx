// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import PipelineEditor from '../PipelineEditor';

const mocks = vi.hoisted(() => ({
  hasPendingAiAttachments: false,
  pendingVersionId: undefined,
  detachSkillsVersionId: undefined,
  baseEditorProps: null,
  editorPanelProps: null,
  saveButtonProps: null,
  versionDetails: undefined,
}));

vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useStore: () => ({
    getState: () => ({ pipeline: { byKey: {} }, pipelineEditor: { nodes: [], edges: [] } }),
    subscribe: () => vi.fn(),
  }),
}));
vi.mock('@/GA', () => ({ useTrackEvent: () => vi.fn() }));
vi.mock('@/[fsd]/features/agent/lib/hooks/useHasPendingAiAttachments.hooks', () => ({
  useHasPendingAiAttachments: versionId => {
    mocks.pendingVersionId = versionId;
    return mocks.hasPendingAiAttachments;
  },
}));
vi.mock('@/[fsd]/features/agent/ui', () => ({ CreateAgentForm: () => null }));
vi.mock('@/[fsd]/features/chat/lib/hooks/useRefetchAgentVersionDetailsOnClose.hooks', () => ({
  useRefetchAgentVersionDetailsOnClose: () => ({ refetchAgentVersionDetailsOnClose: vi.fn() }),
}));
vi.mock('@/[fsd]/features/chat/ui/editors/BaseEditor.jsx', () => ({
  default: props => {
    mocks.baseEditorProps = props;
    return (
      <div data-testid="base-editor">
        {props.formContent}
        {props.saveButton}
        {props.children}
      </div>
    );
  },
}));
vi.mock('@/[fsd]/features/chat/ui/editors/EditorTabBar', () => ({
  default: ({ onChange }) => (
    <button
      data-testid="open-flow-tab"
      onClick={() => onChange(null, 1)}
    />
  ),
}));
vi.mock('@/[fsd]/features/chat/ui/editors/PipelineAttachmentYamlSync', () => ({ default: () => null }));
vi.mock('@/[fsd]/features/chat/ui/editors/PipelineEditorContent', () => ({ default: () => null }));
vi.mock('@/[fsd]/features/pipelines/ai-edit-pipeline', () => ({
  AIEditPipelineButton: () => null,
  useDetachAppliedSkills: versionId => {
    mocks.detachSkillsVersionId = versionId;
    return { detachAppliedSkills: vi.fn(), clearAppliedSkills: vi.fn() };
  },
}));
vi.mock('@/[fsd]/features/pipelines/flow-editor/lib/constants', () => ({
  FlowEditorConstants: { DefaultState: {}, ORIENTATION: { vertical: 'vertical' } },
}));
vi.mock('@/[fsd]/features/pipelines/flow-editor/lib/helpers', () => ({
  LayoutHelpers: { mergeCanvasPositions: ({ nodes, edges }) => ({ nodes, edges }) },
  ParsePipelineHelpers: { parseYaml: () => ({ nodes: [], edges: [] }) },
}));
vi.mock('@/[fsd]/shared/lib/constants', () => ({
  AnalyticConstants: { GA_EVENT_NAMES: {}, GA_EVENT_PARAMS: {} },
}));
vi.mock('@/[fsd]/shared/lib/context', () => ({ InstructionsInputRefProvider: ({ children }) => children }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 1 }));
vi.mock('@/api/applications', () => ({
  useGetApplicationVersionDetailQuery: () => ({
    data: mocks.versionDetails,
    error: undefined,
    refetch: vi.fn(),
  }),
  usePublicApplicationDetailsQuery: () => ({ data: undefined, error: undefined, refetch: vi.fn() }),
}));
vi.mock('@/assets/flow-icon.svg?react', () => ({ default: () => null }));
vi.mock('@/common/constants.js', () => ({
  ChatParticipantType: { Pipelines: 'pipelines' },
  PERMISSIONS: { applications: { update: 'update' } },
  PUBLIC_PROJECT_ID: 1,
  ViewMode: { Owner: 'owner', Public: 'public' },
}));
vi.mock('@/components/Icons/GearIcon.jsx', () => ({ default: () => null }));
vi.mock('@/hooks/useCheckPermission', () => ({ default: () => ({ checkPermission: () => true }) }));
vi.mock('@/pages/Applications/Components/Applications/ApplicationCreationValidateSchema', () => ({
  default: {},
}));
vi.mock('@/pages/Applications/Components/Applications/ApplicationValidator', () => ({ default: () => null }));
vi.mock('@/pages/Applications/Components/Applications/CreateApplicationSaveButton', () => ({
  default: () => null,
}));
vi.mock('@/pages/Applications/Components/Applications/SaveApplicationButton.jsx', () => ({
  default: props => {
    mocks.saveButtonProps = props;
    return null;
  },
}));
vi.mock('@/pages/Applications/useApplicationInitialValues', () => ({
  useCreateApplicationInitialValues: () => ({ initialValues: {} }),
}));
vi.mock('@/pages/Common/Components/StyledComponents.jsx', () => ({
  ContentContainer: ({ children }) => <div>{children}</div>,
}));
vi.mock('@/pages/Pipelines/Components/EditorPanel', async () => {
  const { forwardRef } = await import('react');
  return {
    default: forwardRef((props, ref) => {
      mocks.editorPanelProps = props;
      return <div ref={ref} />;
    }),
  };
});
vi.mock('@/slices/pipeline', () => ({
  actions: {
    setActivePipelineKey: key => ({ type: 'setActivePipelineKey', payload: key }),
    initThePipeline: payload => ({ type: 'initThePipeline', payload }),
    restorePipelineSnapshot: payload => ({ type: 'restorePipelineSnapshot', payload }),
    clearPipelineKey: key => ({ type: 'clearPipelineKey', payload: key }),
    resetPipeline: () => ({ type: 'resetPipeline' }),
  },
}));
vi.mock('@/slices/pipelineEditor', () => ({
  actions: { resetPipelineEditor: () => ({ type: 'resetPipelineEditor' }) },
}));

const PIPELINE = {
  id: 'participant-1',
  entity_meta: { id: 88, project_id: 7 },
  entity_settings: { version_id: 120 },
  meta: { name: 'Pipeline' },
};

const renderEditor = (props = {}) =>
  render(
    <PipelineEditor
      pipeline={PIPELINE}
      isVisible
      {...props}
    />,
  );

describe('PipelineEditor dirty state', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasPendingAiAttachments = false;
    mocks.pendingVersionId = undefined;
    mocks.detachSkillsVersionId = undefined;
    mocks.baseEditorProps = null;
    mocks.editorPanelProps = null;
    mocks.saveButtonProps = null;
    mocks.versionDetails = undefined;
  });

  afterEach(() => cleanup());

  it('reports a clean editor to the parent when nothing changed', () => {
    const onPipelineDirtyStateChange = vi.fn();

    renderEditor({ onPipelineDirtyStateChange });

    expect(onPipelineDirtyStateChange).toHaveBeenLastCalledWith(false);
    expect(mocks.baseEditorProps.isDirty).toBe(false);
  });

  it('reports pending Edit with AI skills to the parent, since attaching changes nothing in the form', () => {
    mocks.hasPendingAiAttachments = true;
    const onPipelineDirtyStateChange = vi.fn();

    renderEditor({ onPipelineDirtyStateChange });

    expect(onPipelineDirtyStateChange).toHaveBeenLastCalledWith(true);
    expect(mocks.baseEditorProps.isDirty).toBe(true);
  });

  it('reports the form changes to the parent, as before', () => {
    const onPipelineDirtyStateChange = vi.fn();
    renderEditor({ onPipelineDirtyStateChange });

    act(() => mocks.baseEditorProps.setIsDirty(true));

    expect(onPipelineDirtyStateChange).toHaveBeenLastCalledWith(true);
  });

  it('reports the YAML changes of the flow editor to the parent, as before', () => {
    const onPipelineDirtyStateChange = vi.fn();
    renderEditor({ onPipelineDirtyStateChange });
    fireEvent.click(screen.getByTestId('open-flow-tab'));

    act(() => mocks.editorPanelProps.setYamlDirty(true));

    expect(onPipelineDirtyStateChange).toHaveBeenLastCalledWith(true);
    expect(mocks.baseEditorProps.isDirty).toBe(true);
  });

  it('stays dirty while skills are pending, even after the form and YAML changes are gone', () => {
    mocks.hasPendingAiAttachments = true;
    const onPipelineDirtyStateChange = vi.fn();
    renderEditor({ onPipelineDirtyStateChange });
    act(() => mocks.baseEditorProps.setIsDirty(true));

    act(() => mocks.baseEditorProps.setIsDirty(false));

    expect(onPipelineDirtyStateChange).toHaveBeenLastCalledWith(true);
    expect(mocks.baseEditorProps.isDirty).toBe(true);
  });

  it('does not report while the editor is hidden, so a hidden tab cannot overwrite the visible one', () => {
    mocks.hasPendingAiAttachments = true;
    const onPipelineDirtyStateChange = vi.fn();

    renderEditor({ isVisible: false, onPipelineDirtyStateChange });

    expect(onPipelineDirtyStateChange).not.toHaveBeenCalled();
  });

  it('reports when a hidden editor becomes visible', () => {
    mocks.hasPendingAiAttachments = true;
    const onPipelineDirtyStateChange = vi.fn();
    const { rerender } = renderEditor({ isVisible: false, onPipelineDirtyStateChange });

    rerender(
      <PipelineEditor
        pipeline={PIPELINE}
        isVisible
        onPipelineDirtyStateChange={onPipelineDirtyStateChange}
      />,
    );

    expect(onPipelineDirtyStateChange).toHaveBeenLastCalledWith(true);
  });

  it('reads the pending skills and detaches them for the entity version, not the form, which is a placeholder while hidden', () => {
    renderEditor();

    expect(mocks.pendingVersionId).toBe(120);
    expect(mocks.detachSkillsVersionId).toBe(120);
  });

  describe('form name', () => {
    const VERSION_DETAILS = { id: 120, version_details: { id: 120, instructions: '' } };

    it('starts from the name of the participant', () => {
      mocks.versionDetails = VERSION_DETAILS;

      renderEditor();

      expect(mocks.baseEditorProps.initialValues.name).toBe('Pipeline');
    });

    it('keeps the name of the last Save while the participant still carries the older one, so the next Save does not undo it', () => {
      mocks.versionDetails = VERSION_DETAILS;
      const { rerender } = renderEditor();

      act(() => mocks.saveButtonProps.onSuccess({ name: 'Renamed by AI' }));
      rerender(
        <PipelineEditor
          pipeline={{ ...PIPELINE }}
          isVisible
        />,
      );

      expect(mocks.baseEditorProps.initialValues.name).toBe('Renamed by AI');
    });

    it('forgets the saved name when the editor is taken by another pipeline', () => {
      const other = {
        id: 'participant-2',
        entity_meta: { id: 99, project_id: 7 },
        entity_settings: { version_id: 130 },
        meta: { name: 'Other pipeline' },
      };
      mocks.versionDetails = VERSION_DETAILS;
      const { rerender } = renderEditor();
      act(() => mocks.saveButtonProps.onSuccess({ name: 'Renamed by AI' }));

      mocks.versionDetails = { id: 130, version_details: { id: 130, instructions: '' } };
      rerender(
        <PipelineEditor
          pipeline={other}
          isVisible
        />,
      );

      expect(mocks.baseEditorProps.initialValues.name).toBe('Other pipeline');
    });
  });
});
