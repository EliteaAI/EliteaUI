// @vitest-environment jsdom
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import QualityMonitoring from '../monitoring/QualityMonitoring';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mocks = vi.hoisted(() => ({
  monitoring: {},
  useAgentMonitoring: vi.fn(),
  handleRunOne: vi.fn(),
  handleRunAll: vi.fn(),
}));

vi.mock('@/[fsd]/features/agent-monitoring/lib', async importOriginal => {
  const original = await importOriginal();
  return { ...original, useAgentMonitoring: mocks.useAgentMonitoring };
});
vi.mock('@/[fsd]/shared/lib/hooks', async importOriginal => ({
  ...(await importOriginal()),
  useSelectedProjectId: () => 3,
}));
vi.mock('../../lib/hooks/useMonitoringNeeds.hooks', async () => {
  const { getVisibleNeeds } = await import('../../lib/helpers/monitoring.helpers');
  return {
    useMonitoringNeeds: ({ tiles, activeId }) =>
      getVisibleNeeds({ tiles, rows: mocks.monitoring.allRows ?? ROWS, activeId }),
  };
});
vi.mock('@/[fsd]/features/agent-monitoring/ui', () => ({
  AnalyzeAllDialog: () => <div data-testid="analyze-all-dialog" />,
  AnalyzeWithAiDialog: props => <div data-testid="analyze-dialog">{props.agentName}</div>,
  MonitoringPickerDialog: () => <div data-testid="picker-dialog" />,
  MonitoringRowActions: () => <div data-testid="row-actions" />,
  MonitoringScoreCell: props => <span>{props.score}</span>,
  MonitoringStatusCell: props => <span>{props.status}</span>,
}));
vi.mock('@/[fsd]/shared/ui', async importOriginal => {
  const original = await importOriginal();
  return {
    ...original,
    AppLink: ({ to, children, ...rest }) => (
      <a
        href={to}
        {...rest}
      >
        {children}
      </a>
    ),
  };
});
vi.mock('@/components/SearchInput', () => ({
  default: props => (
    <input
      data-testid={props.testId}
      value={props.search}
      onChange={props.onChangeSearch}
    />
  ),
}));

const LocationProbe = () => {
  const { search } = useLocation();
  return <div data-testid="search">{search}</div>;
};

const ROWS = [
  {
    application_id: 1,
    agent_name: 'Passed bot',
    status: 'passed',
    headline_score: 90,
    coverage: 100,
    owner_id: 3,
    item_id: 11,
  },
  {
    application_id: 2,
    agent_name: 'Needs login',
    status: 'not_evaluated',
    reason_code: 'OAUTH_REQUIRED',
    reason_detail: 'The toolkit needs a sign-in.',
    owner_id: 3,
  },
  {
    application_id: 3,
    agent_name: 'Low score',
    status: 'failed',
    headline_score: 30,
    coverage: 90,
    owner_id: 3,
    item_id: 33,
  },
];

const buildHook = (overrides = {}) => ({
  projectId: 4,
  canManage: true,
  view: { tiles: { monitored: 3, passed: 1, warning: 0, failed: 1, not_evaluated: 1 }, total: 3 },
  rows: ROWS,
  isLoading: false,
  isError: false,
  selection: [],
  selectionLoaded: true,
  limit: 25,
  historyConsent: true,
  monitoringEnabled: true,
  pollExpired: false,
  handleReload: vi.fn(),
  filters: { search: '', status: '', reason: '', mode: '' },
  hasFilters: false,
  setFilters: vi.fn(),
  handleClearFilters: vi.fn(),
  handleSelectStatus: vi.fn(),
  isRunning: false,
  handleRunOne: mocks.handleRunOne,
  handleRunAll: mocks.handleRunAll,
  handleRemove: vi.fn(),
  ...overrides,
});

const renderMonitoring = ({ initial = '/x?tab=monitoring', slot = null } = {}) =>
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <MemoryRouter initialEntries={[initial]}>
        <QualityMonitoring slot={slot} />
        <LocationProbe />
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('QualityMonitoring', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useAgentMonitoring.mockImplementation(() => buildHook(mocks.monitoring));
    mocks.monitoring = {};
  });
  afterEach(() => cleanup());

  it('keeps the filters in the address by handing the hook a filter pair', () => {
    renderMonitoring({ initial: '/x?tab=monitoring&status=failed' });
    const { filterState } = mocks.useAgentMonitoring.mock.calls[0][0];
    expect(filterState[0]).toEqual({ search: '', status: 'failed', reason: '', mode: '' });
  });

  it('draws the statistics and one row per agent', () => {
    renderMonitoring();
    expect(screen.getByTestId('quality-monitoring-summary')).toHaveTextContent('of 3 · 33%');
    expect(screen.getAllByTestId('quality-monitoring-table-row')).toHaveLength(3);
    expect(screen.getByText('3 monitored agents')).toBeInTheDocument();
  });

  it('shows a chip per reason, and only the statuses some agent has', () => {
    renderMonitoring();
    expect(screen.getByTestId('quality-monitoring-needs-chip-failed')).toBeInTheDocument();
    expect(screen.getByTestId('quality-monitoring-needs-chip-oauth')).toBeInTheDocument();
    expect(screen.queryByTestId('quality-monitoring-needs-chip-coverage')).not.toBeInTheDocument();
  });

  it('opens a row that is not Passed and shows what happened and the next step', () => {
    renderMonitoring();
    expect(screen.queryByTestId('quality-monitoring-opened')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Needs login'));
    const band = screen.getByTestId('quality-monitoring-opened');
    expect(band).toHaveTextContent('The toolkit needs a sign-in.');
    expect(band).toHaveTextContent('Sign in to the toolkit');
    expect(within(band).getByTestId('quality-monitoring-opened-sign-in')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Needs login'));
    expect(screen.queryByTestId('quality-monitoring-opened')).not.toBeInTheDocument();
  });

  it('does not open a Passed row', () => {
    renderMonitoring();
    fireEvent.click(screen.getByText('Passed bot'));
    expect(screen.queryByTestId('quality-monitoring-opened')).not.toBeInTheDocument();
  });

  it('runs one agent from its opened row', () => {
    renderMonitoring();
    fireEvent.click(screen.getByText('Low score'));
    fireEvent.click(screen.getByTestId('quality-monitoring-opened-run-now'));
    expect(mocks.handleRunOne).toHaveBeenCalledWith(3);
  });

  it('opens the analysis of a failed agent from its opened row', () => {
    renderMonitoring();
    fireEvent.click(screen.getByText('Low score'));
    fireEvent.click(screen.getByTestId('quality-monitoring-opened-analyze'));
    expect(screen.getByTestId('analyze-dialog')).toHaveTextContent('Low score');
  });

  it('puts the header buttons in the slot for project admins only', () => {
    const slot = document.createElement('div');
    document.body.appendChild(slot);
    renderMonitoring({ slot });
    expect(within(slot).getByTestId('quality-monitoring-manage')).toBeInTheDocument();
    fireEvent.click(within(slot).getByTestId('quality-monitoring-run-all'));
    expect(mocks.handleRunAll).toHaveBeenCalled();
    cleanup();
    mocks.monitoring = { canManage: false };
    const other = document.createElement('div');
    renderMonitoring({ slot: other });
    expect(within(other).queryByTestId('quality-monitoring-manage')).not.toBeInTheDocument();
  });

  it('shows the error and the turned-off banner', () => {
    mocks.monitoring = { isError: true, monitoringEnabled: false, rows: [] };
    renderMonitoring();
    expect(screen.getByText('Failed to load monitoring.')).toBeInTheDocument();
    expect(screen.getByText(/turned off by the platform administrator/)).toBeInTheDocument();
  });

  it('pages the rows by the address', () => {
    renderMonitoring({ initial: '/x?tab=monitoring&rows=10&page=0' });
    expect(screen.getByTestId('quality-monitoring-pagination')).toBeInTheDocument();
  });

  it('says why the table is empty', () => {
    mocks.monitoring = { rows: [], hasFilters: true };
    renderMonitoring();
    expect(screen.getByText('No monitored agents match the filters.')).toBeInTheDocument();
  });
});
