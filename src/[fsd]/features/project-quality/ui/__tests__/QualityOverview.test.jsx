// @vitest-environment jsdom
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import QualityOverview from '../QualityOverview';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mocks = vi.hoisted(() => ({
  run: vi.fn(),
  data: {},
}));

vi.mock('../../lib/hooks/useOverviewData.hooks', () => ({ useOverviewData: () => mocks.data }));
vi.mock('@/[fsd]/features/agent-monitoring/lib/hooks/useRunMonitoredAgents.hooks', () => ({
  useRunMonitoredAgents: () => ({ run: mocks.run, isRunning: false }),
}));

const ALL_TABS = ['overview', 'monitoring', 'complexity', 'discoverability'];
const RANGE = { dateFrom: '2025-11-22', dateTo: '2025-12-22' };

const LocationProbe = () => {
  const { pathname } = useLocation();
  return <div data-testid="location">{pathname}</div>;
};

const renderOverview = ({ tabIds = ALL_TABS, canManage = true, onOpenTab = vi.fn() } = {}) => {
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <MemoryRouter>
        <QualityOverview
          tabIds={tabIds}
          canManage={canManage}
          onOpenTab={onOpenTab}
        />
        <LocationProbe />
      </MemoryRouter>
    </ThemeProvider>,
  );
  return { onOpenTab };
};

const agent = (id, status, reason, name = `Agent ${id}`) => ({
  application_id: id,
  agent_name: name,
  status,
  reason_code: reason,
});

describe('QualityOverview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.data = {
      monitoring: {
        tiles: { monitored: 12, passed: 6, warning: 1, failed: 2, not_evaluated: 3 },
        items: [
          agent(1, 'failed'),
          agent(2, 'failed'),
          agent(3, 'warning'),
          agent(4, 'not_evaluated', 'OAUTH_REQUIRED', 'Jira Story Creator'),
          agent(5, 'not_evaluated', 'NO_TRAFFIC'),
          agent(6, 'not_evaluated', 'NO_TRAFFIC'),
        ],
      },
      discovery: { counts: { ok: 442, needs_rework: 300, pending: 0, not_checked: 489 }, meta: {} },
      complexity: { rows: new Array(80).fill({}) },
      complexityCounts: { L: 50, M: 27, H: 2, X: 1, pending: 0 },
      range: RANGE,
      lastResult: '2025-12-21T10:00:00Z',
      isError: false,
    };
  });
  afterEach(cleanup);

  it('shows a tile per tab with its number', () => {
    renderOverview();
    expect(screen.getByTestId('quality-overview-tile-monitoring')).toHaveTextContent('6of 12 pass');
    expect(screen.getByTestId('quality-overview-tile-complexity')).toHaveTextContent(
      '3of 80 high or extreme',
    );
    expect(screen.getByTestId('quality-overview-tile-discoverability')).toHaveTextContent('442of 1,231 pass');
  });

  it('shows only the tiles of the tabs the user may open', () => {
    renderOverview({ tabIds: ['overview', 'monitoring'] });
    expect(screen.getByTestId('quality-overview-tile-monitoring')).toBeInTheDocument();
    expect(screen.queryByTestId('quality-overview-tile-complexity')).toBeNull();
    expect(screen.queryByTestId('quality-overview-tile-discoverability')).toBeNull();
  });

  it('shows dashes while a tile has not loaded', () => {
    mocks.data = { ...mocks.data, monitoring: undefined, complexityCounts: null, discovery: undefined };
    renderOverview();
    expect(screen.getByTestId('quality-overview-tile-monitoring')).toHaveTextContent('—');
    expect(screen.getByTestId('quality-overview-tile-complexity')).toHaveTextContent('—');
  });

  it('opens a tab from its tile', () => {
    const { onOpenTab } = renderOverview();
    fireEvent.click(screen.getByTestId('quality-overview-tile-complexity'));
    expect(onOpenTab).toHaveBeenCalledWith({ tab: 'complexity' });
  });

  it('names the covered days of the Complexity tile without shifting them by time zone', () => {
    renderOverview();
    expect(screen.getByTestId('quality-overview-tile-complexity')).toHaveTextContent('Nov 22 – Dec 21');
  });

  it('lists what needs the project, thresholds included', () => {
    renderOverview();
    const rows = screen.getAllByTestId('quality-overview-need');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('2 agents score below 50; 1 agent covers under 80% of its tests');
    expect(rows[1]).toHaveTextContent('300 of 1,231 descriptions do not say what they are for');
  });

  it('queues the failed and warned agents with Run again', () => {
    renderOverview();
    fireEvent.click(screen.getByTestId('quality-overview-action-run'));
    expect(mocks.run).toHaveBeenCalledWith([1, 2, 3]);
  });

  it('offers no Run again to a user who cannot manage the project', () => {
    renderOverview({ canManage: false });
    expect(screen.queryByTestId('quality-overview-action-run')).toBeNull();
    expect(screen.getByTestId('quality-overview-action-rework')).toBeInTheDocument();
  });

  it('opens the descriptions to rework', () => {
    const { onOpenTab } = renderOverview();
    fireEvent.click(screen.getByTestId('quality-overview-action-rework'));
    expect(onOpenTab).toHaveBeenCalledWith({ tab: 'discoverability', check: 'needs_rework' });
  });

  it('opens the agent that needs a sign-in, where its toolkit is signed in to', () => {
    renderOverview();
    fireEvent.click(screen.getByTestId('quality-overview-action-signIn'));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/agents\/all\/4$/);
  });

  it('opens Monitoring filtered by the OAuth reason when several agents need a sign-in', () => {
    mocks.data.monitoring.items.push(agent(7, 'not_evaluated', 'OAUTH_REQUIRED'));
    const { onOpenTab } = renderOverview();
    fireEvent.click(screen.getByTestId('quality-overview-action-signIn'));
    expect(onOpenTab).toHaveBeenCalledWith({ tab: 'monitoring', reason: 'OAUTH_REQUIRED' });
  });

  it('hides «What needs you» when nothing needs anyone', () => {
    mocks.data.monitoring = { tiles: { monitored: 1, passed: 1 }, items: [agent(1, 'passed')] };
    mocks.data.discovery = { counts: { ok: 5 }, meta: {} };
    renderOverview();
    expect(screen.queryByTestId('quality-overview-needs')).toBeNull();
  });

  it('says so when a number failed to load', () => {
    mocks.data.isError = true;
    renderOverview();
    expect(screen.getByText('Failed to load some of the project quality numbers.')).toBeInTheDocument();
  });
});
