// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import AnalyzeWithAiDialog from '../AnalyzeWithAiDialog';

const mocks = vi.hoisted(() => ({
  analyze: vi.fn(),
  fork: vi.fn(),
  update: vi.fn(),
  addCase: vi.fn(),
  createDataset: vi.fn(),
  setDefault: vi.fn(),
  runNow: vi.fn(),
  versionDetail: { id: 7, name: 'base', instructions: 'You answer in one sentence.', status: 'draft' },
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastWarning: vi.fn(),
  // The modal under test: its latest props (frozen by React) and the draft the wizard holds
  modal: {},
  draft: null,
}));

const unwrap = value => () => ({ unwrap: () => Promise.resolve(value) });

vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  EditEntityModal: props => {
    mocks.modal = props;
    return (
      <div data-testid={props.modalTestId}>
        <span data-testid="save-label">{props.saveLabel}</span>
        <span data-testid="save-disabled">{String(props.saveDisabled)}</span>
        {props.steps.map(step => (
          <section key={step.key}>{props.renderStep(step.key, mocks.draft)}</section>
        ))}
      </div>
    );
  },
}));
vi.mock('@/[fsd]/widgets/evaluation', () => ({
  APPLY_TARGET: { fork: 'fork', inPlace: 'in_place' },
  ApplyTargetChoice: ({ value, onChange, isPublished }) => (
    <div>
      <span data-testid="target">{value}</span>
      <button
        disabled={isPublished}
        onClick={() => onChange('in_place')}
      >
        in place
      </button>
    </div>
  ),
  EnhanceInstructionsStep: ({ agentFixes }) => <div data-testid="instructions-step">{agentFixes.length}</div>,
  applyInstructionPatches: (text, patches) => ({
    text: patches.reduce((acc, patch) => acc.replace(patch.old_text, patch.replacement), text),
    conflictIndex: -1,
  }),
  parseEvalError: (error, fallback) => error?.data?.error ?? fallback,
  toInstructionPatch: fix => ({ old_text: fix.old_text, replacement: fix.replacement, replace_all: false }),
  useAddEvalDatasetCaseMutation: () => [mocks.addCase],
  useCreateEvalDatasetMutation: () => [mocks.createDataset],
  useSetAgentDefaultEvalDatasetMutation: () => [mocks.setDefault],
  useVersionInstructionForkMutation: () => [mocks.fork],
}));
vi.mock('@/api/applications', () => ({
  useGetApplicationVersionDetailQuery: () => ({ data: mocks.versionDetail }),
  useUpdateApplicationVersionMutation: () => [mocks.update],
}));
vi.mock('../../../api/agentMonitoringApi', () => ({
  useAnalyzeMonitoredAgentMutation: () => [mocks.analyze, { error: undefined, reset: vi.fn() }],
  useRunMonitoredAgentsNowMutation: () => [mocks.runNow, { isLoading: false }],
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 4,
  useToast: () => ({
    toastSuccess: mocks.toastSuccess,
    toastError: mocks.toastError,
    toastWarning: mocks.toastWarning,
  }),
}));
vi.mock('@/[fsd]/shared/lib/constants', () => ({
  ModalConstants: { MODAL_VARIANT: { simple: 'simple' }, MODAL_ICON_TYPE: { success: 'success' } },
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Input: {
    InputBase: ({ value, onChange, inputProps }) => (
      <input
        value={value}
        onChange={onChange}
        {...inputProps}
      />
    ),
  },
  Modal: {
    BaseModal: ({ open, onConfirm, onClose, content, confirmButtonTestId, cancelButtonTestId }) =>
      open ? (
        <div data-testid={`modal-${confirmButtonTestId}`}>
          {content}
          <button
            data-testid={confirmButtonTestId}
            onClick={onConfirm}
          >
            confirm
          </button>
          <button
            data-testid={cancelButtonTestId}
            onClick={onClose}
          >
            cancel
          </button>
        </div>
      ) : null,
  },
}));
vi.mock('@/common/constants', async importOriginal => ({
  ...(await importOriginal()),
  CollectionStatus: { Published: 'published' },
}));
vi.mock('../AnalyzeFindingsStep', () => ({ default: () => <div data-testid="findings-step" /> }));
vi.mock('../AnalyzeItemsStep', () => ({
  default: ({ items, onToggle, advisory }) => (
    <div data-testid={advisory ? 'advisory-step' : 'cases-step'}>
      {!advisory &&
        items.map((_, index) => (
          <button
            key={index}
            onClick={() => onToggle(index)}
          >
            {`tick case ${index}`}
          </button>
        ))}
    </div>
  ),
}));

// The H-NoSuite answer shape from a local POST analyze_monitoring (project 4, 2026-12-08)
const PROPOSAL = {
  application_id: 9,
  version_id: 9,
  version_name: 'base',
  version_status: 'draft',
  instructions_sha256: 'a'.repeat(64),
  instructions: 'You are a science helper. Answer in one sentence.',
  default_dataset_id: null,
  diagnosis: 'Passing; two answers scored low on scope.',
  findings: [
    { title: 'Scope unclear', impact: 'medium', rationale: 'r', cited_turns: [{ run_id: 84, case_id: 1 }] },
  ],
  agent_fixes: [
    {
      old_text: 'Answer in one sentence.',
      replacement: 'Answer science questions in one sentence.',
      replace_all: false,
      rationale: 'r',
      cited_turns: [{ run_id: 84, case_id: 1 }],
    },
  ],
  dataset_cases: [{ input: 'What is 2+2?', expected_output: null, rationale: 'r', cited_turns: [] }],
  advisory: [{ kind: 'other', text: 't', cited_turns: [] }],
  coverage: {},
};

const renderDialog = async () => {
  const utils = render(
    <AnalyzeWithAiDialog
      open
      onClose={mocks.onClose}
      applicationId={9}
      agentName="H-NoSuite"
    />,
  );
  // The wizard hands the generated draft back, as EditEntityModal does
  await act(async () => {
    mocks.draft = mocks.modal.onDraftGenerated(PROPOSAL);
  });
  return utils;
};

describe('AnalyzeWithAiDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.onClose = vi.fn();
    mocks.versionDetail = { id: 9, name: 'base', instructions: PROPOSAL.instructions, status: 'draft' };
  });
  afterEach(() => cleanup());

  it('asks for the agent and shows a step per kind of item', async () => {
    await renderDialog();
    mocks.modal.onGenerate();
    expect(mocks.analyze).toHaveBeenCalledWith({ projectId: 4, applicationId: 9 });
    expect(mocks.modal.steps.map(step => step.key)).toEqual([
      'findings',
      'instructions',
      'dataset_cases',
      'advisory',
    ]);
    expect(screen.getByTestId('target')).toHaveTextContent('fork');
  });

  it('forks by default: Save asks for a name and keeps the wizard open, then creates the version', async () => {
    mocks.fork.mockImplementation(unwrap({ id: 31, name: 'monitoring-fix' }));
    await renderDialog();
    expect(screen.getByTestId('save-label')).toHaveTextContent('Save as new version');
    let kept;
    await act(async () => {
      kept = await mocks.modal.onSave(PROPOSAL);
    });
    expect(kept).toBe(false);
    expect(mocks.fork).not.toHaveBeenCalled();
    fireEvent.change(screen.getByTestId('analyze-version-name'), { target: { value: 'monitoring-fix' } });
    await act(async () => fireEvent.click(screen.getByTestId('analyze-version-save')));
    expect(mocks.fork).toHaveBeenCalledWith({
      projectId: 4,
      applicationId: 9,
      versionId: 9,
      body: {
        expected_instructions_sha256: PROPOSAL.instructions_sha256,
        patches: [
          {
            old_text: 'Answer in one sentence.',
            replacement: 'Answer science questions in one sentence.',
            replace_all: false,
          },
        ],
        new_version_name: 'monitoring-fix',
      },
    });
    expect(mocks.update).not.toHaveBeenCalled();
    // The dialog stays on a confirmation that offers to evaluate the new version live
    expect(mocks.onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('modal-analyze-evaluate-fork')).toHaveTextContent(
      '"monitoring-fix" is a draft',
    );
    mocks.runNow.mockImplementation(unwrap({ started: true, counters: { queued: 1 } }));
    await act(async () => fireEvent.click(screen.getByTestId('analyze-evaluate-fork')));
    expect(mocks.runNow).toHaveBeenCalledWith({ projectId: 4, applicationIds: [9], versionId: 31 });
    expect(mocks.toastSuccess).toHaveBeenLastCalledWith(expect.stringMatching(/1 agent\(s\) queued/));
    expect(mocks.onClose).toHaveBeenCalled();
  });

  it('refuses to save in place over instructions changed since the analysis', async () => {
    mocks.versionDetail = { ...mocks.versionDetail, instructions: 'Edited by someone else.' };
    await renderDialog();
    fireEvent.click(screen.getByText('in place'));
    await act(async () => {
      await mocks.modal.onSave(PROPOSAL).catch(() => {});
    });
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith(expect.stringMatching(/changed after the analysis/));
  });

  it("puts cases in a new dataset when the default one is another agent's (404 to this agent)", async () => {
    mocks.update.mockImplementation(unwrap({}));
    mocks.createDataset.mockImplementation(unwrap({ id: 77 }));
    mocks.setDefault.mockImplementation(unwrap({}));
    mocks.addCase
      .mockImplementationOnce(() => ({
        unwrap: () => Promise.reject({ status: 404, data: { error: 'not found' } }),
      }))
      .mockImplementation(unwrap({ id: 2 }));
    await renderDialog();
    await act(async () => {
      mocks.draft = mocks.modal.onDraftGenerated({ ...PROPOSAL, default_dataset_id: 12 });
    });
    fireEvent.click(screen.getByText('in place'));
    fireEvent.click(screen.getByText('tick case 0'));
    await act(async () => mocks.modal.onSave(PROPOSAL));
    expect(mocks.addCase).toHaveBeenNthCalledWith(1, expect.objectContaining({ datasetId: 12, agentId: 9 }));
    expect(mocks.addCase).toHaveBeenNthCalledWith(2, expect.objectContaining({ datasetId: 77, agentId: 9 }));
    expect(mocks.toastSuccess).toHaveBeenLastCalledWith(
      expect.stringMatching(/new "Monitoring cases" dataset/),
    );
  });

  it('never edits an embedded version in place either', async () => {
    await renderDialog();
    await act(async () => {
      mocks.draft = mocks.modal.onDraftGenerated({ ...PROPOSAL, version_status: 'embedded' });
    });
    expect(screen.getByText('in place')).toBeDisabled();
  });

  it('updates in place only when the admin picks it, sending the whole version back', async () => {
    mocks.update.mockImplementation(unwrap({}));
    await renderDialog();
    fireEvent.click(screen.getByText('in place'));
    expect(screen.getByTestId('save-label')).toHaveTextContent('Save');
    await act(async () => mocks.modal.onSave(PROPOSAL));
    expect(mocks.fork).not.toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 9,
        name: 'base',
        projectId: 4,
        applicationId: 9,
        versionId: 9,
        instructions: 'You are a science helper. Answer science questions in one sentence.',
      }),
    );
  });

  it('never edits a published version in place', async () => {
    await renderDialog();
    await act(async () => {
      mocks.draft = mocks.modal.onDraftGenerated({ ...PROPOSAL, version_status: 'published' });
    });
    expect(screen.getByText('in place')).toBeDisabled();
    expect(screen.getByTestId('target')).toHaveTextContent('fork');
  });

  it('creates a "Monitoring cases" default dataset for ticked cases when the agent has none', async () => {
    mocks.createDataset.mockImplementation(unwrap({ id: 55 }));
    mocks.setDefault.mockImplementation(unwrap({}));
    mocks.addCase.mockImplementation(unwrap({ id: 1 }));
    mocks.update.mockImplementation(unwrap({}));
    await renderDialog();
    fireEvent.click(screen.getByText('in place'));
    fireEvent.click(screen.getByText('tick case 0'));
    await act(async () => mocks.modal.onSave(PROPOSAL));
    expect(mocks.createDataset).toHaveBeenCalledWith({
      projectId: 4,
      body: { name: 'Monitoring cases', agent_id: 9, is_shared: false },
    });
    expect(mocks.setDefault).toHaveBeenCalledWith({ projectId: 4, agentId: 9, datasetId: 55 });
    // agentId scopes the write to a dataset this agent owns
    expect(mocks.addCase).toHaveBeenCalledWith({
      projectId: 4,
      datasetId: 55,
      agentId: 9,
      body: { input: 'What is 2+2?' },
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("1 case(s) added to the agent's evaluation dataset.");
  });

  it('saves nothing until something is ticked', async () => {
    await renderDialog();
    // The instruction edit starts ticked; untick it and no case is ticked: nothing to save
    await act(async () => {
      mocks.draft = mocks.modal.onDraftGenerated({ ...PROPOSAL, agent_fixes: [] });
    });
    expect(screen.getByTestId('save-disabled')).toHaveTextContent('true');
  });
});
