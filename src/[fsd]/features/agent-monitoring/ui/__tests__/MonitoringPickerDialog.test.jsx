// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import MonitoringPickerDialog from '../MonitoringPickerDialog';

const mocks = vi.hoisted(() => ({
  fetchAgents: vi.fn(),
  agentsData: undefined,
  addAgents: vi.fn(),
  updateAgent: vi.fn(),
  removeAgent: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastWarning: vi.fn(),
}));

vi.mock('@/api/applications', () => ({
  useLazyApplicationListQuery: () => [mocks.fetchAgents, { data: mocks.agentsData, isFetching: false }],
}));
vi.mock('../../api/agentMonitoringApi', () => ({
  useAddMonitoredAgentsMutation: () => [mocks.addAgents, { isLoading: false }],
  useUpdateMonitoredAgentMutation: () => [mocks.updateAgent, { isLoading: false }],
  useRemoveMonitoredAgentMutation: () => [mocks.removeAgent, { isLoading: false }],
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useDebounceValue: value => value,
  useToast: () => ({
    toastSuccess: mocks.toastSuccess,
    toastError: mocks.toastError,
    toastWarning: mocks.toastWarning,
  }),
}));
vi.mock('@/common/utils', () => ({ buildErrorMessage: error => error?.data?.error ?? 'Request failed' }));
vi.mock('@/routes', () => ({ default: { SettingsProjectGeneral: '/settings/project-general' } }));
// Plain stand-ins keep the test on the dialog's own logic
vi.mock('@/[fsd]/shared/ui', () => ({
  AppLink: ({ children }) => <a href="#settings">{children}</a>,
  Banner: { BannerMessage: ({ message, variant }) => <div data-variant={variant}>{message}</div> },
  Checkbox: {
    BaseCheckbox: ({ checked, value, onChange, inputProps }) => (
      <input
        type="checkbox"
        checked={checked}
        value={value}
        onChange={onChange}
        aria-label={inputProps?.['aria-label']}
      />
    ),
  },
  Modal: {
    BaseModal: ({ open, title, content, actions, ...rest }) =>
      open ? (
        <div data-testid={rest['data-testid']}>
          <h2>{title}</h2>
          {content}
          {actions}
        </div>
      ) : null,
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
  BUTTON_COLORS: { primary: 'primary', secondary: 'secondary' },
  BUTTON_VARIANTS: { elitea: 'elitea' },
}));
vi.mock('@/[fsd]/shared/ui/input', () => ({
  SimpleSearchBar: ({ searchQuery, onSearchChange }) => (
    <input
      aria-label="search"
      value={searchQuery}
      onChange={event => onSearchChange(event.target.value)}
    />
  ),
}));
vi.mock('../MonitoringAgentSettings', () => ({
  default: ({ entry, onChange }) => (
    <div data-testid={`settings-${entry.applicationId}`}>
      <button onClick={() => onChange({ ...entry, mode: 'history', historyMaxTurns: 4 })}>history</button>
      <button onClick={() => onChange({ ...entry, versionPolicy: 'tag', versionTag: '' })}>tag empty</button>
    </div>
  ),
}));

const AGENTS = {
  rows: [
    { id: 5, name: 'H-Traffic' },
    { id: 6, name: 'H-Quiet' },
    { id: 9, name: 'H-NoSuite' },
  ],
  total: 3,
};
const SELECTION = [
  {
    application_id: 6,
    agent_name: 'H-Quiet',
    version_policy: 'default',
    version_tag: null,
    settings: { mode: 'live' },
  },
];

const renderPicker = props =>
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <MonitoringPickerDialog
        open
        onClose={vi.fn()}
        projectId={4}
        selection={SELECTION}
        selectionLoaded
        limit={25}
        historyConsent
        editApplicationId={undefined}
        {...props}
      />
    </ThemeProvider>,
  );
const tick = name => fireEvent.click(screen.getByLabelText(`Monitor ${name}`));

describe('MonitoringPickerDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.agentsData = AGENTS;
  });
  afterEach(() => cleanup());

  it('lists only classic agents and starts from the current selection', () => {
    renderPicker();
    expect(mocks.fetchAgents).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 4, params: { query: '', agents_type: 'classic' } }),
    );
    expect(screen.getByLabelText('Monitor H-Quiet')).toBeChecked();
    expect(screen.getByLabelText('Monitor H-Traffic')).not.toBeChecked();
    expect(
      within(screen.getByTestId('monitoring-picker-option-6')).getByText('Monitored'),
    ).toBeInTheDocument();
  });

  it('saves the picked agents in one call with their settings', async () => {
    const onClose = vi.fn();
    mocks.addAgents.mockReturnValue({ unwrap: () => Promise.resolve({ added: 1, warnings: [] }) });
    renderPicker({ onClose });
    tick('H-Traffic');
    fireEvent.click(within(screen.getByTestId('settings-5')).getByText('history'));
    await act(async () => fireEvent.click(screen.getByTestId('monitoring-picker-save')));
    expect(mocks.addAgents).toHaveBeenCalledTimes(1);
    const { projectId, agents } = mocks.addAgents.mock.calls[0][0];
    expect(projectId).toBe(4);
    // The already monitored agent is sent again unchanged: the POST updates it in place
    expect(agents).toHaveLength(2);
    expect(agents).toEqual(
      expect.arrayContaining([
        { application_id: 6, version_policy: 'default', settings: { mode: 'live' } },
        { application_id: 5, version_policy: 'default', settings: { mode: 'history', history_max_turns: 4 } },
      ]),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith('1 agent(s) added to monitoring.');
    expect(onClose).toHaveBeenCalled();
  });

  it('warns without chat history consent, and passes on the server warning', async () => {
    mocks.addAgents.mockReturnValue({
      unwrap: () => Promise.resolve({ added: 1, warnings: ['history_consent_off'] }),
    });
    renderPicker({ historyConsent: false });
    expect(screen.queryByTestId('monitoring-consent-warning')).not.toBeInTheDocument();
    tick('H-Traffic');
    fireEvent.click(within(screen.getByTestId('settings-5')).getByText('history'));
    expect(screen.getByTestId('monitoring-consent-warning')).toHaveTextContent(
      'Turn it on in Project settings',
    );
    await act(async () => fireEvent.click(screen.getByTestId('monitoring-picker-save')));
    expect(mocks.toastWarning).toHaveBeenCalledWith(
      expect.stringMatching(/history agents show Not Evaluated/),
    );
  });

  it('blocks saving past the limit and says how many to untick', () => {
    renderPicker({ limit: 2 });
    tick('H-Traffic');
    expect(screen.getByTestId('monitoring-picker-save')).toBeEnabled();
    tick('H-NoSuite');
    expect(screen.getByText('A project can monitor at most 2 agents. Untick 1 to save.')).toBeInTheDocument();
    expect(screen.getByTestId('monitoring-picker-save')).toBeDisabled();
    // Unticking a monitored agent frees its place
    tick('H-Quiet');
    expect(screen.getByTestId('monitoring-picker-save')).toBeEnabled();
  });

  it('removes a monitored agent the admin unticked, before adding the others', async () => {
    const calls = [];
    mocks.removeAgent.mockImplementation(args => {
      calls.push(['remove', args.applicationId]);
      return { unwrap: () => Promise.resolve({ ok: true }) };
    });
    mocks.addAgents.mockImplementation(args => {
      calls.push(['add', args.agents.map(agent => agent.application_id)]);
      return { unwrap: () => Promise.resolve({ added: 1, warnings: [] }) };
    });
    renderPicker();
    tick('H-Quiet');
    tick('H-Traffic');
    await act(async () => fireEvent.click(screen.getByTestId('monitoring-picker-save')));
    expect(calls).toEqual([
      ['remove', 6],
      ['add', [5]],
    ]);
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      '1 agent(s) added to monitoring. 1 removed; their past results are kept.',
    );
  });

  it('saves when the admin only unticked, without an empty add', async () => {
    mocks.removeAgent.mockReturnValue({ unwrap: () => Promise.resolve({ ok: true }) });
    renderPicker();
    tick('H-Quiet');
    expect(screen.getByTestId('monitoring-picker-save')).toBeEnabled();
    await act(async () => fireEvent.click(screen.getByTestId('monitoring-picker-save')));
    expect(mocks.removeAgent).toHaveBeenCalledWith({ projectId: 4, applicationId: 6 });
    expect(mocks.addAgents).not.toHaveBeenCalled();
  });

  it('restores the stored settings when a monitored agent is unticked and ticked again', async () => {
    mocks.addAgents.mockReturnValue({ unwrap: () => Promise.resolve({ added: 0, warnings: [] }) });
    renderPicker();
    tick('H-Quiet');
    tick('H-Quiet');
    await act(async () => fireEvent.click(screen.getByTestId('monitoring-picker-save')));
    expect(mocks.addAgents.mock.calls[0][0].agents).toEqual([
      { application_id: 6, version_policy: 'default', settings: { mode: 'live' } },
    ]);
  });

  it('keeps unsaved ticks when the selection refetches while the dialog is open', () => {
    const { rerender } = renderPicker();
    tick('H-Traffic');
    rerender(
      <ThemeProvider theme={createTheme({ palette: lightPalette })}>
        <MonitoringPickerDialog
          open
          onClose={vi.fn()}
          projectId={4}
          selection={[...SELECTION]}
          selectionLoaded
          limit={25}
          historyConsent
          editApplicationId={undefined}
        />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('Monitor H-Traffic')).toBeChecked();
  });

  it('waits for the selection before it seeds the ticks', () => {
    const { rerender } = renderPicker({ selection: [], selectionLoaded: false });
    expect(screen.getByLabelText('Monitor H-Quiet')).not.toBeChecked();
    rerender(
      <ThemeProvider theme={createTheme({ palette: lightPalette })}>
        <MonitoringPickerDialog
          open
          onClose={vi.fn()}
          projectId={4}
          selection={SELECTION}
          selectionLoaded
          limit={25}
          historyConsent
          editApplicationId={undefined}
        />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('Monitor H-Quiet')).toBeChecked();
  });

  it('needs a tag for the tag version policy, and says so', () => {
    renderPicker();
    fireEvent.click(within(screen.getByTestId('settings-6')).getByText('tag empty'));
    expect(screen.getByTestId('monitoring-picker-save')).toBeDisabled();
    fireEvent.mouseOver(screen.getByTestId('monitoring-picker-save').parentElement);
    return screen
      .findByText('Pick a tag for each agent set to "Versions with a tag".')
      .then(node => expect(node).toBeInTheDocument());
  });

  it('says the agent is gone when an edited agent left the selection', () => {
    renderPicker({ editApplicationId: 99 });
    expect(screen.getByText('This agent is no longer monitored.')).toBeInTheDocument();
  });

  it('keeps the dialog open and shows the server error when saving fails', async () => {
    const onClose = vi.fn();
    mocks.addAgents.mockReturnValue({
      unwrap: () =>
        Promise.reject({ status: 409, data: { error: 'a project can monitor at most 25 agents' } }),
    });
    renderPicker({ onClose });
    tick('H-Traffic');
    await act(async () => fireEvent.click(screen.getByTestId('monitoring-picker-save')));
    expect(mocks.toastError).toHaveBeenCalledWith('a project can monitor at most 25 agents');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('edits one agent with a PUT and lists no other agent', async () => {
    mocks.updateAgent.mockReturnValue({ unwrap: () => Promise.resolve({ warnings: [] }) });
    renderPicker({ editApplicationId: 6 });
    expect(mocks.fetchAgents).not.toHaveBeenCalled();
    expect(screen.getByText('Monitoring settings')).toBeInTheDocument();
    expect(screen.queryByTestId('monitoring-picker-option-5')).not.toBeInTheDocument();
    fireEvent.click(within(screen.getByTestId('settings-6')).getByText('history'));
    await act(async () => fireEvent.click(screen.getByTestId('monitoring-picker-save')));
    expect(mocks.updateAgent).toHaveBeenCalledWith({
      projectId: 4,
      applicationId: 6,
      versionPolicy: 'default',
      versionTag: undefined,
      settings: { mode: 'history', history_max_turns: 4 },
    });
  });

  it('says when the list is cut, so the admin searches for the rest', () => {
    mocks.agentsData = { ...AGENTS, total: 120 };
    renderPicker();
    expect(screen.getByText('Showing 3 of 120 agents; search to find the others.')).toBeInTheDocument();
  });
});
