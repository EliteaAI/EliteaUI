// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import AnalyzeAllDialog from '../AnalyzeAllDialog';

const mocks = vi.hoisted(() => ({ analyze: vi.fn(), abort: vi.fn(), inFlight: 0, maxInFlight: 0 }));

vi.mock('../../../api/agentMonitoringApi', () => ({
  useAnalyzeMonitoredAgentMutation: () => [mocks.analyze],
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 4 }));
vi.mock('@/[fsd]/shared/ui', () => ({
  Modal: {
    BaseModal: ({ open, content, ...rest }) =>
      open ? <div data-testid={rest['data-testid']}>{content}</div> : null,
  },
}));

const ROWS = [
  { application_id: 5, agent_name: 'H-Traffic', item_id: 11 },
  { application_id: 7, agent_name: 'H-Broken', item_id: 12 },
  { application_id: 9, agent_name: 'H-NoSuite', item_id: 13 },
  { application_id: 12, agent_name: 'M-Temp2', item_id: null },
];

const dialog = props => (
  <ThemeProvider theme={createTheme({ palette: lightPalette })}>
    <AnalyzeAllDialog
      open
      onClose={vi.fn()}
      rows={ROWS}
      onReview={vi.fn()}
      {...props}
    />
  </ThemeProvider>
);

// Opens the dialog and confirms the batch, as the admin does
const renderAll = props => {
  const utils = render(dialog(props));
  fireEvent.click(screen.getByTestId('analyze-all-start'));
  return utils;
};

describe('AnalyzeAllDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.inFlight = 0;
    mocks.maxInFlight = 0;
    mocks.rateLimit = false;
    mocks.analyze.mockImplementation(({ applicationId }) => ({
      abort: mocks.abort,
      unwrap: async () => {
        mocks.inFlight += 1;
        mocks.maxInFlight = Math.max(mocks.maxInFlight, mocks.inFlight);
        await new Promise(resolve => setTimeout(resolve, 5));
        mocks.inFlight -= 1;
        if (applicationId === 7) throw { data: { error: 'The service is busy.' } };
        if (applicationId === 9 && mocks.rateLimit) {
          throw { status: 429, data: { reason: 'rate_limited', retry_after: 120 } };
        }
        return { diagnosis: `diagnosis ${applicationId}`, findings: [{}, {}] };
      },
    }));
  });
  afterEach(() => cleanup());

  it('analyses each agent with a result, two at a time, and leaves out those without one', async () => {
    renderAll();
    await waitFor(() =>
      expect(screen.getByTestId('analyze-all-progress')).toHaveTextContent('3 of 3 agents analysed.'),
    );
    expect(mocks.analyze).toHaveBeenCalledTimes(3);
    expect(mocks.analyze).not.toHaveBeenCalledWith({ projectId: 4, applicationId: 12 });
    expect(mocks.maxInFlight).toBe(2);
    expect(screen.getByTestId('analyze-all-progress')).toHaveTextContent(
      '1 agent(s) without a monitoring result are left out.',
    );
    expect(screen.getByTestId('analyze-all-row-5')).toHaveTextContent('diagnosis 5');
    expect(screen.getByTestId('analyze-all-row-5')).toHaveTextContent('2 finding(s)');
    expect(screen.getByTestId('analyze-all-row-7')).toHaveAttribute('data-state', 'error');
    expect(screen.getByTestId('analyze-all-row-7')).toHaveTextContent('The service is busy.');
  });

  it('asks before starting, naming how many model calls it makes', () => {
    render(dialog());
    expect(screen.getByTestId('analyze-all-confirm')).toHaveTextContent(
      'This runs 3 AI analyses (one model call each, up to ~90 s, two at a time). Start?',
    );
    expect(mocks.analyze).not.toHaveBeenCalled();
  });

  it('does not start again when the page refreshes its rows', async () => {
    const { rerender } = renderAll();
    rerender(dialog({ rows: ROWS.map(row => ({ ...row })) }));
    rerender(dialog({ rows: [...ROWS, { application_id: 20, agent_name: 'New', item_id: 30 }] }));
    await waitFor(() =>
      expect(screen.getByTestId('analyze-all-progress')).toHaveTextContent('3 of 3 agents analysed.'),
    );
    expect(mocks.analyze).toHaveBeenCalledTimes(3);
    expect(mocks.analyze).not.toHaveBeenCalledWith({ projectId: 4, applicationId: 20 });
  });

  it('aborts the calls in flight when it closes', () => {
    const { unmount } = renderAll();
    expect(mocks.analyze).toHaveBeenCalledTimes(2);
    unmount();
    expect(mocks.abort).toHaveBeenCalledTimes(2);
  });

  it('shows a rate limit on its row and goes on with the others', async () => {
    mocks.rateLimit = true;
    renderAll();
    await waitFor(() =>
      expect(screen.getByTestId('analyze-all-progress')).toHaveTextContent('3 of 3 agents analysed.'),
    );
    expect(screen.getByTestId('analyze-all-row-9')).toHaveTextContent(
      'Too many analyses in this project; try again in 2 min.',
    );
    expect(screen.getByTestId('analyze-all-row-5')).toHaveTextContent('diagnosis 5');
  });

  it("opens an agent's full review", async () => {
    const onReview = vi.fn();
    renderAll({ onReview });
    await waitFor(() => screen.getByTestId('analyze-all-review-9'));
    fireEvent.click(screen.getByTestId('analyze-all-review-9'));
    expect(onReview).toHaveBeenCalledWith(ROWS[2]);
  });
});
