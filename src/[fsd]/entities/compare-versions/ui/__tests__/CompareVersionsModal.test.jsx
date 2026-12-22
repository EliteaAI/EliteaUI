// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import ToastProvider from '@/[fsd]/shared/ui/toast/ToastProvider';
import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

// The steps are covered by their own tests; here each one only reports what it received
vi.mock('../steps', () => {
  const stub = name => {
    const StepStub = props => (
      <div
        data-testid={`stub-${name}`}
        data-empty-text={props.emptyText ?? ''}
        data-always-show-starters={String(Boolean(props.alwaysShowStarters))}
        data-instructions-required={String(Boolean(props.instructionsRequired))}
        data-left-read-only={String(Boolean(props.leftReadOnly))}
        data-right-read-only={String(Boolean(props.rightReadOnly))}
        data-skills-editable={String(Boolean(props.skillsEditable))}
        data-compare-skill-versions={String(props.compareSkillVersions)}
        data-nested-rows={props.nestedRows ? String(props.nestedRows.length) : ''}
        data-header-save={props.leftHeaderSave ? String(props.leftHeaderSave.isDirty) : ''}
        data-header-save-reason={props.leftHeaderSave?.disabledReason ?? ''}
        data-yaml-error={props.leftYamlValidation?.message ?? ''}
      >
        {props.leftHeaderSave && (
          <button
            type="button"
            onClick={props.leftHeaderSave.onSave}
          >
            header-save-left
          </button>
        )}
        <button
          type="button"
          onClick={() => props.onLeftEdit?.('instructions', '  ')}
        >
          blank-instructions
        </button>
        <button
          type="button"
          onClick={() => props.onLeftEdit?.('conversation_starters', ['Hi', '  '])}
        >
          edit-starters
        </button>
        <button
          type="button"
          onClick={() => props.onLeftEdit?.('file:scripts/fill.py', 'print(2)')}
        >
          edit-file
        </button>
        <button
          type="button"
          onClick={() =>
            props.onLeftEdit?.('skill-content:1', {
              instructions: 'changed',
              saved: { instructions: 'original' },
            })
          }
        >
          edit-shared-skill
        </button>
        <button
          type="button"
          onClick={() => props.onLeftEdit?.('instructions', props.leftData?.instructions)}
        >
          revert-instructions
        </button>
        <button
          type="button"
          onClick={() => props.onLeftEdit?.('instructions', 'edited')}
        >
          {`edit-${name}`}
        </button>
        <button
          type="button"
          onClick={() => props.onRightEdit?.('instructions', 'right edit')}
        >
          edit-right
        </button>
        <button
          type="button"
          onClick={() => props.onRightEdit?.('instructions', props.rightData?.instructions)}
        >
          revert-right
        </button>
        {props.onOpenSchedule && (
          <button
            type="button"
            onClick={() => props.onOpenSchedule(77, 2)}
          >
            open-schedule
          </button>
        )}
      </div>
    );
    StepStub.displayName = `StepStub(${name})`;
    return StepStub;
  };
  return {
    CompareInstructionsStep: stub('instructions'),
    CompareNestedAgentsStep: stub('sub-agents'),
    ComparePipelineYamlStep: stub('pipeline-yaml'),
    CompareRunSettingsSchedulesStep: stub('run-settings-schedules'),
    CompareRunSettingsStep: stub('run-settings'),
    CompareToolsSkillsStep: stub('tools'),
    CompareUserInteractionStep: stub('user-interaction'),
  };
});
vi.mock('../CompareVersionSelector', () => ({ default: () => <div data-testid="selector" /> }));
vi.mock('../ComparePublicVersionSelector', () => ({
  default: props => (
    <div
      data-testid="public-selector"
      data-left={String(props.leftVersionId)}
      data-right={String(props.rightVersionId)}
      data-loading={String(props.isLoading)}
      data-error={props.loadError}
      data-count={String(props.publicVersions.length)}
    >
      <button
        type="button"
        onClick={() => props.onLeftVersionChange(1)}
      >
        pick-local-1
      </button>
      <button
        type="button"
        onClick={() => props.onRightVersionChange(501)}
      >
        pick-public-501
      </button>
    </div>
  ),
}));
vi.mock('@/[fsd]/entities/version', () => ({ buildVersionOption: vi.fn(), formatVersionMeta: vi.fn() }));

const { default: CompareVersionsModal } = await import('../CompareVersionsModal');

const theme = createTheme({ palette: darkPalette });
const VERSIONS = [
  { id: 1, name: 'base', created_at: '2026-01-01' },
  { id: 2, name: 'v2', created_at: '2026-02-01' },
];
const loaded = {
  leftData: { instructions: 'a: 1\n' },
  rightData: { instructions: 'a: 2\n' },
  leftVersionMeta: VERSIONS[0],
  rightVersionMeta: VERSIONS[1],
};

const renderModal = props =>
  render(
    <ThemeProvider theme={theme}>
      <ToastProvider>
        <CompareVersionsModal
          open
          onClose={vi.fn()}
          entityType="pipeline"
          leftVersionId={1}
          versions={VERSIONS}
          onLoadVersions={vi.fn().mockResolvedValue(loaded)}
          {...props}
        />
      </ToastProvider>
    </ThemeProvider>,
  );

const openWizard = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Compare' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument());
};

const stepLabels = () =>
  screen.getAllByRole('button', { name: /^Step \d+:/ }).map(button => button.getAttribute('aria-label'));

describe('CompareVersionsModal', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('shows the 4 pipeline steps in order, starting with the YAML', async () => {
    renderModal();
    await openWizard();
    expect(stepLabels()).toEqual([
      'Step 1: Pipeline YAML',
      'Step 2: User Interaction',
      'Step 3: Tools',
      'Step 4: Run settings & Schedules',
    ]);
    expect(screen.getByTestId('stub-pipeline-yaml')).toBeVisible();
  });

  it('keeps the agent and skill steps unchanged', async () => {
    renderModal({ entityType: 'agent' });
    await openWizard();
    expect(stepLabels()).toEqual([
      'Step 1: Instructions',
      'Step 2: User Interaction',
      'Step 3: Tools & Skills',
    ]);
    cleanup();

    renderModal({ entityType: 'skill' });
    await openWizard();
    expect(stepLabels()).toEqual(['Step 1: Instructions', 'Step 2: Run settings']);
  });

  describe('for a skill', () => {
    const withFiles = {
      ...loaded,
      leftData: { instructions: 'left', files: [] },
      rightData: { instructions: 'right', files: [{ path: 'scripts/fill.py' }] },
    };
    const renderSkill = props =>
      renderModal({
        entityType: 'skill',
        onLoadVersions: vi.fn().mockResolvedValue(withFiles),
        renderFilesStep: stepProps => (
          <div
            data-testid="files-step"
            data-header-save={String(Boolean(stepProps.leftHeaderSave && stepProps.rightHeaderSave))}
          />
        ),
        ...props,
      });

    it('puts Files second when either version has files', async () => {
      renderSkill();
      await openWizard();
      expect(stepLabels()).toEqual(['Step 1: Instructions', 'Step 2: Files', 'Step 3: Run settings']);
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      expect(screen.getByTestId('files-step')).toHaveAttribute('data-header-save', 'true');
    });

    it('offers Select versions on the left and only the step buttons on the right', async () => {
      renderSkill();
      await openWizard();
      const stepButtons = () =>
        ['Previous', 'Next', 'Finish'].filter(name => screen.queryByRole('button', { name }));
      expect(screen.queryByRole('button', { name: 'Change versions' })).not.toBeInTheDocument();
      expect(screen.getByTestId('compare-select-versions')).toHaveTextContent('Select versions');
      expect(stepButtons()).toEqual(['Next']);
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      expect(stepButtons()).toEqual(['Previous', 'Next']);
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      expect(stepButtons()).toEqual(['Previous', 'Finish']);
    });

    it('still asks before Select versions discards edits', async () => {
      renderSkill();
      await openWizard();
      fireEvent.click(screen.getByRole('button', { name: 'edit-instructions' }));
      fireEvent.click(screen.getByTestId('compare-select-versions'));
      expect(screen.getByText('Discard unsaved changes?')).toBeInTheDocument();
    });

    it('saves every unsaved edit of a version with the Save of its header', async () => {
      const onSaveLeft = vi.fn();
      renderSkill({ onSaveLeft });
      await openWizard();
      expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-header-save', 'false');
      fireEvent.click(screen.getByRole('button', { name: 'edit-instructions' }));
      fireEvent.click(screen.getByRole('button', { name: 'edit-file' }));
      expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-header-save', 'true');
      fireEvent.click(screen.getByRole('button', { name: 'header-save-left' }));
      expect(onSaveLeft).toHaveBeenCalledWith(
        expect.objectContaining({
          fieldPayload: { instructions: 'edited', 'file:scripts/fill.py': 'print(2)' },
          versionId: 1,
        }),
      );
    });

    it('keeps the header Save disabled once an edit is reverted to the saved text', async () => {
      renderSkill();
      await openWizard();
      fireEvent.click(screen.getByRole('button', { name: 'edit-instructions' }));
      expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-header-save', 'true');
      fireEvent.click(screen.getByRole('button', { name: 'revert-instructions' }));
      expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-header-save', 'false');
    });

    it('does not ask to discard when every edit was reverted to the saved text', async () => {
      renderSkill();
      await openWizard();
      fireEvent.click(screen.getByRole('button', { name: 'edit-instructions' }));
      fireEvent.click(screen.getByRole('button', { name: 'revert-instructions' }));
      fireEvent.click(screen.getByTestId('compare-select-versions'));
      expect(screen.queryByText('Discard unsaved changes?')).not.toBeInTheDocument();
    });

    it('blocks Save with a reason while the instructions are blank', async () => {
      renderSkill();
      await openWizard();
      expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-header-save-reason', '');
      fireEvent.click(screen.getByRole('button', { name: 'blank-instructions' }));
      expect(screen.getByTestId('stub-instructions')).toHaveAttribute(
        'data-header-save-reason',
        'Instructions cannot be empty.',
      );
    });
  });

  it('gives every editable agent step one header Save per side', async () => {
    renderModal({ entityType: 'agent' });
    await openWizard();
    expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-header-save', 'false');
    fireEvent.click(screen.getByTestId('compare-step-user-interaction'));
    expect(screen.getByTestId('stub-user-interaction')).toHaveAttribute('data-header-save', 'false');
    fireEvent.click(screen.getByTestId('compare-step-tools-skills'));
    expect(screen.getByTestId('stub-tools')).toHaveAttribute('data-header-save', '');
  });

  it('saves all left edits from the last step without touching the right version', async () => {
    const onSaveLeft = vi.fn();
    const onSaveRight = vi.fn();
    renderModal({ entityType: 'agent', onSaveLeft, onSaveRight });
    await openWizard();
    fireEvent.click(screen.getByText('edit-instructions'));
    fireEvent.click(screen.getByTestId('compare-step-user-interaction'));
    fireEvent.click(screen.getByText('edit-starters'));
    fireEvent.click(screen.getByTestId('compare-step-tools-skills'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSaveLeft).toHaveBeenCalledWith(
      expect.objectContaining({
        versionId: 1,
        fieldPayload: { instructions: 'edited', conversation_starters: ['Hi'] },
      }),
    );
    expect(onSaveRight).not.toHaveBeenCalled();
  });

  it('creates a new version from the left edits and rejects duplicate names', async () => {
    const onSaveAsVersion = vi.fn().mockResolvedValue({ created: true, complete: true });
    const onClose = vi.fn();
    renderModal({ entityType: 'skill', onSaveAsVersion, onClose });
    await openWizard();
    fireEvent.click(screen.getByText('edit-instructions'));
    fireEvent.click(screen.getByText('edit-file'));
    fireEvent.click(screen.getByTestId('compare-step-run-settings'));
    fireEvent.click(screen.getByRole('button', { name: 'Save as Version' }));
    fireEvent.change(screen.getByTestId('compare-new-version-name'), { target: { value: 'v2' } });
    expect(screen.getByText('A version with that name already exists.')).toBeVisible();
    fireEvent.change(screen.getByTestId('compare-new-version-name'), { target: { value: ' new ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(onSaveAsVersion).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'new',
          versionId: 1,
          edits: { instructions: 'edited', 'file:scripts/fill.py': 'print(2)' },
        }),
      ),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Discard unsaved changes?')).not.toBeInTheDocument();
  });

  it('asks before discarding right-side edits after creating the left version', async () => {
    const onClose = vi.fn();
    renderModal({
      entityType: 'agent',
      onClose,
      onSaveAsVersion: vi.fn().mockResolvedValue({ created: true, complete: true }),
    });
    await openWizard();
    fireEvent.click(screen.getByText('edit-instructions'));
    fireEvent.click(screen.getByText('edit-right'));
    fireEvent.click(screen.getByTestId('compare-step-tools-skills'));
    fireEvent.click(screen.getByRole('button', { name: 'Save as Version' }));
    fireEvent.change(screen.getByTestId('compare-new-version-name'), { target: { value: 'new' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Discard unsaved changes?')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Finish' }));
    expect(await screen.findByText('Discard unsaved changes?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    fireEvent.click(await screen.findByRole('button', { name: 'revert-right' }));
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps unsaved edits and the comparison open after a partial creation', async () => {
    const onClose = vi.fn();
    renderModal({
      entityType: 'agent',
      onClose,
      onSaveAsVersion: vi.fn().mockResolvedValue({ created: true, complete: false }),
    });
    await openWizard();
    fireEvent.click(screen.getByText('edit-instructions'));
    fireEvent.click(screen.getByTestId('compare-step-tools-skills'));
    fireEvent.click(screen.getByRole('button', { name: 'Save as Version' }));
    fireEvent.change(screen.getByTestId('compare-new-version-name'), { target: { value: 'new' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByTestId('compare-new-version-name')).not.toBeInTheDocument());
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(screen.getByText('Discard unsaved changes?')).toBeInTheDocument();
  });

  it('keeps the naming dialog open when version creation fails', async () => {
    const onClose = vi.fn();
    renderModal({ entityType: 'agent', onClose, onSaveAsVersion: vi.fn().mockResolvedValue(false) });
    await openWizard();
    fireEvent.click(screen.getByText('edit-instructions'));
    fireEvent.click(screen.getByTestId('compare-step-tools-skills'));
    fireEvent.click(screen.getByRole('button', { name: 'Save as Version' }));
    fireEvent.change(screen.getByTestId('compare-new-version-name'), { target: { value: 'new' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
    expect(screen.getByTestId('compare-new-version-name')).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('blocks creating a version while shared skill content is edited', async () => {
    renderModal({ entityType: 'agent', onSaveAsVersion: vi.fn() });
    await openWizard();
    fireEvent.click(screen.getByText('edit-shared-skill'));
    fireEvent.click(screen.getByTestId('compare-step-tools-skills'));
    expect(screen.getByRole('button', { name: 'Save as Version' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('blocks both footer saves when the pipeline editor has unsaved changes', async () => {
    renderModal({ isEditorDirty: true, onSaveAsVersion: vi.fn() });
    await openWizard();
    fireEvent.click(screen.getByTestId('compare-step-run-settings-schedules'));
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save as Version' })).toBeDisabled();
  });

  it('gives every editable pipeline step one header Save per side', async () => {
    renderModal();
    await openWizard();
    expect(screen.getByTestId('stub-pipeline-yaml')).toHaveAttribute('data-header-save', 'false');
    fireEvent.click(screen.getByTestId('compare-step-user-interaction'));
    expect(screen.getByTestId('stub-user-interaction')).toHaveAttribute('data-header-save', 'false');
    fireEvent.click(screen.getByTestId('compare-step-tools'));
    expect(screen.getByTestId('stub-tools')).toHaveAttribute('data-header-save', '');
  });

  it('saves every unsaved edit of an agent version, without empty chat starters', async () => {
    const onSaveLeft = vi.fn();
    renderModal({ entityType: 'agent', onSaveLeft });
    await openWizard();
    fireEvent.click(screen.getByRole('button', { name: 'edit-instructions' }));
    fireEvent.click(screen.getByTestId('compare-step-user-interaction'));
    fireEvent.click(screen.getByRole('button', { name: 'edit-starters' }));
    expect(screen.getByTestId('stub-user-interaction')).toHaveAttribute('data-header-save', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'header-save-left' }));
    expect(onSaveLeft).toHaveBeenCalledWith(
      expect.objectContaining({
        fieldPayload: { instructions: 'edited', conversation_starters: ['Hi'] },
        versionId: 1,
      }),
    );
  });

  it('lets an agent save blank instructions', async () => {
    renderModal({ entityType: 'agent' });
    await openWizard();
    fireEvent.click(screen.getByRole('button', { name: 'blank-instructions' }));
    expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-header-save-reason', '');
  });

  it('blocks the pipeline header Save on every step while the YAML is invalid', async () => {
    renderModal();
    await openWizard();
    fireEvent.click(screen.getByRole('button', { name: 'blank-instructions' }));
    expect(screen.getByTestId('stub-pipeline-yaml')).toHaveAttribute(
      'data-header-save-reason',
      'Fix the errors in the Pipeline YAML to save.',
    );
    expect(screen.getByTestId('stub-pipeline-yaml')).toHaveAttribute(
      'data-yaml-error',
      'YAML is empty. A pipeline needs at least `nodes`.',
    );
    fireEvent.click(screen.getByTestId('compare-step-user-interaction'));
    expect(screen.getByTestId('stub-user-interaction')).toHaveAttribute(
      'data-header-save-reason',
      'Fix the errors in the Pipeline YAML to save.',
    );
  });

  it('does not block the pipeline header Save over a stored invalid YAML that was only reverted', async () => {
    const onSaveLeft = vi.fn();
    renderModal({
      onSaveLeft,
      onLoadVersions: vi.fn().mockResolvedValue({ ...loaded, leftData: { instructions: '  ' } }),
    });
    await openWizard();
    fireEvent.click(screen.getByRole('button', { name: 'blank-instructions' }));
    fireEvent.click(screen.getByRole('button', { name: 'edit-starters' }));
    expect(screen.getByTestId('stub-pipeline-yaml')).toHaveAttribute('data-header-save', 'true');
    expect(screen.getByTestId('stub-pipeline-yaml')).toHaveAttribute('data-header-save-reason', '');
    fireEvent.click(screen.getByRole('button', { name: 'header-save-left' }));
    expect(onSaveLeft).toHaveBeenCalledWith(
      expect.objectContaining({ fieldPayload: { instructions: '  ', conversation_starters: ['Hi'] } }),
    );
  });

  it('gives the pipeline Tools step its own empty text', async () => {
    renderModal();
    await openWizard();
    fireEvent.click(screen.getByTestId('compare-step-tools'));
    expect(screen.getByTestId('stub-tools')).toHaveAttribute(
      'data-empty-text',
      'No toolkits, MCPs, agents or pipelines attached',
    );
  });

  it('warns about unsaved editor changes and blocks saving the open version', async () => {
    renderModal({ isEditorDirty: true });
    expect(screen.getByTestId('compare-editor-dirty-banner')).toHaveTextContent(
      'You have unsaved changes in the editor. Compare uses the saved versions.',
    );
    await openWizard();
    expect(screen.getByTestId('stub-pipeline-yaml')).toHaveAttribute(
      'data-header-save-reason',
      'Save or discard your changes in the editor first.',
    );
  });

  it('shows no banner and allows saving when the editor is clean', async () => {
    renderModal();
    expect(screen.queryByTestId('compare-editor-dirty-banner')).not.toBeInTheDocument();
    await openWizard();
    expect(screen.getByTestId('stub-pipeline-yaml')).toHaveAttribute('data-header-save-reason', '');
  });

  it('keeps the YAML step mounted while another step shows', async () => {
    renderModal();
    await openWizard();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByTestId('stub-user-interaction')).toBeVisible();
    expect(screen.getByTestId('stub-pipeline-yaml')).not.toBeVisible();
    expect(screen.getByTestId('stub-pipeline-yaml')).toHaveAttribute('data-header-save', '');
    expect(screen.getAllByRole('button', { name: 'header-save-left' })).toHaveLength(1);
  });

  it('shows the load error and stays on the selection', async () => {
    renderModal({ onLoadVersions: vi.fn().mockRejectedValue(new Error('boom')) });
    fireEvent.click(screen.getByRole('button', { name: 'Compare' }));
    expect(await screen.findByText('Failed to load version details. Please try again.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
  });

  it.each([
    ['Esc', () => fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })],
    ['the close icon', () => fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0])],
    ['Change versions', () => fireEvent.click(screen.getByRole('button', { name: 'Select versions' }))],
  ])('asks before discarding edits on %s', async (_, act) => {
    const onClose = vi.fn();
    renderModal({ onClose });
    await openWizard();
    fireEvent.click(screen.getByText('edit-pipeline-yaml'));
    act();
    expect(await screen.findByText('Discard unsaved changes?')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    await waitFor(() => expect(screen.queryByText('Discard unsaved changes?')).not.toBeInTheDocument());
  });

  it('opens a schedule directly without edits, and after the confirm with edits', async () => {
    const onClose = vi.fn();
    const onOpenSchedule = vi.fn();
    renderModal({ onClose, onOpenSchedule });
    await openWizard();
    fireEvent.click(screen.getByTestId('compare-step-run-settings-schedules'));
    fireEvent.click(screen.getByText('open-schedule'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenSchedule).toHaveBeenCalledWith(77, 2);
    cleanup();
    vi.clearAllMocks();

    renderModal({ onClose, onOpenSchedule });
    await openWizard();
    fireEvent.click(screen.getByText('edit-pipeline-yaml'));
    fireEvent.click(screen.getByTestId('compare-step-run-settings-schedules'));
    fireEvent.click(screen.getByText('open-schedule'));
    expect(await screen.findByText('Discard unsaved changes?')).toBeInTheDocument();
    expect(onOpenSchedule).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Discard and continue' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenSchedule).toHaveBeenCalledWith(77, 2);
  });

  it('asks for the Chat Starters block only for a pipeline, not for an agent', async () => {
    renderModal();
    await openWizard();
    fireEvent.click(screen.getByTestId('compare-step-user-interaction'));
    expect(screen.getByTestId('stub-user-interaction')).toHaveAttribute('data-always-show-starters', 'true');
    cleanup();

    renderModal({ entityType: 'agent' });
    await openWizard();
    fireEvent.click(screen.getByTestId('compare-step-user-interaction'));
    expect(screen.getByTestId('stub-user-interaction')).toHaveAttribute('data-always-show-starters', 'false');
  });
});

describe('CompareVersionsModal comparing with a public version', () => {
  const PUBLIC_VERSIONS = [
    { id: 501, name: 'v1', created_at: '2026-03-01' },
    { id: 502, name: 'v2', created_at: '2026-04-01' },
  ];
  const publicLoaded = {
    leftData: { instructions: 'mine' },
    rightData: { instructions: 'theirs' },
    leftVersionMeta: VERSIONS[1],
    rightVersionMeta: PUBLIC_VERSIONS[1],
    nestedRows: [],
  };

  const renderPublic = props =>
    renderModal({
      entityType: 'agent',
      mode: 'public',
      leftVersionId: 2,
      publicVersions: PUBLIC_VERSIONS,
      onLoadVersions: vi.fn().mockResolvedValue(publicLoaded),
      ...props,
    });

  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('is titled for the public comparison and uses the public selector', () => {
    renderPublic();
    expect(screen.getByText('Compare with public version')).toBeInTheDocument();
    expect(screen.getByTestId('public-selector')).toBeInTheDocument();
    expect(screen.queryByTestId('selector')).not.toBeInTheDocument();
  });

  it('keeps the normal title and selector for two versions of the agent', () => {
    renderModal({ entityType: 'agent' });
    expect(screen.getByText('Compare versions')).toBeInTheDocument();
    expect(screen.getByTestId('selector')).toBeInTheDocument();
    expect(screen.queryByTestId('public-selector')).not.toBeInTheDocument();
  });

  it('starts from the open version and the newest public version', async () => {
    renderPublic();
    await waitFor(() => expect(screen.getByTestId('public-selector')).toHaveAttribute('data-right', '502'));
    expect(screen.getByTestId('public-selector')).toHaveAttribute('data-left', '2');
  });

  it('waits for the public versions to arrive before choosing one', async () => {
    const view = renderPublic({ publicVersions: [], isLoadingPublicVersions: true });
    expect(screen.getByTestId('public-selector')).toHaveAttribute('data-right', 'null');
    expect(screen.getByRole('button', { name: 'Compare' })).toBeDisabled();
    view.unmount();
    renderPublic();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Compare' })).toBeEnabled());
  });

  it('passes the loading and error state of the public versions to the selector', () => {
    renderPublic({
      isLoadingPublicVersions: true,
      publicLoadError: 'The public versions could not be loaded.',
    });
    expect(screen.getByTestId('public-selector')).toHaveAttribute('data-loading', 'true');
    expect(screen.getByTestId('public-selector')).toHaveAttribute(
      'data-error',
      'The public versions could not be loaded.',
    );
  });

  it('compares the version of the agent the user picks with the public version they pick', async () => {
    const onLoadVersions = vi.fn().mockResolvedValue(publicLoaded);
    renderPublic({ onLoadVersions });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Compare' })).toBeEnabled());
    fireEvent.click(screen.getByText('pick-local-1'));
    fireEvent.click(screen.getByText('pick-public-501'));
    fireEvent.click(screen.getByRole('button', { name: 'Compare' }));
    await waitFor(() => expect(onLoadVersions).toHaveBeenCalledWith(1, 501));
  });

  it('cannot compare until both versions are chosen', async () => {
    renderPublic({ publicVersions: [] });
    expect(screen.getByRole('button', { name: 'Compare' })).toBeDisabled();
  });

  it('shows the same agent steps as comparing two versions', async () => {
    renderPublic();
    await openWizard();
    expect(stepLabels()).toEqual([
      'Step 1: Instructions',
      'Step 2: User Interaction',
      'Step 3: Tools & Skills',
    ]);
  });

  it('adds a Sub-agents step when either version has sub-agents', async () => {
    renderPublic({
      onLoadVersions: vi.fn().mockResolvedValue({ ...publicLoaded, nestedRows: [{ key: 'agent:Helper' }] }),
    });
    await openWizard();
    expect(stepLabels()).toEqual([
      'Step 1: Instructions',
      'Step 2: User Interaction',
      'Step 3: Tools & Skills',
      'Step 4: Sub-agents',
    ]);
    fireEvent.click(screen.getByTestId('compare-step-sub-agents'));
    expect(screen.getByTestId('stub-sub-agents')).toHaveAttribute('data-nested-rows', '1');
  });

  it('makes your version editable and the public one read only', async () => {
    renderPublic();
    await openWizard();
    expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-left-read-only', 'false');
    expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-right-read-only', 'true');
    // Your own version has a header Save; the public one never does
    expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-header-save', 'false');
    fireEvent.click(screen.getByTestId('compare-step-user-interaction'));
    expect(screen.getByTestId('stub-user-interaction')).toHaveAttribute('data-left-read-only', 'false');
    expect(screen.getByTestId('stub-user-interaction')).toHaveAttribute('data-right-read-only', 'true');
    expect(screen.getByTestId('stub-user-interaction')).toHaveAttribute('data-header-save', 'false');
  });

  it('blocks saving your version with empty instructions', async () => {
    renderPublic();
    await openWizard();
    expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-header-save-reason', '');
    fireEvent.click(screen.getByRole('button', { name: 'blank-instructions' }));
    expect(screen.getByTestId('stub-instructions')).toHaveAttribute(
      'data-header-save-reason',
      'Instructions cannot be empty.',
    );
  });

  it('saves edits to the chosen local version and can create a version from it', async () => {
    const onSaveLeft = vi.fn();
    const onSaveAsVersion = vi.fn().mockResolvedValue({ created: true, complete: true });
    const onClose = vi.fn();
    renderPublic({ onSaveLeft, onSaveAsVersion, onClose });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Compare' })).toBeEnabled());
    fireEvent.click(screen.getByText('pick-local-1'));
    await openWizard();
    fireEvent.click(screen.getByText('edit-instructions'));
    fireEvent.click(screen.getByTestId('compare-step-tools-skills'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSaveLeft).toHaveBeenCalledWith(
      expect.objectContaining({ versionId: 1, fieldPayload: { instructions: 'edited' } }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save as Version' }));
    fireEvent.change(screen.getByTestId('compare-new-version-name'), { target: { value: 'new version' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(onSaveAsVersion).toHaveBeenCalledWith(
        expect.objectContaining({ versionId: 1, name: 'new version', edits: { instructions: 'edited' } }),
      ),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('makes both sides read only, without a Save, for a user who cannot edit the agent', async () => {
    renderPublic({ canEditLeft: false, onSaveAsVersion: vi.fn() });
    await openWizard();
    expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-left-read-only', 'true');
    expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-right-read-only', 'true');
    expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-header-save', '');
    fireEvent.click(screen.getByTestId('compare-step-tools-skills'));
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save as Version' })).not.toBeInTheDocument();
  });

  it('blocks the header Save while the editor has unsaved changes', async () => {
    renderPublic({ isEditorDirty: true });
    await openWizard();
    expect(screen.getByTestId('stub-instructions')).toHaveAttribute(
      'data-header-save-reason',
      'Save or discard your changes in the editor first.',
    );
  });

  it('asks before closing with an unsaved edit', async () => {
    const onClose = vi.fn();
    renderPublic({ onClose });
    await openWizard();
    fireEvent.click(screen.getByText('edit-instructions'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0]);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Discard unsaved changes?')).toBeInTheDocument();
  });

  it('adds a Sub-agents step to the two version comparison of an agent, only when there are sub-agents', async () => {
    renderModal({
      entityType: 'agent',
      onLoadVersions: vi.fn().mockResolvedValue({ ...loaded, nestedRows: [{ key: 'agent:Helper' }] }),
    });
    await openWizard();
    expect(stepLabels()).toEqual([
      'Step 1: Instructions',
      'Step 2: User Interaction',
      'Step 3: Tools & Skills',
      'Step 4: Sub-agents',
    ]);
    fireEvent.click(screen.getByTestId('compare-step-sub-agents'));
    expect(screen.getByTestId('stub-sub-agents')).toHaveAttribute('data-nested-rows', '1');
    cleanup();

    renderModal({ entityType: 'agent' });
    await openWizard();
    expect(stepLabels()).toEqual([
      'Step 1: Instructions',
      'Step 2: User Interaction',
      'Step 3: Tools & Skills',
    ]);
  });

  it('keeps the two version comparison editable', async () => {
    renderModal({ entityType: 'agent' });
    await openWizard();
    expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-left-read-only', 'false');
    expect(screen.getByTestId('stub-instructions')).toHaveAttribute('data-right-read-only', 'false');
  });

  it('lets the skills of your own version be changed when comparing with a public version', async () => {
    renderPublic();
    await openWizard();
    fireEvent.click(screen.getByTestId('compare-step-tools-skills'));
    expect(screen.getByTestId('stub-tools')).toHaveAttribute('data-skills-editable', 'true');
    expect(screen.getByTestId('stub-tools')).toHaveAttribute('data-compare-skill-versions', 'false');
  });

  it('shows the tools step without a note under the right column', async () => {
    renderModal({ entityType: 'agent' });
    await openWizard();
    fireEvent.click(screen.getByTestId('compare-step-tools-skills'));
    expect(screen.getByTestId('stub-tools')).toBeInTheDocument();
    expect(screen.queryByTestId('compare-tools-right-note')).not.toBeInTheDocument();
  });

  it('closes without asking when nothing was edited', async () => {
    const onClose = vi.fn();
    renderPublic({ onClose });
    await openWizard();
    fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0]);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Discard unsaved changes?')).not.toBeInTheDocument();
  });

  it('starts on the first step again after the versions are changed', async () => {
    renderPublic();
    await openWizard();
    fireEvent.click(screen.getByTestId('compare-step-user-interaction'));
    fireEvent.click(screen.getByRole('button', { name: 'Select versions' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Compare' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument());
    expect(screen.getByTestId('stub-instructions')).toBeVisible();
  });
});
