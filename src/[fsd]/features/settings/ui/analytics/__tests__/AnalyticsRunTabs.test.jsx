// @vitest-environment jsdom
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import AnalyticsRunComplexity from '../run/AnalyticsRunComplexity';
import AnalyticsRunCosts from '../run/AnalyticsRunCosts';
import AnalyticsRunHealth from '../run/AnalyticsRunHealth';
import AnalyticsRunTools from '../run/AnalyticsRunTools';

vi.mock('recharts', async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, ResponsiveContainer: ({ children }) => <div>{children}</div> };
});

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const LocationProbe = () => <span data-testid="location">{useLocation().search}</span>;

const renderIn = (mode, ui) =>
  render(
    <ThemeProvider theme={createTheme(getDesignTokens(mode))}>
      <MemoryRouter initialEntries={['/run']}>
        <Routes>
          <Route
            path="*"
            element={
              <>
                {ui}
                <LocationProbe />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );

const PAGE = {
  cost: 4,
  tokens: 4000,
  modelCalls: 4,
  toolCalls: 3,
  errors: 2,
  costParts: [
    { key: 'input', value: 3 },
    { key: 'output', value: 1 },
  ],
  tokenParts: [
    { key: 'input', value: 3000 },
    { key: 'output', value: 1000 },
  ],
  models: [{ key: 'm', name: 'GPT-4o', cost: 4, tokens: 4000 }],
  agents: [{ key: 'agent|7', id: '7', name: 'Helper agent', kind: 'agent', cost: 1, tokens: 900 }],
  skills: [],
  tools: [
    { key: 'search', id: 'search', name: 'search', kind: 'tool', calls: 2, failed: 1, ms: 200 },
    { key: 'Helper agent', id: '7', name: 'Helper agent', kind: 'agent', calls: 1, failed: 0, ms: 500 },
  ],
  health: { llm: [4, 1, 1000], tool: [3, 1, 300] },
  fails: [
    { key: 'tool-1', ts: '2026-11-18T23:01:03+00:00', type: 'tool', name: 'search', ms: 300 },
    { key: 'llm-1', ts: '2026-11-18T23:01:05+00:00', type: 'llm', name: 'GPT-4o', ms: 3000 },
  ],
};

describe.each(['dark', 'light'])('Run analytics tabs (%s theme)', mode => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  describe('Costs', () => {
    it('shows what the run spent, its model calls and the cost of one call', () => {
      renderIn(mode, <AnalyticsRunCosts page={PAGE} />);

      expect(within(screen.getByTestId('analytics-run-spent')).getByText('$4.00')).toBeInTheDocument();
      expect(within(screen.getByTestId('analytics-run-calls')).getByText('4')).toBeInTheDocument();
      expect(within(screen.getByTestId('analytics-run-per-call')).getByText('$1.00')).toBeInTheDocument();
    });

    it('keeps the Spent / Tokens choice in the address', () => {
      renderIn(mode, <AnalyticsRunCosts page={PAGE} />);
      expect(screen.getByTestId('location')).not.toHaveTextContent('unit=');
      fireEvent.click(screen.getByRole('button', { name: 'Tokens' }));
      expect(screen.getByTestId('location')).toHaveTextContent('unit=tokens');
      fireEvent.click(screen.getByRole('button', { name: 'Spent' }));
      expect(screen.getByTestId('location')).not.toHaveTextContent('unit=');
    });

    it('lists the run by model and by agent, and leaves out the list of skills it has none for', () => {
      renderIn(mode, <AnalyticsRunCosts page={PAGE} />);

      expect(screen.getByTestId('analytics-run-models')).toHaveTextContent('GPT-4o');
      expect(screen.getByTestId('analytics-run-agents')).toHaveTextContent('Helper agent');
      expect(screen.queryByTestId('analytics-run-skills')).not.toBeInTheDocument();
    });

    it('opens the card of an agent from its row', () => {
      renderIn(mode, <AnalyticsRunCosts page={PAGE} />);

      fireEvent.click(within(screen.getByTestId('analytics-run-agents')).getByText('Helper agent'));

      expect(screen.getByTestId('location')).toHaveTextContent('tab=agents');
      expect(screen.getByTestId('location')).toHaveTextContent('id=7');
    });
  });

  describe('Tools', () => {
    it('adds up the calls, the failed calls and the average time of the tools', () => {
      renderIn(mode, <AnalyticsRunTools page={PAGE} />);

      expect(within(screen.getByTestId('analytics-run-tool-calls')).getByText('3')).toBeInTheDocument();
      expect(screen.getByTestId('analytics-run-tool-failed')).toHaveTextContent('1 of 3');
    });

    it('lists each tool with its calls', () => {
      renderIn(mode, <AnalyticsRunTools page={PAGE} />);

      const table = screen.getByTestId('analytics-run-tools');
      expect(table).toHaveTextContent('search');
      expect(table).toHaveTextContent('Helper agent');
    });
  });

  describe('Health', () => {
    it('shows a failed result with the number of failed calls inside', () => {
      renderIn(mode, <AnalyticsRunHealth page={PAGE} />);

      const result = screen.getByTestId('analytics-run-result');
      expect(result).toHaveTextContent('Failed');
      expect(result).toHaveTextContent('2 failed calls inside');
    });

    it('shows a success when no call failed, and no table of failed calls', () => {
      renderIn(
        mode,
        <AnalyticsRunHealth
          page={{ ...PAGE, errors: 0, fails: [], health: { llm: [4, 0, 1000], tool: [0, 0, 0] } }}
        />,
      );

      expect(screen.getByTestId('analytics-run-result')).toHaveTextContent('Success');
      expect(screen.getByTestId('analytics-run-result')).toHaveTextContent('No failed calls');
      expect(screen.queryByTestId('analytics-run-failed-calls')).not.toBeInTheDocument();
    });

    it('lists the failed calls', () => {
      renderIn(mode, <AnalyticsRunHealth page={PAGE} />);

      const table = screen.getByTestId('analytics-run-failed-calls');
      expect(table).toHaveTextContent('Model call');
      expect(table).toHaveTextContent('Tool call');
    });
  });

  describe('Complexity', () => {
    const RUN = {
      cu_total: 154,
      label: 'extreme',
      percentile: 99,
      llm_calls: 4,
      tool_calls: 3,
      breakdown: { tools: 10, context: 20, reasoning: 30 },
    };

    it('shows a spinner while the score loads', () => {
      renderIn(mode, <AnalyticsRunComplexity loading />);

      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('says the score is unavailable rather than showing zero', () => {
      renderIn(mode, <AnalyticsRunComplexity />);

      expect(screen.getByTestId('run-complexity-unavailable')).toBeInTheDocument();
      expect(screen.queryByTestId('run-complexity-cu')).not.toBeInTheDocument();
    });

    it('says the score failed to load on an error', () => {
      renderIn(mode, <AnalyticsRunComplexity error />);

      expect(screen.getByTestId('run-complexity-unavailable')).toHaveTextContent(
        'Failed to load complexity data.',
      );
    });

    it('shows the score of the run', () => {
      renderIn(
        mode,
        <AnalyticsRunComplexity
          run={RUN}
          meta={{}}
        />,
      );

      expect(screen.getByTestId('run-complexity')).toBeInTheDocument();
      expect(screen.getByTestId('run-complexity-cu')).toHaveTextContent('154');
    });
  });
});
