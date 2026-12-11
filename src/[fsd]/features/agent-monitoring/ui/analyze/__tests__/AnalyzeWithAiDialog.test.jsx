// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import AnalyzeWithAiDialog from '../AnalyzeWithAiDialog';

const mocks = vi.hoisted(() => ({
  analyze: vi.fn(),
  fork: vi.fn(),
  apply: vi.fn(),
  addCase: vi.fn(),
  createDataset: vi.fn(),
  setDefault: vi.fn(),
  runNow: vi.fn(),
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
  useVersionInstructionApplyMutation: () => [mocks.apply],
}));
vi.mock('../../../api/agentMonitoringApi', () => ({
  useAnalyzeMonitoredAgentMutation: () => [mocks.analyze, { error: mocks.generateError, reset: vi.fn() }],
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
    BaseModal: ({
      open,
      onConfirm,
      onClose,
      content,
      confirmButtonTestId,
      cancelButtonTestId,
      confirmButtonText,
    }) =>
      open ? (
        <div data-testid={`modal-${confirmButtonTestId}`}>
          {content}
          <button
            data-testid={confirmButtonTestId}
            onClick={onConfirm}
          >
            {confirmButtonText ?? 'confirm'}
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
vi.mock('../AnalyzeForkCreated', () => ({
  default: ({ versionName, refusal }) => (
    <div>
      <span data-testid="fork-name">{`"${versionName}" is a draft`}</span>
      {refusal && <span data-testid="analyze-evaluate-refusal">{refusal}</span>}
    </div>
  ),
}));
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
    mocks.generateError = undefined;
  });

  // Chat-derived edits start unticked; the step's toggles are not rendered by the mocked step
  const tickFix = async () => {
    await act(async () =>
      mocks.modal.renderStep('instructions', mocks.draft).props.children[0].props.onToggle(0),
    );
  };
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
    await tickFix();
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
    expect(mocks.apply).not.toHaveBeenCalled();
    // The dialog stays on a confirmation that offers to evaluate the new version live
    expect(mocks.onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('modal-analyze-evaluate-fork')).toHaveTextContent(
      '"monitoring-fix" is a draft',
    );
    mocks.runNow.mockImplementation(
      unwrap({ started: true, queued_version_id: 31, counters: { queued: 1 } }),
    );
    await act(async () => fireEvent.click(screen.getByTestId('analyze-evaluate-fork')));
    expect(mocks.runNow).toHaveBeenCalledWith({ projectId: 4, applicationIds: [9], versionId: 31 });
    expect(mocks.toastSuccess).toHaveBeenLastCalledWith(expect.stringMatching(/new version is queued/));
    expect(mocks.onClose).toHaveBeenCalled();
  });

  const forkThenEvaluate = async runNowImpl => {
    mocks.fork.mockImplementation(unwrap({ id: 31, name: 'monitoring-fix' }));
    await renderDialog();
    await tickFix();
    await act(async () => {
      await mocks.modal.onSave(PROPOSAL);
    });
    fireEvent.change(screen.getByTestId('analyze-version-name'), { target: { value: 'monitoring-fix' } });
    await act(async () => fireEvent.click(screen.getByTestId('analyze-version-save')));
    mocks.runNow.mockImplementation(runNowImpl);
    await act(async () => fireEvent.click(screen.getByTestId('analyze-evaluate-fork')));
  };

  it('stays open with Retry when the agent is busy in the running job', async () => {
    await forkThenEvaluate(() => ({
      unwrap: () => Promise.reject({ status: 409, data: { reason: 'agent_busy', job_id: 52 } }),
    }));
    expect(mocks.onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('analyze-evaluate-refusal')).toHaveTextContent(
      'The agent is already being evaluated in job 52. Try again when it finishes.',
    );
    mocks.runNow.mockImplementation(unwrap({ joined: true, queued_version_id: 31, counters: { queued: 1 } }));
    await act(async () => fireEvent.click(screen.getByTestId('analyze-evaluate-retry')));
    expect(mocks.onClose).toHaveBeenCalled();
  });

  it('does not promise a result when the answer did not queue this version', async () => {
    await forkThenEvaluate(
      unwrap({ started: false, joined: false, reason: 'already_in_job', already_in_job: [9] }),
    );
    expect(mocks.onClose).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalledWith(expect.stringMatching(/queued/));
    expect(screen.getByTestId('analyze-evaluate-refusal')).toHaveTextContent(/was not queued/);
  });

  it('shows a refusal other than busy without Retry', async () => {
    await forkThenEvaluate(() => ({
      unwrap: () => Promise.reject({ status: 429, data: { reason: 'daily_limit', retry_after: 3600 } }),
    }));
    expect(screen.getByTestId('analyze-evaluate-refusal')).toHaveTextContent(/daily limit/);
    expect(screen.queryByTestId('analyze-evaluate-retry')).toBeNull();
    expect(mocks.onClose).not.toHaveBeenCalled();
  });

  it('shows one error when the server refuses an in-place save over changed instructions', async () => {
    mocks.apply.mockImplementation(() => ({
      unwrap: () =>
        Promise.reject({ status: 409, data: { error: 'The instructions changed since they were read.' } }),
    }));
    await renderDialog();
    await tickFix();
    fireEvent.click(screen.getByText('in place'));
    await act(async () => {
      await mocks.modal.onSave(PROPOSAL).catch(() => {});
    });
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
    expect(mocks.toastError).toHaveBeenCalledWith(
      'The instructions changed since they were read. Create a new version instead, or analyze again.',
    );
  });

  it("puts cases in a new dataset when the default one is another agent's (404 to this agent)", async () => {
    mocks.apply.mockImplementation(unwrap({}));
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

  it('updates in place only when the admin picks it, as one patch against the analysed hash', async () => {
    mocks.apply.mockImplementation(unwrap({}));
    await renderDialog();
    await tickFix();
    fireEvent.click(screen.getByText('in place'));
    expect(screen.getByTestId('save-label')).toHaveTextContent('Save');
    await act(async () => mocks.modal.onSave(PROPOSAL));
    expect(mocks.fork).not.toHaveBeenCalled();
    expect(mocks.apply).toHaveBeenCalledWith({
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
      },
    });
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
    mocks.apply.mockImplementation(unwrap({}));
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

  it('starts with every chat-derived edit unticked, so nothing is saved until the admin picks one', async () => {
    await renderDialog();
    expect(screen.getByTestId('save-disabled')).toHaveTextContent('true');
    await tickFix();
    expect(screen.getByTestId('save-disabled')).toHaveTextContent('false');
  });

  it('words a rate-limited analysis for the admin', async () => {
    mocks.generateError = {
      status: 429,
      data: { reason: 'rate_limited', retry_after: 240, error: 'rate_limited' },
    };
    render(
      <AnalyzeWithAiDialog
        open
        onClose={mocks.onClose}
        applicationId={9}
        agentName="H-NoSuite"
      />,
    );
    expect(mocks.modal.generateError.data.error).toBe(
      'Too many analyses in this project; try again in 4 min.',
    );
  });
});
