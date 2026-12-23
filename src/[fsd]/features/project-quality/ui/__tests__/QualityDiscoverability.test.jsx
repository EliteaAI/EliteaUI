// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useDiscoveryChecksQuery } from '@/[fsd]/features/settings/api/discoveryCheckApi';
import {
  AnalyticsTestWrapper,
  RouterHistoryProbe,
} from '@/[fsd]/features/settings/ui/analytics/__tests__/_testHelpers';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import QualityDiscoverability from '../discoverability/QualityDiscoverability';

vi.hoisted(async () => {
  const { installGlobalStubs } =
    await import('@/[fsd]/features/settings/ui/analytics/__tests__/_testHelpers');
  installGlobalStubs();
});

vi.mock('@/[fsd]/features/settings/api/discoveryCheckApi', () => ({ useDiscoveryChecksQuery: vi.fn() }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 3,
  useDebounceValue: value => value,
}));
vi.mock('@/[fsd]/shared/ui', async importOriginal => ({
  ...(await importOriginal()),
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
vi.mock('@/[fsd]/features/settings/ui/discoverability', () => ({
  DiscoveryCheckChip: props => <span data-testid="row-check">{props.check}</span>,
  DiscoverySwitch: props => (
    <div
      data-testid="row-discovery-switch"
      data-disabled={String(props.disabled)}
    />
  ),
}));

const META = { filled: true, model_stage: true, stalled: false, discovery_enabled: true };
const COUNTS = { ok: 6, needs_rework: 3, pending: 1, not_checked: 0 };
const ROW = {
  entity_type: 'application',
  kind: 'agent',
  entity_id: 7,
  version_id: 70,
  name: 'Code Review Bot',
  check: 'needs_rework',
  checked_at: '2026-11-16T10:24:01+00:00',
  discovery_off: false,
  frozen: false,
};

const mockData = (data, extra = {}) =>
  useDiscoveryChecksQuery.mockReturnValue({
    currentData: data,
    isFetching: false,
    isError: false,
    ...extra,
  });

const renderAt = (url = '/settings/project-quality?tab=discoverability') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <AnalyticsTestWrapper>
        <QualityDiscoverability />
        <RouterHistoryProbe />
      </AnalyticsTestWrapper>
    </MemoryRouter>,
  );

const lastArgs = () => useDiscoveryChecksQuery.mock.lastCall[0];
const search = () => new URLSearchParams(screen.getByTestId('history-location').getAttribute('data-search'));

describe('QualityDiscoverability', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    account.permissions = [];
  });
  afterEach(cleanup);

  it('draws the statistics and a row per entity, with no Kind column', () => {
    mockData({ meta: META, counts: COUNTS, total: 1, rows: [ROW] });
    renderAt();
    expect(screen.getByTestId('quality-discoverability-summary')).toHaveTextContent('of 10 · 60%');
    expect(screen.getAllByTestId('quality-discoverability-table-row')).toHaveLength(1);
    expect(screen.getByText('10 entities')).toBeInTheDocument();
    expect(screen.queryByText('Kind')).not.toBeInTheDocument();
    expect(screen.getByTestId('quality-discoverability-entity-link')).toHaveTextContent('Code Review Bot');
  });

  it('asks the server with the list state of the address', () => {
    mockData({ meta: META, counts: COUNTS, total: 100, rows: [ROW] });
    renderAt(
      '/settings/project-quality?tab=discoverability&kind=agent&check=ok&search=bot&sort_by=name&sort_order=desc&page=2&rows=50',
    );
    expect(lastArgs()).toMatchObject({
      projectId: 3,
      kind: 'agent',
      check: 'ok',
      search: 'bot',
      sortBy: 'name',
      sortOrder: 'desc',
      limit: 50,
      offset: 100,
    });
  });

  it.each([
    ['agent', 'Rework Agents'],
    ['pipeline', 'Rework Pipelines'],
    ['skill', 'Rework Skills'],
    ['toolkit', 'Rework Toolkits'],
    ['mcp', 'Rework MCPs'],
  ])('turns the «%s» chip into its kind with Needs rework, kept in the address', (kind, label) => {
    mockData({ meta: META, counts: COUNTS, total: 3, rows: [ROW] });
    renderAt();
    const chip = screen.getByTestId(`quality-discoverability-needs-chip-${kind}`);
    expect(chip).toHaveTextContent(label);
    fireEvent.click(chip);
    expect(search().get('need')).toBe(kind);
    expect(search().get('tab')).toBe('discoverability');
    expect(lastArgs()).toMatchObject({ kind, check: 'needs_rework' });
    expect(screen.getByText('3 of 10 entities')).toBeInTheDocument();
    // the kind filter shows the chip's kind, not «All kinds»
    expect(screen.getByTestId('quality-discoverability-kind')).toHaveValue(kind);
    fireEvent.click(screen.getByTestId(`quality-discoverability-needs-chip-${kind}`));
    expect(search().has('need')).toBe(false);
  });

  it('shows a «What needs you» chip only when some entity of its kind needs rework', () => {
    // the list answers by the kind asked: only skills and MCP servers have something to rework
    useDiscoveryChecksQuery.mockImplementation(args => ({
      currentData: {
        meta: META,
        counts: COUNTS,
        total: ['skill', 'mcp'].includes(args.kind) ? 2 : 0,
        rows: [],
      },
      isFetching: false,
      isError: false,
    }));
    renderAt();
    const shown = ['agent', 'pipeline', 'skill', 'toolkit', 'mcp'].filter(
      kind => screen.queryByTestId(`quality-discoverability-needs-chip-${kind}`) !== null,
    );
    expect(shown).toEqual(['skill', 'mcp']);
  });

  it('shows no «What needs you» row at all when nothing needs rework', () => {
    useDiscoveryChecksQuery.mockImplementation(() => ({
      currentData: { meta: META, counts: COUNTS, total: 0, rows: [] },
      isFetching: false,
      isError: false,
    }));
    renderAt();
    expect(screen.queryByTestId('quality-discoverability-needs')).not.toBeInTheDocument();
  });

  it('keeps the chip in use, so it can be taken off', () => {
    useDiscoveryChecksQuery.mockImplementation(() => ({
      currentData: { meta: META, counts: COUNTS, total: 0, rows: [] },
      isFetching: false,
      isError: false,
    }));
    renderAt('/settings/project-quality?tab=discoverability&need=pipeline');
    expect(screen.getByTestId('quality-discoverability-needs-chip-pipeline')).toBeInTheDocument();
    expect(screen.queryByTestId('quality-discoverability-needs-chip-agent')).not.toBeInTheDocument();
  });

  it('opens with the chip an Overview link asked for', () => {
    mockData({ meta: META, counts: COUNTS, total: 3, rows: [ROW] });
    renderAt('/settings/project-quality?tab=discoverability&need=pipeline');
    expect(lastArgs()).toMatchObject({ kind: 'pipeline', check: 'needs_rework' });
    expect(screen.getByTestId('quality-discoverability-needs-chip-pipeline')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('filters by a part of the bar, dropping the chip', () => {
    mockData({ meta: META, counts: COUNTS, total: 6, rows: [ROW] });
    renderAt('/settings/project-quality?tab=discoverability&need=agent');
    fireEvent.click(
      screen.getByText(/passed/i, { selector: '[data-testid="quality-discoverability-parts"] *' }),
    );
    expect(search().get('check')).toBe('ok');
    expect(search().has('need')).toBe(false);
  });

  it('changes the filters and the search in the address and goes back to the first page', () => {
    mockData({ meta: META, counts: COUNTS, total: 100, rows: [ROW] });
    renderAt('/settings/project-quality?tab=discoverability&page=3');
    fireEvent.change(screen.getByTestId('quality-discoverability-kind'), { target: { value: 'pipeline' } });
    expect(search().get('kind')).toBe('pipeline');
    expect(search().has('page')).toBe(false);
    fireEvent.change(screen.getByTestId('quality-discoverability-search'), { target: { value: 'flow' } });
    expect(search().get('search')).toBe('flow');
  });

  it('enables the Auto-discovery switch by the row permission', () => {
    mockData({ meta: META, counts: COUNTS, total: 1, rows: [ROW] });
    renderAt();
    expect(screen.getByTestId('row-discovery-switch')).toHaveAttribute('data-disabled', 'true');
  });

  it('shows the notes of the check and the error', () => {
    mockData({
      meta: { ...META, filled: false, model_stage: false, stalled: true },
      counts: COUNTS,
      total: 0,
      rows: [],
    });
    renderAt();
    expect(screen.getAllByRole('alert')).toHaveLength(3);
    cleanup();
    mockData(undefined, { isError: true });
    renderAt();
    expect(screen.getByText('Failed to load discoverability checks.')).toBeInTheDocument();
  });

  it('shows only the note when auto-discovery is off', () => {
    mockData({ meta: { ...META, discovery_enabled: false }, counts: COUNTS, total: 0, rows: [] });
    renderAt();
    expect(screen.getByTestId('quality-discoverability-off')).toBeInTheDocument();
    expect(screen.queryByTestId('quality-discoverability-table')).not.toBeInTheDocument();
  });
});
