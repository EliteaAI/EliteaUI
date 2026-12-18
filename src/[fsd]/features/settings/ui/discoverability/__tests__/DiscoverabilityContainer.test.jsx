// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useDiscoveryChecksQuery } from '@/[fsd]/features/settings/api/discoveryCheckApi';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import { AnalyticsTestWrapper, RouterHistoryProbe } from '../../analytics/__tests__/_testHelpers';
import DiscoverabilityContainer from '../DiscoverabilityContainer';

vi.hoisted(async () => {
  const { installGlobalStubs } = await import('../../analytics/__tests__/_testHelpers');
  installGlobalStubs();
});

vi.mock('@/[fsd]/features/settings/api/discoveryCheckApi', () => ({ useDiscoveryChecksQuery: vi.fn() }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 3,
  useDebounceValue: value => value,
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  AppLink: props => (
    <a
      href={props.to}
      data-testid={props['data-testid']}
    >
      {props.children}
    </a>
  ),
}));
vi.mock('@/[fsd]/shared/ui/select', () => ({
  SingleSelect: props => (
    <select
      data-testid={props['data-testid']}
      value={props.value}
      onChange={event => props.onValueChange(event.target.value)}
    >
      {props.options.map(option => (
        <option
          key={option.value}
          value={option.value}
        >
          {option.label}
        </option>
      ))}
    </select>
  ),
}));
vi.mock('@/components/SearchInput', () => ({
  default: props => (
    <input
      data-testid={props.testId}
      value={props.search}
      onChange={props.onChangeSearch}
    />
  ),
}));
const account = vi.hoisted(() => ({ permissions: [] }));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({ checkPermission: permission => account.permissions.includes(permission) }),
}));
vi.mock('../components/DiscoverySwitch', () => ({
  default: props => (
    <div
      data-testid="row-discovery-switch"
      data-toolkit-id={props.toolkitId}
      data-application-id={props.applicationId}
      data-version-id={props.versionId}
      data-off={String(props.listedState.discovery_off)}
      data-frozen={String(props.listedState.frozen)}
      data-disabled={String(props.disabled)}
    />
  ),
}));
// The real table is exercised elsewhere; a thin double keeps the analytics barrel out of the graph
vi.mock('@/[fsd]/features/settings/ui/analytics', () => ({
  AnalyticsBreakdownTable: props => (
    <div data-testid={props.testId}>
      {props.titleAction}
      {props.subtitle}
      {props.columns
        .filter(column => column.sortable !== false)
        .map(column => (
          <button
            key={column.key}
            data-testid={`sort-${column.key}`}
            onClick={() => props.onSort(column.sortKey ?? column.key)}
          />
        ))}
      {props.rows.map(row => (
        <div
          key={row.key}
          data-testid="row"
        >
          {props.columns.map(column => (
            <div
              key={column.key}
              data-testid={`cell-${column.key}`}
            >
              {column.render ? column.render(row) : row[column.key]}
            </div>
          ))}
        </div>
      ))}
      {props.footer}
    </div>
  ),
}));

const META = { discovery_enabled: true, filled: true, model_stage: true };
const COUNTS = { needs_rework: 26, pending: 3, not_checked: 0, ok: 412 };
const ROWS = [
  {
    entity_type: 'application',
    entity_id: 7,
    kind: 'agent',
    name: 'Jira helper',
    check: 'needs_rework',
    checked_at: '2026-12-11T10:02:00',
  },
  { entity_type: 'application', entity_id: 8, kind: 'pipeline', name: 'Release notes', check: 'pending' },
  { entity_type: 'toolkit', entity_id: 7, kind: 'toolkit', name: 'GitHub', check: 'ok' },
  { entity_type: 'toolkit', entity_id: 9, kind: 'mcp', name: 'Docs MCP', check: 'not_checked' },
  { entity_type: 'skill', entity_id: 4, kind: 'skill', name: 'pdf-tools', check: 'needs_rework' },
];

const mockData = data => useDiscoveryChecksQuery.mockReturnValue({ data, isFetching: false, isError: false });

const renderAt = (url = '/settings/discoverability') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <AnalyticsTestWrapper>
        <DiscoverabilityContainer />
        <RouterHistoryProbe />
      </AnalyticsTestWrapper>
    </MemoryRouter>,
  );

const lastArgs = () => useDiscoveryChecksQuery.mock.lastCall[0];
const locationSearch = () => screen.getByTestId('history-location').dataset.search;
const cellTexts = column => screen.getAllByTestId(`cell-${column}`).map(cell => cell.textContent);

const SWITCH_ROWS = [
  { ...ROWS[0], discovery_off: true, version_id: 70 },
  { ...ROWS[2], discovery_off: false, version_id: null },
  { ...ROWS[4], discovery_off: null, version_id: null },
];
const switchOf = position => screen.getAllByTestId('row-discovery-switch')[position].dataset;

describe('Discoverability settings page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    account.permissions = ['models.applications.version.update', 'models.applications.tool.update'];
  });
  afterEach(cleanup);

  it('offers the auto-discovery switch of each agent version and toolkit, and none for a skill', () => {
    mockData({ rows: SWITCH_ROWS, total: 3, counts: COUNTS, meta: META });
    renderAt();

    expect(screen.getAllByTestId('row-discovery-switch')).toHaveLength(2);
    expect(switchOf(0)).toMatchObject({
      applicationId: '7',
      versionId: '70',
      off: 'true',
      disabled: 'false',
    });
    expect(switchOf(0).toolkitId).toBeUndefined();
    expect(switchOf(1)).toMatchObject({ toolkitId: '7', off: 'false', disabled: 'false' });
  });

  it('makes a switch read-only for someone who may not update that kind of entity', () => {
    account.permissions = ['models.applications.tool.update'];
    mockData({ rows: SWITCH_ROWS, total: 3, counts: COUNTS, meta: META });
    renderAt();

    expect(switchOf(0).disabled).toBe('true');
    expect(switchOf(1).disabled).toBe('false');
  });

  it('tells the switch which rows belong to a published version', () => {
    const rows = [
      { ...SWITCH_ROWS[0], frozen: true },
      { ...SWITCH_ROWS[1], frozen: false },
    ];
    mockData({ rows, total: 2, counts: COUNTS, meta: META });
    renderAt();

    expect(switchOf(0).frozen).toBe('true');
    expect(switchOf(1).frozen).toBe('false');
  });

  it('counts a single entity in the singular', () => {
    mockData({ rows: ROWS.slice(0, 1), total: 1, counts: COUNTS, meta: META });
    renderAt();

    expect(screen.getByTestId('discoverability-total')).toHaveTextContent(/^1 entity\b/);
  });

  it('lists entities with their kind, check word and last check time, linked to their editors', () => {
    mockData({ rows: ROWS, total: 5, counts: COUNTS, meta: META });
    renderAt();

    expect(screen.getByTestId('discoverability-intro')).toHaveTextContent(
      'Chats find and use these on their own only when their name and description pass the check. Fix one by opening it and reworking its description, or ask its author.',
    );
    expect(screen.getAllByTestId('row')).toHaveLength(5);
    expect(cellTexts('kind')).toEqual(['Agent', 'Pipeline', 'Toolkit', 'MCP server', 'Skill']);
    expect(cellTexts('check')).toEqual([
      'Needs rework',
      'Being checked',
      'Passed',
      'Not checked yet',
      'Needs rework',
    ]);
    expect(cellTexts('checked_at')).toEqual(['Dec 11, 2026 10:02', '—', '—', '—', '—']);
    expect(
      screen.getAllByTestId('discoverability-entity-link').map(link => link.getAttribute('href')),
    ).toEqual([
      '/agents/all/7?viewMode=owner&name=Jira+helper',
      '/pipelines/all/8?viewMode=owner&name=Release+notes',
      '/toolkits/all/7?viewMode=owner&name=GitHub',
      '/mcps/all/9?viewMode=owner&name=Docs+MCP',
      '/skills/all/4?viewMode=owner&name=pdf-tools',
    ]);
    expect(screen.getByTestId('discoverability-total')).toHaveTextContent('5 entities');
    within(screen.getAllByTestId('cell-check')[0]).getByTestId('WarningAmberIcon');
  });

  it('asks for the first page sorted by check ascending, with no filters', () => {
    mockData({ rows: ROWS, total: 5, counts: COUNTS, meta: META });
    renderAt();

    expect(lastArgs()).toEqual({
      projectId: 3,
      kind: undefined,
      check: undefined,
      search: '',
      sortBy: 'check',
      sortOrder: 'asc',
      limit: 20,
      offset: 0,
    });
  });

  it('shows the counts as plain text beside the total, with Not checked yet only when there are any', () => {
    mockData({ rows: ROWS, total: 5, counts: COUNTS, meta: META });
    renderAt();

    expect(screen.getByTestId('discoverability-summary-needs_rework')).toHaveTextContent('Needs rework 26');
    expect(screen.getByTestId('discoverability-summary-pending')).toHaveTextContent('Being checked 3');
    expect(screen.getByTestId('discoverability-summary-ok')).toHaveTextContent('Passed 412');
    expect(screen.queryByTestId('discoverability-summary-not_checked')).not.toBeInTheDocument();

    cleanup();
    mockData({ rows: ROWS, total: 5, counts: { ...COUNTS, not_checked: 4 }, meta: META });
    renderAt();
    expect(screen.getByTestId('discoverability-summary-not_checked')).toHaveTextContent('Not checked yet 4');
  });

  it('filters by the check picked in the select and returns to page one, and a count is not a control', () => {
    mockData({ rows: ROWS, total: 80, counts: COUNTS, meta: META });
    renderAt('/settings/discoverability?page=2');
    expect(lastArgs().offset).toBe(40);

    fireEvent.click(screen.getByTestId('discoverability-summary-pending'));
    expect(lastArgs().offset).toBe(40);

    fireEvent.change(screen.getByTestId('discoverability-check-select'), { target: { value: 'pending' } });

    expect(lastArgs()).toMatchObject({ check: 'pending', offset: 0 });
    expect(locationSearch()).toBe('?check=pending');
    expect(screen.getByTestId('discoverability-check-select')).toHaveValue('pending');
  });

  it('filters by kind and check from the selects and clears a filter with All', () => {
    mockData({ rows: ROWS, total: 5, counts: COUNTS, meta: META });
    renderAt();

    fireEvent.change(screen.getByTestId('discoverability-kind-select'), { target: { value: 'mcp' } });
    fireEvent.change(screen.getByTestId('discoverability-check-select'), { target: { value: 'ok' } });
    expect(lastArgs()).toMatchObject({ kind: 'mcp', check: 'ok' });
    expect(locationSearch()).toBe('?kind=mcp&check=ok');

    fireEvent.change(screen.getByTestId('discoverability-kind-select'), { target: { value: 'all' } });
    expect(lastArgs()).toMatchObject({ kind: undefined, check: 'ok' });
    expect(locationSearch()).toBe('?check=ok');
  });

  it('offers every kind and check in the selects', () => {
    mockData({ rows: ROWS, total: 5, counts: COUNTS, meta: META });
    renderAt();

    const optionLabels = testId =>
      within(screen.getByTestId(testId))
        .getAllByRole('option')
        .map(option => option.textContent);
    expect(optionLabels('discoverability-kind-select')).toEqual([
      'All kinds',
      'Agent',
      'Pipeline',
      'Toolkit',
      'MCP server',
      'Skill',
    ]);
    expect(optionLabels('discoverability-check-select')).toEqual([
      'All checks',
      'Needs rework',
      'Being checked',
      'Passed',
      'Not checked yet',
    ]);
  });

  it('searches by name and sorts by a clicked column', () => {
    mockData({ rows: ROWS, total: 5, counts: COUNTS, meta: META });
    renderAt();

    fireEvent.change(screen.getByTestId('discoverability-search-input'), { target: { value: 'jira' } });
    expect(lastArgs()).toMatchObject({ search: 'jira' });

    fireEvent.click(screen.getByTestId('sort-name'));
    expect(lastArgs()).toMatchObject({ sortBy: 'name', sortOrder: 'asc' });
    fireEvent.click(screen.getByTestId('sort-name'));
    expect(lastArgs()).toMatchObject({ sortBy: 'name', sortOrder: 'desc' });
  });

  it('restores filters, sort and page from the URL and ignores unknown values', () => {
    mockData({ rows: ROWS, total: 500, counts: COUNTS, meta: META });
    renderAt(
      '/settings/discoverability?kind=skill&check=bogus&sort_by=checked_at&sort_order=desc&page=1&rows=50',
    );

    expect(lastArgs()).toEqual({
      projectId: 3,
      kind: 'skill',
      check: undefined,
      search: '',
      sortBy: 'checked_at',
      sortOrder: 'desc',
      limit: 50,
      offset: 50,
    });
  });

  it('says discovery is off for the project and shows no table', () => {
    mockData({ rows: [], total: 0, counts: COUNTS, meta: { ...META, discovery_enabled: false } });
    renderAt();

    expect(screen.getByTestId('discoverability-discovery-off')).toHaveTextContent(
      'Capability discovery is turned off for this project.',
    );
    expect(screen.queryByTestId('discoverability-table')).not.toBeInTheDocument();
    expect(screen.queryByTestId('discoverability-summary-needs_rework')).not.toBeInTheDocument();
    expect(screen.queryByTestId('discoverability-not-filled')).not.toBeInTheDocument();
  });

  it('notes a project whose first check has not completed', () => {
    mockData({ rows: ROWS, total: 5, counts: COUNTS, meta: { ...META, filled: false } });
    renderAt();

    expect(screen.getByTestId('discoverability-not-filled')).toHaveTextContent(
      "Nothing is left out until this project's first check completes.",
    );
    expect(screen.queryByTestId('discoverability-rules-only')).not.toBeInTheDocument();
    expect(screen.getByTestId('discoverability-table')).toBeInTheDocument();
  });

  it('notes that only the basic rules apply without a model', () => {
    mockData({ rows: ROWS, total: 5, counts: COUNTS, meta: { ...META, model_stage: false } });
    renderAt();

    expect(screen.getByTestId('discoverability-rules-only')).toHaveTextContent(
      'Only the basic rules apply: no model is available for the check.',
    );
    expect(screen.queryByTestId('discoverability-not-filled')).not.toBeInTheDocument();
  });

  it('says when the check could not run and will retry', () => {
    mockData({ rows: ROWS, total: 5, counts: COUNTS, meta: { ...META, stalled: true } });
    renderAt();

    expect(screen.getByTestId('discoverability-stalled')).toHaveTextContent(
      "The check couldn't run just now and will be checked again shortly.",
    );
    expect(screen.getByTestId('discoverability-table')).toBeInTheDocument();
  });

  it('shows no notes for a filled project with a model', () => {
    mockData({ rows: ROWS, total: 5, counts: COUNTS, meta: META });
    renderAt();

    expect(screen.queryByTestId('discoverability-discovery-off')).not.toBeInTheDocument();
    expect(screen.queryByTestId('discoverability-not-filled')).not.toBeInTheDocument();
    expect(screen.queryByTestId('discoverability-rules-only')).not.toBeInTheDocument();
    expect(screen.queryByTestId('discoverability-stalled')).not.toBeInTheDocument();
  });
});
