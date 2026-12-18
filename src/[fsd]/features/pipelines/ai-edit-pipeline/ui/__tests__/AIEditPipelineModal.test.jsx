// @vitest-environment jsdom
import { createElement } from 'react';

import { FormikContext } from 'formik';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import AIEditPipelineModal from '../AIEditPipelineModal';

const mocks = vi.hoisted(() => ({
  modalProps: null,
  hook: {},
  stepProps: {},
}));

vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  EDIT_ENTITY_MODES: { edit: 'edit', build: 'build' },
  EditEntityGeneralStep: props => {
    mocks.stepProps.general = props;
    return <span data-testid="general-step" />;
  },
  EditEntityModal: props => {
    mocks.modalProps = props;
    return null;
  },
  VersionNameDialog: ({ open, title, name, onConfirm, isSaving, confirmButtonTestId }) =>
    open ? (
      <div data-testid="version-modal">
        {title}
        <button
          data-testid={confirmButtonTestId}
          onClick={onConfirm}
          disabled={isSaving || !name.trim()}
        />
      </div>
    ) : null,
}));
vi.mock('@/[fsd]/features/agent/ui/ai-edit-agent-modal/steps', () => ({
  UserInteractionStep: () => <span data-testid="interaction-step" />,
}));
vi.mock('@/[fsd]/features/pipelines/ai-edit-pipeline/lib/hooks', () => ({
  useAIEditPipelineModal: () => mocks.hook,
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 7 }));
vi.mock('@/common/constants', () => ({ MAX_NAME_LENGTH: 50 }));
vi.mock('../PipelineDraftWarnings', () => ({ default: () => <span data-testid="warnings" /> }));
vi.mock('../PipelineSummaryStep', () => ({ default: () => <span data-testid="summary-step" /> }));
vi.mock('../PipelineToolsDiffStep', () => ({ default: () => <span data-testid="tools-step" /> }));
vi.mock('../PipelineYamlFlowStep', () => ({
  default: props => {
    mocks.stepProps.yaml = props;
    return <span data-testid="yaml-step" />;
  },
}));

const FORM = { values: { name: 'Flow', version_details: { instructions: 'nodes: [old]' } } };

const baseHook = () => ({
  fieldApplyFlags: { pipeline_yaml: true },
  handleToggleField: vi.fn(),
  handleSave: vi.fn(),
  handleSaveAsVersion: vi.fn(),
  handleGenerate: vi.fn(),
  handleDraftGenerated: vi.fn(),
  setShowVersionModal: vi.fn(),
  setVersionName: vi.fn(),
  handleConfirmSaveAsVersion: vi.fn(),
  showVersionModal: false,
  versionName: '',
  isSavingAsVersion: false,
  currentTools: [],
  currentSkills: [],
});

const renderModal = (props = {}) =>
  render(
    createElement(
      ThemeProvider,
      { theme: createTheme() },
      createElement(
        FormikContext.Provider,
        { value: FORM },
        createElement(AIEditPipelineModal, { open: true, onClose: vi.fn(), ...props }),
      ),
    ),
  );

const renderStep = (stepKey, draftData = { pipeline_yaml: 'nodes: [new]' }) =>
  render(
    createElement(
      ThemeProvider,
      { theme: createTheme() },
      mocks.modalProps.renderStep(stepKey, draftData, vi.fn(), vi.fn()),
    ),
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.modalProps = null;
  mocks.stepProps = {};
  mocks.hook = baseHook();
});
afterEach(cleanup);

describe('AIEditPipelineModal', () => {
  it('opens the edit window with the apply-without-saving button and Save as Version', () => {
    renderModal();

    expect(mocks.modalProps.title).toBe('Edit Pipeline with AI');
    expect(mocks.modalProps.saveLabel).toBe('Apply without Saving');
    expect(mocks.modalProps.onSaveAsVersion).toBe(mocks.hook.handleSaveAsVersion);
    expect(mocks.modalProps.mode).toBe('edit');
  });

  it('offers no Save as Version while a pipeline is created and applies to the editor instead', () => {
    renderModal({ isCreateMode: true });

    expect(mocks.modalProps.title).toBe('Create Pipeline with AI');
    expect(mocks.modalProps.saveLabel).toBe('Apply to Editor');
    expect(mocks.modalProps.onSaveAsVersion).toBeUndefined();
  });

  it('shows the current YAML next to the proposed one and writes edits back to the draft', () => {
    renderModal();
    const setDraft = vi.fn();
    render(
      createElement(
        ThemeProvider,
        { theme: createTheme() },
        mocks.modalProps.renderStep(
          'yaml-flow',
          { pipeline_yaml: 'nodes: [new]', name: 'x' },
          setDraft,
          vi.fn(),
        ),
      ),
    );

    expect(screen.getByTestId('warnings')).toBeInTheDocument();
    expect(mocks.stepProps.yaml.originalYaml).toBe('nodes: [old]');
    expect(mocks.stepProps.yaml.proposedYaml).toBe('nodes: [new]');

    mocks.stepProps.yaml.onYamlChange('nodes: [edited]');
    expect(setDraft).toHaveBeenCalledWith({ pipeline_yaml: 'nodes: [edited]', name: 'x' });

    mocks.stepProps.yaml.onToggleApply();
    expect(mocks.hook.handleToggleField).toHaveBeenCalledWith('pipeline_yaml');
  });

  it.each([
    ['general', 'general-step'],
    ['user-interaction', 'interaction-step'],
    ['tools-skills', 'tools-step'],
    ['summary', 'summary-step'],
  ])('renders the %s step', (stepKey, testId) => {
    renderModal();
    renderStep(stepKey);

    expect(screen.getByTestId(testId)).toBeInTheDocument();
  });

  it('renders nothing for an unknown step', () => {
    renderModal();

    expect(mocks.modalProps.renderStep('unknown', {}, vi.fn(), vi.fn())).toBeNull();
  });

  it('shows the version dialog only after Save as Version was chosen', () => {
    renderModal();
    expect(screen.queryByTestId('version-modal')).not.toBeInTheDocument();

    cleanup();
    mocks.hook = { ...baseHook(), showVersionModal: true, versionName: 'v2' };
    renderModal();

    expect(screen.getByTestId('version-modal')).toHaveTextContent('Save as New Version');
    fireEvent.click(screen.getByTestId('ai-edit-pipeline-save-version-button'));
    expect(mocks.hook.handleConfirmSaveAsVersion).toHaveBeenCalled();
  });

  it('keeps Save Version disabled for a blank name and while saving', () => {
    mocks.hook = { ...baseHook(), showVersionModal: true, versionName: '   ' };
    renderModal();
    expect(screen.getByTestId('ai-edit-pipeline-save-version-button')).toBeDisabled();

    cleanup();
    mocks.hook = { ...baseHook(), showVersionModal: true, versionName: 'v2', isSavingAsVersion: true };
    renderModal();
    expect(screen.getByTestId('ai-edit-pipeline-save-version-button')).toBeDisabled();
  });
});
