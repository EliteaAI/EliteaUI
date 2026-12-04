// @vitest-environment jsdom
import { useEffect, useState, useSyncExternalStore } from 'react';

import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import RunHistoryPage from '../RunHistoryPage';

vi.hoisted(() => {
  const entries = new Map();
  globalThis.localStorage = {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: key => entries.delete(key),
    clear: () => entries.clear(),
  };
});

// The light palette only: the full MainTheme pulls in API modules this test does not mock
const LIGHT_THEME = createTheme({ palette: lightPalette });
const containerProps = vi.hoisted(() => ({ current: null }));
const mounts = vi.hoisted(() => []);

vi.mock('@/[fsd]/entities/run-history', async () => ({
  ...(await vi.importActual('@/[fsd]/entities/run-history/lib/helpers')),
  // The real status cell, so the Status column is drawn as it is in the app
  RunStatusCell: (await vi.importActual('@/[fsd]/entities/run-history/ui/run-history-list/RunStatusCell'))
    .default,
  RunHistoryContainer: props => {
    containerProps.current = props;
    // One entry per mount: a remount into another key is what a late-loading filter causes
    useEffect(() => {
      mounts.push(props.queryParams);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return (
      <button
        data-testid="open-analytics"
        onClick={() => props.handleOpenAnalytics(77)}
      />
    );
  },
}));

vi.mock('@/[fsd]/features/chat', () => ({ ChatMessageList: () => null }));
// known: false while settings and permissions load, like the real hook; set() notifies the mounted page
const complexitySwitch = vi.hoisted(() => {
  const listeners = new Set();
  const state = { on: false, known: true };
  return {
    get on() {
      return state.on;
    },
    set on(value) {
      state.on = value;
    },
    get known() {
      return state.known;
    },
    set known(value) {
      state.known = value;
    },
    snapshot: () => `${state.on}|${state.known}`,
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    finishLoading: on => {
      state.on = on;
      state.known = true;
      listeners.forEach(listener => listener());
    },
  };
});
vi.mock('@/[fsd]/features/settings/ui/complexity', () => ({
  useRunComplexityColumn: () => {
    useSyncExternalStore(complexitySwitch.subscribe, complexitySwitch.snapshot);
    return complexitySwitch.on ? { id: 'complexity', label: 'Complexity', render: () => null } : null;
  },
  useComplexityAccess: () => {
    useSyncExternalStore(complexitySwitch.subscribe, complexitySwitch.snapshot);
    return { isKnown: complexitySwitch.known, isAllowed: complexitySwitch.on };
  },
}));
// The decision hook is the feature's own, tested there; here it only reports which row it was given
const decision = vi.hoisted(() => ({
  rows: [],
  result: { onHitlResume: undefined, hitlNote: null },
}));
vi.mock('@/[fsd]/features/schedule', () => ({
  ScheduleRunStatusChip: ({ status }) => <span data-testid="status-chip">{status}</span>,
  useRunHistoryDecision: ({ row }) => {
    decision.rows.push(row);
    return decision.result;
  },
}));

vi.mock('@/[fsd]/features/settings', () => ({ DrawerPageHeader: () => null }));

vi.mock('@/[fsd]/features/toolkits', () => ({ ToolkitsHelpers: { prettifyToolkitConversation: vi.fn() } }));

vi.mock('@/[fsd]/shared/ui/breadcrumbs', () => ({ default: () => null }));

vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 2 }));

const applicationDetails = vi.hoisted(() => ({ data: undefined }));
vi.mock('@/api/applications', () => ({
  useApplicationDetailsQuery: () => ({ data: applicationDetails.data }),
}));

const runFacets = vi.hoisted(() => ({ data: undefined }));
vi.mock('@/[fsd]/entities/run-history/api/runHistoryApi', () => ({
  useGetRunHistoryFacetsQuery: () => ({ data: runFacets.data }),
}));

const scheduleList = vi.hoisted(() => ({
  args: null,
  calls: [],
  rows: [{ id: 4, name: 'Daily digest' }],
  webhookRows: [{ id: 8, name: 'Push hook', trigger_kind: 'webhook' }],
}));

vi.mock('@/[fsd]/entities/schedule', async () => ({
  ...(await vi.importActual('@/[fsd]/entities/schedule/lib/helpers')),
  // Run History loads the cron and the webhook rows in two calls; `args` keeps the cron one
  useAllEntitySchedules: args => {
    scheduleList.calls.push(args);
    if (args.triggerKind === 'webhook') return { rows: args.skip ? [] : scheduleList.webhookRows };
    scheduleList.args = args;
    return { rows: args.skip ? [] : scheduleList.rows };
  },
}));

vi.mock('@/[fsd]/shared/ui/button', () => ({
  BUTTON_VARIANTS: { text: 'text' },
  BaseBtn: ({ children, ...rest }) => <button {...rest}>{children}</button>,
}));

// The shared multi-select, as the filter uses it: the closed button shows the summary, the menu lists the options
// (each with its test id), a tick reports the whole array, and the search field appears only when asked for
vi.mock('@/[fsd]/shared/ui', async () => ({
  // The real status dot, which the Status column and filter draw with
  StatusDot: (await vi.importActual('@/[fsd]/shared/ui/status-dot/StatusDot')).default,
  Select: {
    SingleSelect: ({
      options,
      value,
      onValueChange,
      customRenderValue,
      customRenderOption,
      withSearch,
      label,
      'data-testid': testId,
    }) => {
      const [open, setOpen] = useState(false);
      return (
        <div data-testid={testId}>
          <button
            type="button"
            onClick={() => setOpen(!open)}
          >
            {customRenderValue(value)}
          </button>
          {open && (
            <div role="listbox">
              {withSearch && <input aria-label={`Search ${label}`} />}
              {options.map(option => {
                const checked = value.includes(option.value);
                return (
                  <label key={option.value}>
                    <input
                      type="checkbox"
                      data-testid={option.testId}
                      checked={checked}
                      disabled={option.disabled}
                      onChange={() =>
                        onValueChange(
                          checked ? value.filter(v => v !== option.value) : [...value, option.value],
                        )
                      }
                    />
                    {customRenderOption ? customRenderOption(option) : option.label}
                  </label>
                );
              })}
            </div>
          )}
        </div>
      );
    },
  },
}));

// Opens a filter's dropdown by its visible name, then ticks or unticks options by their label text
const openFilter = name => fireEvent.click(screen.getByTestId(`run-history-filter-${name}-button`));
const tickFilterOption = (filterName, optionValue) =>
  fireEvent.click(screen.getByTestId(`run-history-filter-${filterName}-option-${optionValue}-checkbox`));
const filterSummary = name => screen.getByTestId(`run-history-filter-${name}-button`).textContent;

const AnalyticsProbe = () => {
  const { pathname, search } = useLocation();
  return <div data-testid="analytics-page">{`${pathname}${search}`}</div>;
};

const renderAt = (url, extraProps) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="/agents/:tab/:agentId/history"
          element={
            <RunHistoryPage
              source="application"
              detailRoute="/agents/:tab/:agentId"
              analyticsRoute="/agents/:tab/:agentId/history/analytics"
              {...extraProps}
            />
          }
        />
        <Route
          path="/agents/:tab/:agentId/history/analytics"
          element={<AnalyticsProbe />}
        />
      </Routes>
    </MemoryRouter>,
  );

describe('RunHistoryPage decision of a waiting run', () => {
  beforeEach(() => {
    decision.rows = [];
    decision.result = { onHitlResume: undefined, hitlNote: null };
  });

  afterEach(() => cleanup());

  it('hands the decision handler and the note of the feature to the container', () => {
    const onHitlResume = vi.fn();
    decision.result = { onHitlResume, hitlNote: 'Only the owner can decide' };

    renderAt('/agents/all/127/history');

    expect(containerProps.current.onHitlResume).toBe(onHitlResume);
    expect(containerProps.current.hitlNote).toBe('Only the owner can decide');
  });

  it('hands over no handler and no note when the viewer has none', () => {
    renderAt('/agents/all/127/history');

    expect(containerProps.current.onHitlResume).toBeUndefined();
    expect(containerProps.current.hitlNote).toBeNull();
  });

  it('starts with no open row and follows the row the container reports', () => {
    renderAt('/agents/all/127/history');
    expect(decision.rows.at(-1)).toBeNull();

    const row = { id: 5, schedule_run: { schedule_id: null, decider_id: 3 } };
    act(() => containerProps.current.onSelectedRunChange(row));
    expect(decision.rows.at(-1)).toBe(row);

    act(() => containerProps.current.onSelectedRunChange(null));
    expect(decision.rows.at(-1)).toBeNull();
  });
});

describe('RunHistoryPage opening run analytics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    scheduleList.calls = [];
  });

  afterEach(() => cleanup());

  it('opens the chosen conversation without the single analytics run it was reached from', () => {
    renderAt('/agents/all/127/history?usage_run_id=run-x&history_run_id=9');

    fireEvent.click(screen.getByTestId('open-analytics'));

    expect(screen.getByTestId('analytics-page')).toHaveTextContent(
      '/agents/all/127/history/analytics?history_run_id=77',
    );
  });

  it('keeps the other search params of a plain Run History visit', () => {
    renderAt('/agents/all/127/history?viewMode=owner');

    fireEvent.click(screen.getByTestId('open-analytics'));

    expect(screen.getByTestId('analytics-page')).toHaveTextContent(
      '/agents/all/127/history/analytics?viewMode=owner&history_run_id=77',
    );
  });
});

describe('RunHistoryPage execution type column', () => {
  afterEach(() => cleanup());

  it('passes the column label and row decorator through to the container', () => {
    const decorateRow = vi.fn();
    renderAt('/agents/all/127/history', { eventColumnLabel: 'Trigger Type', decorateRow });

    expect(containerProps.current.eventColumnLabel).toBe('Trigger Type');
    expect(containerProps.current.decorateRow).toBe(decorateRow);
  });

  it('leaves the column label and decorator unset when the caller gives none', () => {
    renderAt('/agents/all/127/history');

    expect(containerProps.current.eventColumnLabel).toBeUndefined();
    expect(containerProps.current.decorateRow).toBeUndefined();
  });
});

describe('RunHistoryPage schedule filter and links', () => {
  afterEach(() => cleanup());

  it('?schedule_id=4 sends schedule_id to the list and shows the filter summary', () => {
    renderAt('/agents/all/127/history?schedule_id=4', { scheduleEntityType: 'agent' });

    expect(scheduleList.args).toMatchObject({ entityType: 'agent', entityId: '127', skip: false });
    expect(containerProps.current.queryParams).toEqual({ schedule_id: '4' });
    expect(filterSummary('schedule')).toContain('Daily digest');

    openFilter('schedule');
    tickFilterOption('schedule', '4');
    expect(containerProps.current.queryParams).toEqual({});
  });

  it('ticking a second schedule or webhook keeps the first, and both go to the list as a comma list', () => {
    renderAt('/agents/all/127/history?schedule_id=4', { scheduleEntityType: 'agent' });

    openFilter('schedule');
    tickFilterOption('schedule', '8');

    expect(containerProps.current.queryParams).toEqual({ schedule_id: '4,8' });
    expect(filterSummary('schedule')).toContain('2 selected');
    expect(screen.getByTestId('run-history-filter-schedule-option-4-checkbox')).toBeChecked();
    expect(screen.getByTestId('run-history-filter-schedule-option-8-checkbox')).toBeChecked();
  });

  it('keeps every id of a shared ?schedule_id=4,8 link', () => {
    renderAt('/agents/all/127/history?schedule_id=4,8', { scheduleEntityType: 'agent' });

    expect(containerProps.current.queryParams).toEqual({ schedule_id: '4,8' });
  });

  it('tags each option as a Schedule or a Webhook', () => {
    renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });
    openFilter('schedule');

    expect(screen.getByTestId('run-history-filter-schedule-option-4-checkbox-tag')).toHaveTextContent(
      'Schedule',
    );
    expect(screen.getByTestId('run-history-filter-schedule-option-8-checkbox-tag')).toHaveTextContent(
      'Webhook',
    );
    expect(screen.queryByTestId('run-history-filter-schedule-option-all-checkbox-tag')).toBeNull();
  });

  describe('the 20 values the list API takes', () => {
    const manySchedules = count =>
      Array.from({ length: count }, (_, index) => ({ id: 100 + index, name: `S${index}` }));
    const ids = (from, to) => Array.from({ length: to - from }, (_, index) => String(100 + from + index));
    let saved;

    beforeEach(() => {
      saved = { rows: scheduleList.rows, webhookRows: scheduleList.webhookRows };
      scheduleList.rows = manySchedules(25);
      scheduleList.webhookRows = [];
    });
    afterEach(() => Object.assign(scheduleList, saved));

    it('keeps the first 20 ids of a longer ?schedule_id= link, so the API never answers 400', () => {
      renderAt(`/agents/all/127/history?schedule_id=${ids(0, 25).join(',')}`, {
        scheduleEntityType: 'agent',
      });

      expect(containerProps.current.queryParams).toEqual({ schedule_id: ids(0, 20).join(',') });
    });

    it('turns the unticked options off once 20 are ticked, and a tick can still be removed', () => {
      renderAt(`/agents/all/127/history?schedule_id=${ids(0, 20).join(',')}`, {
        scheduleEntityType: 'agent',
      });
      openFilter('schedule');

      expect(screen.getByTestId('run-history-filter-schedule-option-120-checkbox')).toBeDisabled();
      expect(screen.getByTestId('run-history-filter-schedule-option-100-checkbox')).toBeEnabled();
      // The All row is never turned off: it clears the ticks
      expect(screen.getByTestId('run-history-filter-schedule-option-all-checkbox')).toBeEnabled();

      tickFilterOption('schedule', '100');
      expect(containerProps.current.queryParams).toEqual({ schedule_id: ids(1, 20).join(',') });
    });

    it('keeps every option on below 20 ticks', () => {
      renderAt(`/agents/all/127/history?schedule_id=${ids(0, 19).join(',')}`, {
        scheduleEntityType: 'agent',
      });
      openFilter('schedule');

      expect(screen.getByTestId('run-history-filter-schedule-option-120-checkbox')).toBeEnabled();
    });
  });

  it('loads every page of the entity schedules so every name can link', () => {
    renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });

    expect(scheduleList.args).toEqual({
      entityType: 'agent',
      entityId: '127',
      triggerKind: 'cron',
      skip: false,
    });
    expect(scheduleList.calls).toContainEqual({
      entityType: 'agent',
      entityId: '127',
      triggerKind: 'webhook',
      skip: false,
    });
  });

  it('a webhook name links to the webhook editor, not the schedule one', () => {
    renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });
    const [scheduleColumn] = containerProps.current.extraColumns;

    render(
      <ThemeProvider theme={LIGHT_THEME}>
        <MemoryRouter>
          {scheduleColumn.render({ schedule_run: { schedule_id: 8, schedule_name: 'Push hook' } })}
        </MemoryRouter>
      </ThemeProvider>,
    );
    expect(screen.getByRole('link', { name: 'Push hook' }).getAttribute('href')).toMatch(/webhooks\/8\?/);
  });

  it('a schedule not in the caller list shows a plain name', () => {
    renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });
    const [scheduleColumn] = containerProps.current.extraColumns;

    expect(scheduleColumn.render({ schedule_run: { schedule_id: 9, schedule_name: 'Hidden' } })).toBe(
      'Hidden',
    );
    expect(scheduleColumn.render({ schedule_run: null })).toBe('—');
    render(
      <ThemeProvider theme={LIGHT_THEME}>
        <MemoryRouter>
          {scheduleColumn.render({ schedule_run: { schedule_id: 4, schedule_name: 'Daily digest' } })}
        </MemoryRouter>
      </ThemeProvider>,
    );
    expect(screen.getByRole('link', { name: 'Daily digest' })).toHaveAttribute(
      'href',
      '/agents/all/127/schedules/4?viewMode=owner',
    );
    // a cut name shows in full in the cell's tooltip, so the link carries no browser title as well
    expect(scheduleColumn.tooltip({ schedule_run: { schedule_name: 'Daily digest' } })).toBe('Daily digest');
    expect(scheduleColumn.tooltip({ schedule_run: null })).toBe('');
    expect(screen.getByRole('link', { name: 'Daily digest' })).not.toHaveAttribute('title');
    // the theme link (MUI Link), not the browser default blue
    expect(screen.getByRole('link', { name: 'Daily digest' })).toHaveClass('MuiLink-root');
    // the app link colour, not the brand colour (4.5:1 for small text)
    expect(screen.getByRole('link', { name: 'Daily digest' })).toHaveStyle({
      color: LIGHT_THEME.palette.text.secondary,
    });
  });

  it('ignores a schedule_id that is not a number, and keeps an unknown valid id as an option', () => {
    renderAt('/agents/all/127/history?schedule_id=abc', { scheduleEntityType: 'agent' });
    expect(containerProps.current.queryParams).toEqual({});
    expect(filterSummary('schedule')).toContain('All');
    cleanup();

    renderAt('/agents/all/127/history?schedule_id=55', { scheduleEntityType: 'agent' });
    expect(containerProps.current.queryParams).toEqual({ schedule_id: '55' });
    openFilter('schedule');
    expect(screen.getByTestId('run-history-filter-schedule-option-55-checkbox')).toBeChecked();
  });

  it('shows "All" as the summary when nothing is ticked', () => {
    renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });

    expect(filterSummary('schedule')).toContain('All');
  });

  it('offers a deleted version that still has runs, marked "(deleted)", next to the live ones (AC-9)', () => {
    applicationDetails.data = {
      versions: [
        { id: 1, name: 'base' },
        { id: 2, name: 'v2' },
      ],
    };
    runFacets.data = {
      versions: [
        { id: 1, name: 'base', deleted: false },
        { id: 2, name: 'v2', deleted: false },
        { id: 3, name: null, deleted: true },
      ],
    };
    try {
      renderAt('/agents/all/127/history?version_id=3', { scheduleEntityType: 'agent' });

      expect(filterSummary('version')).toContain('Version 3 (deleted)');
    } finally {
      applicationDetails.data = undefined;
      runFacets.data = undefined;
    }
  });

  it('sends status, event and version together, each as a comma list when several are ticked', () => {
    renderAt('/agents/all/127/history?schedule_id=4&run_outcome=failed,skipped&trigger=test&version_id=9', {
      scheduleEntityType: 'agent',
    });

    expect(containerProps.current.queryParams).toEqual({
      schedule_id: '4',
      run_outcome: 'failed,skipped',
      trigger: 'test',
      version_id: '9',
    });
    expect(filterSummary('status')).toContain('2 selected');
    expect(filterSummary('event')).toContain('Test');
  });

  it('ticking two statuses writes both to the URL, and Clear filters resets every filter', () => {
    renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });
    expect(screen.queryByTestId('run-history-clear-filters-button')).not.toBeInTheDocument();

    openFilter('status');
    tickFilterOption('status', 'failed');
    tickFilterOption('status', 'skipped');
    expect(containerProps.current.queryParams).toEqual({ run_outcome: 'failed,skipped' });
    expect(filterSummary('status')).toContain('2 selected');

    fireEvent.click(screen.getByTestId('run-history-clear-filters-button'));
    expect(containerProps.current.queryParams).toEqual({});
  });

  it('unticking the last option of a filter removes its param', () => {
    renderAt('/agents/all/127/history?run_outcome=failed', { scheduleEntityType: 'agent' });

    openFilter('status');
    tickFilterOption('status', 'failed');

    expect(containerProps.current.queryParams).toEqual({});
  });

  it('ticking All clears the other ticks of the filter', () => {
    renderAt('/agents/all/127/history?run_outcome=failed,skipped', { scheduleEntityType: 'agent' });

    openFilter('status');
    fireEvent.click(screen.getByTestId('run-history-filter-status-option-all-checkbox'));

    expect(containerProps.current.queryParams).toEqual({});
    expect(filterSummary('status')).toContain('All');
  });

  it('sends a Scheduled event as trigger=cron', () => {
    renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });

    openFilter('event');
    tickFilterOption('event', 'cron');

    expect(containerProps.current.queryParams).toEqual({ trigger: 'cron' });
  });

  it.each([
    ['chat', 'Chat'],
    ['api', 'API'],
    ['mcp', 'MCP'],
  ])('sends execution_type=%s for the %s option, not a run trigger', (value, label) => {
    renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });

    openFilter('event');
    tickFilterOption('event', value);

    expect(containerProps.current.queryParams).toEqual({ execution_type: value });
    expect(filterSummary('event')).toContain(label);
  });

  it('Chat and Scheduled together list both kinds: trigger and execution_type are sent side by side', () => {
    renderAt('/agents/all/127/history?trigger=chat,cron', { scheduleEntityType: 'agent' });

    expect(containerProps.current.queryParams).toEqual({ trigger: 'cron', execution_type: 'chat' });
    expect(filterSummary('event')).toContain('2 selected');
  });

  it('keeps Status, Version and Schedule filters enabled for Chat, API and MCP runs', () => {
    renderAt('/agents/all/127/history?trigger=api&run_outcome=failed&schedule_id=4&version_id=9', {
      scheduleEntityType: 'agent',
    });

    expect(containerProps.current.queryParams).toEqual({
      execution_type: 'api',
      run_outcome: 'failed',
      schedule_id: '4',
      version_id: '9',
    });
    ['schedule', 'status', 'version'].forEach(name => {
      expect(screen.getByTestId(`run-history-filter-${name}-button`)).toBeEnabled();
    });
  });

  it('reads trigger=chat from the link and Clear filters resets it', () => {
    renderAt('/agents/all/127/history?trigger=chat', { scheduleEntityType: 'agent' });
    expect(containerProps.current.queryParams).toEqual({ execution_type: 'chat' });

    fireEvent.click(screen.getByTestId('run-history-clear-filters-button'));
    expect(containerProps.current.queryParams).toEqual({});
  });

  it('ignores an unknown trigger and an unknown status in the link', () => {
    renderAt('/agents/all/127/history?trigger=bogus&run_outcome=bogus', { scheduleEntityType: 'agent' });

    expect(containerProps.current.queryParams).toEqual({});
    openFilter('event');
    ['cron', 'manual', 'webhook', 'test', 'chat', 'api', 'mcp'].forEach(value =>
      expect(screen.getByTestId(`run-history-filter-event-option-${value}-checkbox`)).toBeInTheDocument(),
    );
  });

  it('marks API and MCP as not recorded while the admin switch is off, and still sends them', () => {
    renderAt('/agents/all/127/history?trigger=api', { scheduleEntityType: 'agent' });

    openFilter('event');
    ['api', 'mcp'].forEach(value =>
      expect(screen.getByTestId(`run-history-filter-event-option-${value}-checkbox-hint`)).toHaveTextContent(
        'Not recorded',
      ),
    );
    ['cron', 'manual', 'webhook', 'test', 'chat'].forEach(value =>
      expect(screen.queryByTestId(`run-history-filter-event-option-${value}-checkbox-hint`)).toBeNull(),
    );
    // Runs recorded before the switch went off still match
    expect(containerProps.current.queryParams).toEqual({ execution_type: 'api' });
  });

  it('explains the not recorded hint in a tooltip', async () => {
    renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });

    openFilter('event');
    fireEvent.mouseOver(screen.getByTestId('run-history-filter-event-option-api-checkbox-hint'));

    expect(await screen.findByRole('tooltip')).toHaveTextContent('Recording of API and MCP runs is off');
  });

  it('shows API and MCP without a hint while the admin switch is on', () => {
    globalThis.elitea_ui_config = { record_api_runs: true };
    try {
      renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });
      openFilter('event');
    } finally {
      delete globalThis.elitea_ui_config;
    }

    ['api', 'mcp'].forEach(value =>
      expect(screen.queryByTestId(`run-history-filter-event-option-${value}-checkbox-hint`)).toBeNull(),
    );
  });

  const renderWithConfig = (config, url = '/agents/all/127/history') => {
    globalThis.elitea_ui_config = config;
    try {
      renderAt(url, { scheduleEntityType: 'agent' });
    } finally {
      delete globalThis.elitea_ui_config;
    }
  };

  it.each([
    [30, 'API and MCP runs older than 30 days are deleted every night.'],
    [1, 'API and MCP runs older than 1 day are deleted every night.'],
  ])('says how long API and MCP runs are kept (%i days)', async (days, text) => {
    renderWithConfig({ record_api_runs: true, record_api_runs_retention_days: days });

    const hint = screen.getByTestId('run-history-retention-hint');
    expect(hint).toHaveTextContent(text);
    fireEvent.mouseOver(hint);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('working share link');
  });

  it('keeps the line while recording is off: runs recorded earlier are still deleted', () => {
    renderWithConfig({ record_api_runs: false, record_api_runs_retention_days: 30 });

    expect(screen.getByTestId('run-history-retention-hint')).toBeInTheDocument();
  });

  it.each([
    ['retention off', { record_api_runs: true, record_api_runs_retention_days: 0 }, undefined],
    ['retention missing', { record_api_runs: true }, undefined],
    ['a schedule filter', { record_api_runs_retention_days: 30 }, '/agents/all/127/history?schedule_id=4'],
    ['Chat only', { record_api_runs_retention_days: 30 }, '/agents/all/127/history?trigger=chat'],
    ['Scheduled only', { record_api_runs_retention_days: 30 }, '/agents/all/127/history?trigger=cron'],
  ])('shows no retention line with %s', (_name, config, url) => {
    renderWithConfig(config, url);

    expect(screen.queryByTestId('run-history-retention-hint')).toBeNull();
  });

  it('shows the line when the filter names API', () => {
    renderWithConfig({ record_api_runs_retention_days: 30 }, '/agents/all/127/history?trigger=api,chat');

    expect(screen.getByTestId('run-history-retention-hint')).toBeInTheDocument();
  });

  it('a link with execution_type alone sends no filter', () => {
    renderAt('/agents/all/127/history?execution_type=chat', { scheduleEntityType: 'agent' });

    expect(containerProps.current.queryParams).toEqual({});
  });

  it('histories without schedules still draw the Schedule/Webhook filter, showing All (design)', () => {
    const { rows, webhookRows } = scheduleList;
    scheduleList.rows = [];
    scheduleList.webhookRows = [];
    try {
      renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });
    } finally {
      scheduleList.rows = rows;
      scheduleList.webhookRows = webhookRows;
    }

    // The design draws the Schedule/Webhook filter on every agent and pipeline, showing All with no schedule
    expect(screen.getByTestId('run-history-filter-schedule-button')).toHaveTextContent('All');
    expect(screen.getByTestId('run-history-filter-status-button')).toBeInTheDocument();
    // The Schedule/Webhook column is always drawn for an agent; a row without a schedule shows a hyphen
    const scheduleColumn = containerProps.current.extraColumns.find(column => column.id === 'schedule');
    expect(scheduleColumn).toBeDefined();
    expect(scheduleColumn.render({ schedule_run: null })).toBe('—');
    // The page still asks for the agent's schedules, so a run that has one can link its name
    expect(scheduleList.args).toMatchObject({ entityType: 'agent', skip: false });
  });
});

describe('RunHistoryPage status column', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('shows the server run_status of a chat row as its label, not a hyphen', () => {
    renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });

    const statusColumn = containerProps.current.extraColumns.find(column => column.id === 'status');
    render(<>{statusColumn.render({ schedule_run: null, run_status: 'failed' })}</>);

    expect(screen.getByTestId('run-status-cell')).toHaveTextContent('Failed');
  });

  it('shows a dash when the row has neither a schedule run nor a run_status', () => {
    renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });

    const statusColumn = containerProps.current.extraColumns.find(column => column.id === 'status');
    render(<>{statusColumn.render({ schedule_run: null, run_status: null })}</>);

    expect(screen.queryByTestId('run-status-cell')).not.toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});

describe('RunHistoryPage complexity filter (BE-2)', () => {
  afterEach(() => cleanup());

  afterEach(() => {
    complexitySwitch.on = false;
    complexitySwitch.known = true;
  });

  it('is not drawn while the platform complexity switch is off', () => {
    renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });

    expect(screen.queryByTestId('run-history-filter-complexity-button')).not.toBeInTheDocument();
    expect(containerProps.current.queryParams).toEqual({});
  });

  it('is drawn with its five labels once the switch is on, showing All', () => {
    complexitySwitch.on = true;
    renderAt('/agents/all/127/history', { scheduleEntityType: 'agent' });

    expect(screen.getByTestId('run-history-filter-complexity-button')).toHaveTextContent('All');
    openFilter('complexity');
    ['L', 'M', 'H', 'X', 'not_scored'].forEach(value =>
      expect(
        screen.getByTestId(`run-history-filter-complexity-option-${value}-checkbox`),
      ).toBeInTheDocument(),
    );
  });

  it('sends a ticked complexity label to the list as complexity, with the five labels as options', () => {
    complexitySwitch.on = true;
    renderAt('/agents/all/127/history?complexity=L,not_scored', { scheduleEntityType: 'agent' });

    expect(containerProps.current.queryParams).toEqual({ complexity: 'L,not_scored' });
  });

  it('drops a complexity value the server does not know from a hand-edited link', () => {
    complexitySwitch.on = true;
    renderAt('/agents/all/127/history?complexity=bogus', { scheduleEntityType: 'agent' });

    expect(containerProps.current.queryParams).toEqual({});
  });

  // #7784 review: settings and permissions load after the first render, and an editor's link must not fetch an
  // unfiltered list first and then remount into the filtered one
  it('mounts the list once, with the link filter, when access finishes loading for an editor', () => {
    complexitySwitch.known = false;
    mounts.length = 0;
    renderAt('/agents/all/127/history?complexity=H', { scheduleEntityType: 'agent' });

    expect(mounts).toEqual([]);

    act(() => complexitySwitch.finishLoading(true));

    expect(mounts).toEqual([{ complexity: 'H' }]);
  });

  it('mounts the list once, without the link filter, when access finishes loading for a viewer', () => {
    complexitySwitch.known = false;
    mounts.length = 0;
    renderAt('/agents/all/127/history?complexity=H', { scheduleEntityType: 'agent' });

    act(() => complexitySwitch.finishLoading(false));

    expect(mounts).toEqual([{}]);
  });

  // #7784: a viewer has no Complexity column, so a ?complexity= link must not filter its runs
  it('sends no complexity filter from a link, and shows no Clear filters, without the column', () => {
    complexitySwitch.on = false;
    renderAt('/agents/all/127/history?complexity=H', { scheduleEntityType: 'agent' });

    expect(containerProps.current.queryParams).toEqual({});
    expect(screen.queryByTestId('run-history-clear-filters-button')).not.toBeInTheDocument();
  });
});
