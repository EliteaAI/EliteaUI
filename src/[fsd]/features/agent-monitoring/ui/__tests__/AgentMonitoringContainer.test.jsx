// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render as rtlRender, screen } from '@testing-library/react';

import AgentMonitoringContainer from '../AgentMonitoringContainer';

const mocks = vi.hoisted(() => ({ state: {} }));

const render = ui =>
  rtlRender(<ThemeProvider theme={createTheme({ palette: lightPalette })}>{ui}</ThemeProvider>);

vi.mock('../../lib/hooks/useAgentMonitoring.hooks', () => ({
  useAgentMonitoring: () => mocks.state,
}));
vi.mock('@/[fsd]/features/settings', () => ({
  DrawerPage: ({ children, ...rest }) => <div data-testid={rest['data-testid']}>{children}</div>,
  DrawerPageBody: ({ children }) => <div>{children}</div>,
  DrawerPageHeader: ({ title, extraContent }) => (
    <div>
      <span>{title}</span>
      {extraContent}
    </div>
  ),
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
  BUTTON_COLORS: { primary: 'primary', secondary: 'secondary' },
  BUTTON_VARIANTS: { elitea: 'elitea' },
}));
vi.mock('../MonitoringTiles', () => ({
  default: ({ tiles }) => <div data-testid="tiles">{tiles?.monitored}</div>,
}));
vi.mock('../MonitoringFilters', () => ({ default: () => <div data-testid="filters" /> }));
vi.mock('../MonitoringTable', () => ({
  default: ({ emptyMessage, canManage, rows, toolbar, onEdit }) => (
    <div
      data-testid="table"
      data-can-manage={String(canManage)}
      data-rows={rows.length}
    >
      {toolbar}
      <span data-testid="empty">{emptyMessage}</span>
      <button onClick={() => onEdit(5)}>edit 5</button>
    </div>
  ),
}));
vi.mock('../MonitoringPickerDialog', () => ({
  default: ({ editApplicationId }) => (
    <div
      data-testid="picker"
      data-edit={String(editApplicationId)}
    />
  ),
}));

const base = overrides => ({
  projectId: 4,
  canManage: true,
  view: { tiles: { monitored: 2 } },
  rows: [{ application_id: 5 }, { application_id: 9 }],
  isLoading: false,
  selection: [],
  limit: 25,
  historyConsent: true,
  monitoringEnabled: true,
  filters: { search: '', status: '', reason: '', mode: '' },
  hasFilters: false,
  setFilters: vi.fn(),
  handleClearFilters: vi.fn(),
  handleSelectStatus: vi.fn(),
  isRunning: false,
  handleRunOne: vi.fn(),
  handleRunAll: vi.fn(),
  handleRemove: vi.fn(),
  ...overrides,
});

describe('AgentMonitoringContainer', () => {
  beforeEach(() => {
    mocks.state = base();
  });
  afterEach(() => cleanup());

  it('gives a project admin Run all and Manage agents', () => {
    render(<AgentMonitoringContainer />);
    expect(screen.getByTestId('monitoring-page')).toBeInTheDocument();
    expect(screen.queryByTestId('monitoring-disabled-banner')).not.toBeInTheDocument();
    expect(screen.getByTestId('monitoring-run-all')).toBeEnabled();
    fireEvent.click(screen.getByTestId('monitoring-run-all'));
    expect(mocks.state.handleRunAll).toHaveBeenCalled();
    expect(screen.queryByTestId('picker')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('monitoring-manage-agents'));
    expect(screen.getByTestId('picker')).toHaveAttribute('data-edit', 'undefined');
  });

  it('opens the picker on one agent from the row Edit action', () => {
    render(<AgentMonitoringContainer />);
    fireEvent.click(screen.getByText('edit 5'));
    expect(screen.getByTestId('picker')).toHaveAttribute('data-edit', '5');
  });

  it('shows an editor the table read-only, without header actions or the picker', () => {
    mocks.state = base({ canManage: false });
    render(<AgentMonitoringContainer />);
    expect(screen.queryByTestId('monitoring-run-all')).not.toBeInTheDocument();
    expect(screen.queryByTestId('monitoring-manage-agents')).not.toBeInTheDocument();
    expect(screen.getByTestId('table')).toHaveAttribute('data-can-manage', 'false');
    fireEvent.click(screen.getByText('edit 5'));
    expect(screen.queryByTestId('picker')).not.toBeInTheDocument();
  });

  it('says monitoring is off and disables every action that would run or analyse', () => {
    mocks.state = base({ monitoringEnabled: false, rows: [{ application_id: 5, item_id: 3 }] });
    render(<AgentMonitoringContainer />);
    expect(screen.getByTestId('monitoring-disabled-banner')).toHaveTextContent(
      'Agent monitoring is turned off by the platform administrator.',
    );
    expect(screen.getByTestId('monitoring-run-all')).toBeDisabled();
    expect(screen.getByTestId('monitoring-analyze')).toBeDisabled();
    expect(screen.getByTestId('monitoring-manage-agents')).toBeDisabled();
  });

  it('shows an editor the banner too when monitoring is off', () => {
    mocks.state = base({ canManage: false, monitoringEnabled: false });
    render(<AgentMonitoringContainer />);
    expect(screen.getByTestId('monitoring-disabled-banner')).toBeInTheDocument();
  });

  it('disables Run all with nothing monitored', () => {
    mocks.state = base({ view: { tiles: { monitored: 0 } }, rows: [] });
    render(<AgentMonitoringContainer />);
    expect(screen.getByTestId('monitoring-run-all')).toBeDisabled();
  });

  it.each([
    [{ canManage: true, hasFilters: false }, 'Add agents to start monitoring.'],
    [{ canManage: false, hasFilters: false }, 'No agents are monitored in this project.'],
    [{ canManage: true, hasFilters: true }, 'No monitored agents match the filters.'],
  ])('tells %o why the table is empty', (overrides, message) => {
    mocks.state = base({ ...overrides, rows: [] });
    render(<AgentMonitoringContainer />);
    expect(screen.getByTestId('empty')).toHaveTextContent(message);
  });
});
