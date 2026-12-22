// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAnalyticsComplexityQuery } from '@/[fsd]/features/settings/api/analyticsApi';
import {
  AnalyticsTestWrapper,
  RouterHistoryProbe,
} from '@/[fsd]/features/settings/ui/analytics/__tests__/_testHelpers';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import QualityComplexity from '../complexity/QualityComplexity';

vi.hoisted(async () => {
  const { installGlobalStubs } =
    await import('@/[fsd]/features/settings/ui/analytics/__tests__/_testHelpers');
  installGlobalStubs();
});

vi.mock('@/[fsd]/features/settings/api/analyticsApi', () => ({
  useAnalyticsComplexityQuery: vi.fn(),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 3,
  useSelectedProjectName: () => 'My Project',
  useDebounceValue: value => value,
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
vi.mock('@/[fsd]/shared/ui/tooltip', () => ({ InfoTooltip: props => <div data-testid={props.testId} /> }));
vi.mock('@/components/SearchInput', () => ({
  default: props => (
    <input
      data-testid={props.testId}
      value={props.search}
      onChange={props.onChangeSearch}
    />
  ),
}));
vi.mock('@/assets/refresh-icon.svg?react', () => ({ default: () => null }));

const META = {
  enabled: true,
  thresholds_source: 'default',
  as_of: '2026-11-16T10:24:01+00:00',
  thresholds_computed_at: '2026-11-16T02:41:00+00:00',
  stale: false,
};

const ROW = {
  entity_id: 7,
  entity_project_id: 3,
  entity_type: 'application',
  entity_kind: 'agent',
  entity_name: 'Code Review Bot',
  runs: 42,
  cu_median: 12.4,
  cu_max: 61,
  breakdown: { context: 6.2, reasoning: 4.1, tools: 2.1 },
  label: 'M',
  label_pending: false,
  percentile: 71,
};

const mockData = data =>
  useAnalyticsComplexityQuery.mockReturnValue({
    currentData: data,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  });

const renderAt = (url = '/settings/project-quality?tab=complexity', slot = null) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <AnalyticsTestWrapper>
        <QualityComplexity slot={slot} />
        <RouterHistoryProbe />
      </AnalyticsTestWrapper>
    </MemoryRouter>,
  );

const lastArgs = () => useAnalyticsComplexityQuery.mock.lastCall[0];
const location = () => screen.getByTestId('history-location');

describe('QualityComplexity', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('lists the entities with their labels, the total and the legend', () => {
    mockData({ meta: META, total: 2, rows: [ROW, { ...ROW, entity_id: 9, entity_name: 'Flow' }] });
    renderAt();
    expect(screen.getAllByTestId('quality-complexity-table-row')).toHaveLength(2);
    expect(screen.getByText('2 agents & pipelines')).toBeInTheDocument();
    expect(screen.getAllByTestId('complexity-label')[0]).toHaveTextContent('Medium');
    expect(screen.getByTestId('quality-complexity-legend')).toBeInTheDocument();
    expect(screen.getByTestId('quality-complexity-default-thresholds')).toBeInTheDocument();
  });

  it('puts the period and Refresh in the header slot', () => {
    mockData({ meta: META, total: 0, rows: [] });
    const slot = document.createElement('div');
    document.body.appendChild(slot);
    renderAt(undefined, slot);
    expect(within(slot).getByTestId('quality-complexity-period')).toBeInTheDocument();
    expect(within(slot).getByTestId('complexity-refresh-button')).toBeInTheDocument();
    fireEvent.change(within(slot).getByTestId('quality-complexity-period'), { target: { value: '7' } });
    expect(location().getAttribute('data-search')).toContain('period=7');
    expect(location().getAttribute('data-search')).toContain('tab=complexity');
  });

  it('opens the detail without the tab key, carrying the list state for Back', () => {
    mockData({ meta: META, total: 1, rows: [{ ...ROW, entity_kind: 'pipeline' }] });
    renderAt('/settings/project-quality?tab=complexity&search=code&page=2');
    fireEvent.click(screen.getByText('Code Review Bot'));
    expect(location()).toHaveAttribute('data-pathname', '/settings/complexity/3/7');
    const search = new URLSearchParams(location().getAttribute('data-search'));
    expect(search.get('search')).toBe('code');
    expect(search.get('page')).toBe('2');
    expect(search.get('kind')).toBe('pipeline');
    expect(search.has('tab')).toBe(false);
  });

  it('sorts on the server and goes back to the first page', () => {
    mockData({ meta: META, total: 100, rows: [ROW] });
    renderAt('/settings/project-quality?tab=complexity&page=3');
    expect(lastArgs()).toMatchObject({ offset: 60 });
    fireEvent.click(screen.getByTestId('quality-complexity-table-sort-percentile'));
    expect(lastArgs()).toMatchObject({ sortBy: 'percentile', sortOrder: 'desc', offset: 0 });
  });

  it('reads search, sort and paging from the address and searches on the server', () => {
    mockData({ meta: META, total: 100, rows: [ROW] });
    renderAt(
      '/settings/project-quality?tab=complexity&search=bot&sort_by=runs&sort_order=asc&page=1&rows=50',
    );
    expect(lastArgs()).toMatchObject({
      search: 'bot',
      sortBy: 'runs',
      sortOrder: 'asc',
      limit: 50,
      offset: 50,
    });
    fireEvent.change(screen.getByTestId('quality-complexity-search'), { target: { value: 'flow' } });
    expect(lastArgs()).toMatchObject({ search: 'flow', offset: 0 });
  });

  it('warns when stale or truncated, and on an error', () => {
    mockData({
      meta: { ...META, thresholds_source: 'calibrated', stale: true },
      total: 0,
      rows: [],
      search_truncated: true,
    });
    renderAt();
    expect(screen.queryByTestId('quality-complexity-default-thresholds')).not.toBeInTheDocument();
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    cleanup();
    useAnalyticsComplexityQuery.mockReturnValue({
      currentData: undefined,
      isFetching: false,
      isError: true,
      refetch: vi.fn(),
    });
    renderAt();
    expect(screen.getByText('Failed to load complexity scores.')).toBeInTheDocument();
  });
});
