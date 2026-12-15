// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import RunAnalyticsView from '../RunAnalyticsView';
import { AnalyticsRouterTestWrapper as AnalyticsTestWrapper, installGlobalStubs } from './_testHelpers';

installGlobalStubs();

const { useAnalyticsRunPage } = vi.hoisted(() => ({ useAnalyticsRunPage: vi.fn() }));

vi.mock('@/[fsd]/features/settings/api/analyticsApi', () => ({
  TAG_TYPE_ANALYTICS: 'ANALYTICS',
  analyticsApi: { util: { invalidateTags: tags => ({ type: 'invalidate', tags }) }, endpoints: {} },
}));

vi.mock('@/[fsd]/features/settings/lib/hooks', () => ({
  useRunAnalyticsFetching: () => false,
  useAnalyticsRunPage,
}));

const { exportToExcel } = vi.hoisted(() => ({ exportToExcel: vi.fn() }));
vi.mock('@/[fsd]/shared/lib/utils', async importOriginal => ({ ...(await importOriginal()), exportToExcel }));
vi.mock('@/[fsd]/features/settings/lib/helpers', async importOriginal => {
  const actual = await importOriginal();
  return {
    ...actual,
    AnalyticsExportHelpers: {
      ...actual.AnalyticsExportHelpers,
      fetchRunAnalyticsData: vi.fn(async () => ({})),
      buildRunAnalyticsSheets: vi.fn(() => []),
    },
  };
});

vi.mock('@/[fsd]/shared/lib/hooks/useSelectedProject.hooks', () => ({
  useSelectedProjectId: () => 1,
  useSelectedProjectName: () => 'Team',
}));

vi.mock('../run/AnalyticsRunCosts', () => ({ default: () => <div data-testid="tab-costs" /> }));
vi.mock('../run/AnalyticsRunTools', () => ({ default: () => <div data-testid="tab-tools" /> }));
vi.mock('../run/AnalyticsRunHealth', () => ({ default: () => <div data-testid="tab-health" /> }));
vi.mock('../run/AnalyticsRunComplexity', () => ({
  default: props => <div data-testid="tab-complexity">{props.run?.cu_total}</div>,
}));

const EVAL_RUN_SCOPE = {
  queryArgs: { evalRunId: 9 },
  tooltips: { costs: {}, tokens: {} },
  scopeLabel: 'this evaluation run',
  noDataMessage: 'Analytics is unavailable for this evaluation run because tracking data is missing.',
};

const renderView = (props = {}) =>
  render(
    <AnalyticsTestWrapper>
      <RunAnalyticsView
        runScope={EVAL_RUN_SCOPE}
        breadcrumbs={<nav data-testid="breadcrumbs" />}
        infoLines={['Evaluation Run #9 · Suite: Tester', 'Run: 27 Sep 2026, 12:57 PM · Agent version: base']}
        missingRunMessage="No run selected."
        {...props}
      />
    </AnalyticsTestWrapper>,
  );

const PAGE = { toolCalls: 2, errors: 0 };

describe('RunAnalyticsView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAnalyticsRunPage.mockReturnValue({ page: PAGE, isMissing: false, isLoading: false, isError: false });
  });

  afterEach(() => cleanup());

  it('shows the Costs, Tools and Health tabs, in order, with Costs open by default', () => {
    renderView();

    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Costs', 'Tools', 'Health']);
    expect(screen.getByTestId('tab-costs')).toBeInTheDocument();
  });

  it('reads the run page for the scope of the run', () => {
    renderView();

    expect(useAnalyticsRunPage).toHaveBeenLastCalledWith({ projectId: 1, queryArgs: { evalRunId: 9 } });
  });

  it('has no Tokens tab: the tokens are a switch in the Costs tab', () => {
    renderView();

    expect(screen.queryByTestId('run-analytics-tab-tokens')).not.toBeInTheDocument();
    expect(screen.queryByTestId('run-analytics-costs-info-button')).not.toBeInTheDocument();
  });

  it('renders the caller breadcrumbs and info lines in place of the date filters', () => {
    renderView();

    expect(screen.getByTestId('breadcrumbs')).toBeInTheDocument();
    expect(screen.getByTestId('run-analytics-run-info')).toHaveTextContent(
      'Evaluation Run #9 · Suite: Tester',
    );
    expect(screen.getByTestId('run-analytics-run-info')).toHaveTextContent(
      'Run: 27 Sep 2026, 12:57 PM · Agent version: base',
    );
    expect(screen.queryByTestId('analytics-date-from-input')).not.toBeInTheDocument();
    expect(screen.getByTestId('run-analytics-refresh-button')).toBeInTheDocument();
    expect(screen.getByTestId('run-analytics-export-button')).toBeInTheDocument();
  });

  it('opens the Tools and Health tabs and keeps the tab in the URL', () => {
    renderView();

    fireEvent.click(screen.getByTestId('run-analytics-tab-tools'));
    expect(screen.getByTestId('tab-tools')).toBeInTheDocument();
    expect(screen.queryByTestId('tab-costs')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('run-analytics-tab-health'));
    expect(screen.getByTestId('tab-health')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('run-analytics-tab-costs'));
    expect(screen.getByTestId('tab-costs')).toBeInTheDocument();
  });

  it('drops the Tools tab when the run made no tool call', () => {
    useAnalyticsRunPage.mockReturnValue({
      page: { ...PAGE, toolCalls: 0 },
      isMissing: false,
      isLoading: false,
      isError: false,
    });
    renderView();

    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Costs', 'Health']);
  });

  it('offers the Complexity tab only when the caller scored the run', () => {
    renderView();
    expect(screen.queryByTestId('run-analytics-tab-complexity')).not.toBeInTheDocument();

    cleanup();
    renderView({ complexity: { run: { cu_total: 9 }, meta: {} } });
    fireEvent.click(screen.getByTestId('run-analytics-tab-complexity'));

    expect(screen.getByTestId('tab-complexity')).toHaveTextContent('9');
  });

  it('shows a spinner while the run page loads', () => {
    useAnalyticsRunPage.mockReturnValue({ page: null, isMissing: false, isLoading: true, isError: false });
    renderView();

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByTestId('tab-costs')).not.toBeInTheDocument();
  });

  it('says the data failed to load when a request fails', () => {
    useAnalyticsRunPage.mockReturnValue({ page: null, isMissing: false, isLoading: false, isError: true });
    renderView();

    expect(screen.getByText('Failed to load analytics data.')).toBeInTheDocument();
  });

  it('shows the run empty state when the run left no usage', () => {
    useAnalyticsRunPage.mockReturnValue({ page: null, isMissing: true, isLoading: false, isError: false });
    renderView();

    expect(screen.getByTestId('run-analytics-empty')).toHaveTextContent(EVAL_RUN_SCOPE.noDataMessage);
    expect(screen.queryByTestId('tab-costs')).not.toBeInTheDocument();
  });

  it('forwards its test id to the page root', () => {
    renderView();

    expect(screen.getByTestId('run-analytics-page')).toContainElement(screen.getByTestId('breadcrumbs'));
  });

  it('shows a spinner instead of the missing-run message while the run is loading', () => {
    useAnalyticsRunPage.mockReturnValue({ page: null, isMissing: false, isLoading: false, isError: false });
    renderView({ runScope: null, isRunLoading: true });

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByTestId('run-analytics-empty')).not.toBeInTheDocument();
  });

  it('shows the missing-run message and fetches nothing without a run scope', () => {
    useAnalyticsRunPage.mockReturnValue({ page: null, isMissing: false, isLoading: false, isError: false });
    renderView({ runScope: null });

    expect(useAnalyticsRunPage).toHaveBeenLastCalledWith({ projectId: 1, queryArgs: {} });
    expect(screen.getByTestId('run-analytics-empty')).toHaveTextContent('No run selected.');
    expect(screen.queryByTestId('tab-costs')).not.toBeInTheDocument();
    expect(screen.getByTestId('run-analytics-refresh-button')).toBeDisabled();
  });

  describe('Complexity sheet in the run export (cross-review)', () => {
    const exportWith = async complexity => {
      renderView({ complexity });
      await act(async () => fireEvent.click(screen.getByTestId('run-analytics-export-button')));
    };

    it('reports a failed Complexity refresh instead of exporting cached scores', async () => {
      await exportWith({
        run: { cu_total: 9 },
        meta: {},
        fetchLatest: vi.fn().mockRejectedValue(new Error('refresh failed')),
      });

      expect(exportToExcel).not.toHaveBeenCalled();
      expect(screen.getByText('Unable to export Analytics data. Please try again.')).toBeInTheDocument();
    });

    it('writes "unavailable", not the cached score, when the refresh succeeds with no run', async () => {
      await exportWith({
        run: { cu_total: 9 },
        meta: {},
        fetchLatest: vi.fn().mockResolvedValue({ meta: {} }),
      });

      const sheet = exportToExcel.mock.lastCall[1].at(-1);
      expect(sheet.sheetName).toBe('Complexity');
      expect(sheet.rows[0].metric).toBe('Complexity data is unavailable for this run.');
    });
  });
});
