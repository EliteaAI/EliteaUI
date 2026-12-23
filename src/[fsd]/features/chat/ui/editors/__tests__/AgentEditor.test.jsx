// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen } from '@testing-library/react';

import AgentEditor from '../AgentEditor';

const mocks = vi.hoisted(() => ({
  hasPendingAiAttachments: false,
  baseEditorProps: null,
  detachOnLeave: vi.fn(),
  saveButtonProps: null,
  versionDetails: undefined,
}));

vi.mock('@/GA', () => ({ useTrackEvent: () => vi.fn() }));
vi.mock('@/[fsd]/features/agent/lib/hooks/useDetachAppliedAgentToolsOnLeave.hooks', () => ({
  useDetachAppliedAgentToolsOnLeave: versionId => mocks.detachOnLeave(versionId),
}));
vi.mock('@/[fsd]/features/agent/lib/hooks/useHasPendingAiAttachments.hooks', () => ({
  useHasPendingAiAttachments: () => mocks.hasPendingAiAttachments,
}));
vi.mock('@/[fsd]/features/agent/ui/ai-edit-agent-modal', () => ({ AIEditAgentButton: () => null }));
vi.mock('@/[fsd]/features/chat/lib/hooks/useRefetchAgentVersionDetailsOnClose.hooks', () => ({
  useRefetchAgentVersionDetailsOnClose: () => ({ refetchAgentVersionDetailsOnClose: vi.fn() }),
}));
vi.mock('@/[fsd]/features/chat/ui/editors/AgentEditorContent', () => ({ default: () => null }));
vi.mock('@/[fsd]/features/chat/ui/editors/BaseEditor.jsx', () => ({
  default: props => {
    mocks.baseEditorProps = props;
    return (
      <div data-testid="base-editor">
        {props.saveButton}
        {props.children}
      </div>
    );
  },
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
vi.mock('@/common/constants.js', () => ({
  ChatParticipantType: { Applications: 'applications' },
  PERMISSIONS: { applications: { update: 'update' } },
  PUBLIC_PROJECT_ID: 1,
  ViewMode: { Owner: 'owner', Public: 'public' },
}));
vi.mock('@/hooks/useCheckPermission', () => ({ default: () => ({ checkPermission: () => true }) }));
vi.mock('@/pages/Applications/Components/Applications/ApplicationCreationValidateSchema', () => ({
  default: {},
}));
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

const AGENT = {
  id: 'participant-1',
  entity_meta: { id: 45, project_id: 7 },
  entity_settings: { version_id: 50 },
  meta: { name: 'Agent' },
};

const renderEditor = (props = {}) =>
  render(
    <AgentEditor
      agent={AGENT}
      isVisible
      {...props}
    />,
  );

describe('AgentEditor dirty state', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasPendingAiAttachments = false;
    mocks.baseEditorProps = null;
    mocks.saveButtonProps = null;
    mocks.versionDetails = undefined;
  });

  afterEach(() => cleanup());

  it('reports a clean editor to the parent when nothing changed', () => {
    const onAgentDirtyStateChange = vi.fn();

    renderEditor({ onAgentDirtyStateChange });

    expect(onAgentDirtyStateChange).toHaveBeenLastCalledWith(false);
    expect(mocks.baseEditorProps.isDirty).toBe(false);
  });

  it('reports pending Edit with AI attachments to the parent, since attaching changes nothing in the form', () => {
    mocks.hasPendingAiAttachments = true;
    const onAgentDirtyStateChange = vi.fn();

    renderEditor({ onAgentDirtyStateChange });

    expect(onAgentDirtyStateChange).toHaveBeenLastCalledWith(true);
    expect(mocks.baseEditorProps.isDirty).toBe(true);
  });

  it('reports the form changes to the parent, as before', () => {
    const onAgentDirtyStateChange = vi.fn();
    renderEditor({ onAgentDirtyStateChange });

    act(() => mocks.baseEditorProps.setIsDirty(true));

    expect(onAgentDirtyStateChange).toHaveBeenLastCalledWith(true);
    expect(mocks.baseEditorProps.isDirty).toBe(true);
  });

  it('reports a clean editor again once the form changes are gone and nothing is pending', () => {
    const onAgentDirtyStateChange = vi.fn();
    renderEditor({ onAgentDirtyStateChange });
    act(() => mocks.baseEditorProps.setIsDirty(true));

    act(() => mocks.baseEditorProps.setIsDirty(false));

    expect(onAgentDirtyStateChange).toHaveBeenLastCalledWith(false);
  });

  it('does not report while the editor is hidden, so a hidden tab cannot overwrite the visible one', () => {
    mocks.hasPendingAiAttachments = true;
    const onAgentDirtyStateChange = vi.fn();

    renderEditor({ isVisible: false, onAgentDirtyStateChange });

    expect(onAgentDirtyStateChange).not.toHaveBeenCalled();
  });

  it('reports when a hidden editor becomes visible', () => {
    mocks.hasPendingAiAttachments = true;
    const onAgentDirtyStateChange = vi.fn();
    const { rerender } = renderEditor({ isVisible: false, onAgentDirtyStateChange });

    rerender(
      <AgentEditor
        agent={AGENT}
        isVisible
        onAgentDirtyStateChange={onAgentDirtyStateChange}
      />,
    );

    expect(onAgentDirtyStateChange).toHaveBeenLastCalledWith(true);
  });

  it('does not fail when the parent passes no callback', () => {
    mocks.hasPendingAiAttachments = true;

    renderEditor();

    expect(screen.getByTestId('base-editor')).toBeInTheDocument();
  });

  it('reads the pending attachments of the entity version, not of the form, which is a placeholder while loading', () => {
    renderEditor();

    expect(mocks.detachOnLeave).toHaveBeenCalledWith(50);
  });

  describe('form name', () => {
    const versionDetailsOf = versionId => ({
      id: versionId,
      version_details: { id: versionId, instructions: '', llm_settings: {} },
    });

    it('starts from the name of the participant', () => {
      mocks.versionDetails = versionDetailsOf(50);

      renderEditor();

      expect(mocks.baseEditorProps.initialValues.name).toBe('Agent');
    });

    it('keeps the name of the last Save while the participant still carries the older one, so the next Save does not undo it', () => {
      mocks.versionDetails = versionDetailsOf(50);
      const { rerender } = renderEditor();

      act(() => mocks.saveButtonProps.onSuccess({ name: 'Renamed by AI' }));
      rerender(
        <AgentEditor
          agent={{ ...AGENT }}
          isVisible
        />,
      );

      expect(mocks.baseEditorProps.initialValues.name).toBe('Renamed by AI');
    });

    it('does not show the saved name of one agent on another agent taking this editor', () => {
      mocks.versionDetails = versionDetailsOf(50);
      const { rerender } = renderEditor();
      act(() => mocks.saveButtonProps.onSuccess({ name: 'Renamed by AI' }));

      mocks.versionDetails = versionDetailsOf(60);
      rerender(
        <AgentEditor
          agent={{
            id: 'participant-2',
            entity_meta: { id: 46, project_id: 7 },
            entity_settings: { version_id: 60 },
            meta: { name: 'Other agent' },
          }}
          isVisible
        />,
      );

      expect(mocks.baseEditorProps.initialValues.name).toBe('Other agent');
    });
  });
});
