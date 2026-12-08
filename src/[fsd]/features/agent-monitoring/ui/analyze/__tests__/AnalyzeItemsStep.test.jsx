// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import AnalyzeItemsStep from '../AnalyzeItemsStep';

const mocks = vi.hoisted(() => ({ toastSuccess: vi.fn(), toastError: vi.fn(), writeText: vi.fn() }));

vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useToast: () => ({ toastSuccess: mocks.toastSuccess, toastError: mocks.toastError }),
}));
vi.mock('../AnalyzeCitations', () => ({
  default: ({ refs }) => <span data-testid="refs">{refs?.length ?? 0}</span>,
}));

const ADVICE = [
  {
    kind: 'other',
    text: 'Fix the model connection for stub-6675.',
    cited_turns: [{ run_id: 74, case_id: 43 }],
  },
  { kind: 'guardrail', text: 'Allow science questions.', cited_turns: [] },
];
const CASES = [
  { input: 'What colour is the sky?', expected_output: 'Blue', rationale: 'r', cited_turns: [] },
];

const renderStep = props =>
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <AnalyzeItemsStep
        applicationId={7}
        {...props}
      />
    </ThemeProvider>,
  );

describe('AnalyzeItemsStep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(navigator, { clipboard: { writeText: mocks.writeText } });
  });
  afterEach(() => cleanup());

  it('shows advice with its kind and copies its text', async () => {
    mocks.writeText.mockResolvedValue();
    renderStep({ items: ADVICE, advisory: true });
    expect(screen.getAllByTestId('analyze-advisory')).toHaveLength(2);
    expect(screen.getByText('Guardrail')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByTestId('analyze-advisory-copy-0')));
    expect(mocks.writeText).toHaveBeenCalledWith('Fix the model connection for stub-6675.');
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Copied.');
  });

  it('says so when the clipboard refuses', async () => {
    mocks.writeText.mockRejectedValue(new Error('denied'));
    renderStep({ items: ADVICE, advisory: true });
    await act(async () => fireEvent.click(screen.getByTestId('analyze-advisory-copy-1')));
    expect(mocks.toastError).toHaveBeenCalledWith('Could not copy to the clipboard.');
  });

  it('lets the admin tick a case, and names where it goes', () => {
    const onToggle = vi.fn();
    renderStep({ items: CASES, accepted: [false], onToggle, hasDataset: false });
    expect(screen.getByText(/go into a new "Monitoring cases" dataset/)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('analyze-dataset-case-checkbox-0'));
    expect(onToggle).toHaveBeenCalledWith(0);
    expect(screen.getByText('Expected: Blue')).toBeInTheDocument();
  });
});
