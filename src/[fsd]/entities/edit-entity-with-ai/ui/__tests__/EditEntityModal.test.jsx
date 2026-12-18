// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { useEditEntityLayout } from '../../lib/hooks/useEditEntityLayout.hooks';
import EditEntityModal from '../EditEntityModal';

const mocks = vi.hoisted(() => ({ baseModalProps: null, layoutValue: null }));

vi.mock('@/[fsd]/shared/lib/helpers', () => ({
  AiDraftErrorHelpers: { getAiDraftErrorMessage: error => (error ? 'generation failed' : '') },
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Input: {
    InputBase: ({ value, onChange, onKeyDown, inputProps }) => (
      <textarea
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        data-testid={inputProps['data-testid']}
      />
    ),
  },
  Modal: {
    BaseModal: props => {
      mocks.baseModalProps = props;
      return (
        <div data-testid="base-modal">
          <h1>{props.title}</h1>
          {props.content}
          {props.actions}
          {props.footer}
        </div>
      );
    },
  },
}));
vi.mock('@/[fsd]/shared/ui/button/BaseBtn', () => ({
  default: ({ children, onClick, disabled, ...rest }) => (
    <button
      onClick={onClick}
      disabled={disabled}
      data-testid={rest['data-testid']}
    >
      {children}
    </button>
  ),
  BUTTON_VARIANTS: { secondary: 'secondary', elitea: 'elitea' },
}));
vi.mock('../EditEntityStepIndicator', () => ({
  default: ({ activeStepIndex }) => <span data-testid="step-indicator">{activeStepIndex}</span>,
}));

const STEPS = [
  { key: 'general', label: 'General' },
  { key: 'summary', label: 'Summary' },
];

// the call object an RTK mutation returns: awaited through unwrap(), cancelled through abort()
const mutationCall = result => ({
  unwrap: () => (result instanceof Error ? Promise.reject(result) : Promise.resolve(result)),
  abort: vi.fn(),
});

const buildProps = (overrides = {}) => ({
  open: true,
  onClose: vi.fn(),
  entityLabel: 'agent',
  placeholder: 'Describe it',
  onGenerate: vi.fn(() => mutationCall({ name: 'Draft' })),
  resetGenerate: vi.fn(),
  steps: STEPS,
  renderStep: vi.fn((key, draft) => <span data-testid={`step-${key}`}>{draft.name}</span>),
  onSave: vi.fn().mockResolvedValue(undefined),
  saveLabel: 'Apply',
  promptInputTestId: 'prompt',
  generateButtonTestId: 'generate',
  cancelButtonTestId: 'cancel',
  saveButtonTestId: 'save',
  errorAlertTestId: 'error',
  ...overrides,
});

const renderModal = overrides => {
  const props = buildProps(overrides);
  const view = render(
    <ThemeProvider theme={createTheme({ palette: { border: { lines: '#ccc' } } })}>
      <EditEntityModal {...props} />
    </ThemeProvider>,
  );
  return { props, ...view };
};

const generate = async () => {
  fireEvent.change(screen.getByTestId('prompt'), { target: { value: 'make it' } });
  await act(async () => {
    fireEvent.click(screen.getByTestId('generate'));
  });
  await screen.findByTestId('step-general');
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.baseModalProps = null;
});
afterEach(cleanup);

describe('EditEntityModal', () => {
  it('keeps Generate Draft disabled until a prompt is typed', () => {
    renderModal();
    expect(screen.getByTestId('generate')).toBeDisabled();

    fireEvent.change(screen.getByTestId('prompt'), { target: { value: '  ' } });
    expect(screen.getByTestId('generate')).toBeDisabled();

    fireEvent.change(screen.getByTestId('prompt'), { target: { value: 'make it' } });
    expect(screen.getByTestId('generate')).toBeEnabled();
  });

  it('generates with the prompt and shows the first step with the processed draft', async () => {
    const onDraftGenerated = vi.fn(result => ({ ...result, name: 'Processed' }));
    const { props } = renderModal({ onDraftGenerated });

    await generate();

    expect(props.onGenerate).toHaveBeenCalledWith('make it');
    expect(screen.getByTestId('step-general')).toHaveTextContent('Processed');
  });

  it('generates when Enter is pressed in the prompt, but not with Shift', async () => {
    const { props } = renderModal();
    fireEvent.change(screen.getByTestId('prompt'), { target: { value: 'make it' } });

    fireEvent.keyDown(screen.getByTestId('prompt'), { key: 'Enter', shiftKey: true });
    expect(props.onGenerate).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.keyDown(screen.getByTestId('prompt'), { key: 'Enter' });
    });
    expect(props.onGenerate).toHaveBeenCalledWith('make it');
  });

  it('returns to the prompt with the error when generating fails', async () => {
    renderModal({
      onGenerate: vi.fn(() => mutationCall(new Error('boom'))),
      generateError: { status: 500 },
    });
    fireEvent.change(screen.getByTestId('prompt'), { target: { value: 'make it' } });

    await act(async () => {
      fireEvent.click(screen.getByTestId('generate'));
    });

    expect(screen.getByTestId('prompt')).toHaveValue('make it');
    expect(screen.getByTestId('error')).toHaveTextContent('generation failed');
  });

  it('moves through the steps and shows the save button only on the last one', async () => {
    renderModal();
    await generate();

    expect(screen.queryByTestId('save')).not.toBeInTheDocument();
    expect(screen.queryByText('Previous')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByTestId('step-summary')).toBeInTheDocument();
    expect(screen.getByTestId('save')).toHaveTextContent('Apply');

    fireEvent.click(screen.getByText('Previous'));
    expect(screen.getByTestId('step-general')).toBeInTheDocument();
  });

  it('saves the draft and closes the window', async () => {
    const { props } = renderModal();
    await generate();
    fireEvent.click(screen.getByText('Next'));

    await act(async () => {
      fireEvent.click(screen.getByTestId('save'));
    });

    expect(props.onSave).toHaveBeenCalledWith({ name: 'Draft' });
    expect(props.onClose).toHaveBeenCalled();
  });

  it('keeps the window open when saving returns false', async () => {
    const { props } = renderModal({ onSave: vi.fn().mockResolvedValue(false) });
    await generate();
    fireEvent.click(screen.getByText('Next'));

    await act(async () => {
      fireEvent.click(screen.getByTestId('save'));
    });

    expect(props.onSave).toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('save')).toBeEnabled();
  });

  it('keeps the window open when saving throws', async () => {
    const { props } = renderModal({ onSave: vi.fn().mockRejectedValue(new Error('nope')) });
    await generate();
    fireEvent.click(screen.getByText('Next'));

    await act(async () => {
      fireEvent.click(screen.getByTestId('save'));
    });

    expect(props.onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('save')).toBeEnabled();
  });

  it('hands the draft to Save as Version and leaves closing to the caller', async () => {
    const onSaveAsVersion = vi.fn();
    const { props } = renderModal({ onSaveAsVersion });
    await generate();
    fireEvent.click(screen.getByText('Next'));

    fireEvent.click(screen.getByText('Save as Version'));

    expect(onSaveAsVersion).toHaveBeenCalledWith({ name: 'Draft' });
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('offers no Save as Version without a handler, and disables it on request', async () => {
    renderModal();
    await generate();
    fireEvent.click(screen.getByText('Next'));
    expect(screen.queryByText('Save as Version')).not.toBeInTheDocument();

    cleanup();
    renderModal({ onSaveAsVersion: vi.fn(), saveAsVersionDisabled: true });
    await generate();
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByText('Save as Version')).toBeDisabled();
  });

  it('disables both save buttons while a version is being saved or the draft is invalid', async () => {
    renderModal({ onSaveAsVersion: vi.fn(), isSavingAsVersion: true });
    await generate();
    fireEvent.click(screen.getByText('Next'));

    expect(screen.getByTestId('save')).toBeDisabled();
    expect(screen.getByText('Saving...')).toBeDisabled();
  });

  it('lets a step turn Save off through its validation callback', async () => {
    const renderStep = vi.fn((key, draft, _setDraft, onValidationChange) => (
      <button
        data-testid={`step-${key}`}
        onClick={() => onValidationChange(false)}
      >
        {draft.name}
      </button>
    ));
    renderModal({ renderStep });
    await generate();
    fireEvent.click(screen.getByText('Next'));

    fireEvent.click(screen.getByTestId('step-summary'));

    expect(screen.getByTestId('save')).toBeDisabled();
  });

  it('goes back to the prompt with Refine Prompt and clears the draft', async () => {
    const { props } = renderModal();
    await generate();

    fireEvent.click(screen.getByText('Refine Prompt'));

    expect(props.resetGenerate).toHaveBeenCalled();
    expect(screen.getByTestId('prompt')).toBeInTheDocument();
    expect(screen.queryByTestId('step-general')).not.toBeInTheDocument();
  });

  it('closes through the cancel button and cancels a generation that is still running', async () => {
    const call = { unwrap: () => new Promise(() => {}), abort: vi.fn() };
    const { props } = renderModal({ onGenerate: vi.fn(() => call) });
    fireEvent.change(screen.getByTestId('prompt'), { target: { value: 'make it' } });
    await act(async () => {
      fireEvent.click(screen.getByTestId('generate'));
    });

    act(() => mocks.baseModalProps.onClose());

    expect(call.abort).toHaveBeenCalled();
    expect(props.onClose).toHaveBeenCalled();
    expect(screen.getByTestId('prompt')).toBeInTheDocument();
  });

  describe('without a prompt (skipPrompt)', () => {
    it('generates once as soon as the window opens, without asking for a prompt', async () => {
      const { props } = renderModal({ skipPrompt: true });

      await screen.findByTestId('step-general');

      expect(props.onGenerate).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('Refine Prompt')).not.toBeInTheDocument();
    });

    it('shows a retryable error when generating fails', async () => {
      const onGenerate = vi
        .fn()
        .mockReturnValueOnce(mutationCall(new Error('boom')))
        .mockReturnValueOnce(mutationCall({ name: 'Draft' }));
      renderModal({
        skipPrompt: true,
        onGenerate,
        generateError: { status: 500 },
        retryButtonTestId: 'retry',
      });

      await waitFor(() => expect(screen.getByTestId('error')).toHaveTextContent('generation failed'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('retry'));
      });

      expect(await screen.findByTestId('step-general')).toBeInTheDocument();
      expect(onGenerate).toHaveBeenCalledTimes(2);
    });
  });

  describe('layout and mode', () => {
    it('sizes the window for the one-column layout only on the wizard', async () => {
      renderModal({ layout: 'single' });
      const promptSx = mocks.baseModalProps.sx;

      await generate();

      expect(mocks.baseModalProps.sx).not.toBe(promptSx);
      expect(mocks.baseModalProps.sx({}).width).toBe('50rem !important');
    });

    it('gives the steps the labels and layout of the build mode, unless the caller names its own', async () => {
      const Probe = () => {
        const { currentLabel, suggestedLabel, isBuildMode, isSingleLayout } = useEditEntityLayout();
        return (
          <span data-testid="probe">{`${currentLabel}|${suggestedLabel}|${isBuildMode}|${isSingleLayout}`}</span>
        );
      };
      renderModal({ mode: 'build', layout: 'single', renderStep: () => <Probe /> });
      fireEvent.change(screen.getByTestId('prompt'), { target: { value: 'make it' } });
      await act(async () => {
        fireEvent.click(screen.getByTestId('generate'));
      });

      expect((await screen.findByTestId('probe')).textContent).toBe('YOUR INPUT|SUGGESTED|true|true');

      cleanup();
      renderModal({ currentLabel: 'BEFORE', suggestedLabel: 'AFTER', renderStep: () => <Probe /> });
      fireEvent.change(screen.getByTestId('prompt'), { target: { value: 'make it' } });
      await act(async () => {
        fireEvent.click(screen.getByTestId('generate'));
      });

      expect((await screen.findByTestId('probe')).textContent).toBe('BEFORE|AFTER|false|false');
    });
  });
});
