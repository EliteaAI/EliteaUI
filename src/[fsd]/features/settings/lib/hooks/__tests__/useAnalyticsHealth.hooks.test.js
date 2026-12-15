// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useAnalyticsHealth } from '../useAnalyticsLists.hooks.js';

const api = vi.hoisted(() => ({
  useAnalyticsActivityQuery: vi.fn(),
  useAnalyticsAgentsQuery: vi.fn(),
  useAnalyticsChatsQuery: vi.fn(),
  useAnalyticsChatsSummaryQuery: vi.fn(),
  useAnalyticsCostsQuery: vi.fn(),
  useAnalyticsSkillsQuery: vi.fn(),
  useAnalyticsToolsQuery: vi.fn(),
  useAnalyticsUsersQuery: vi.fn(),
  useProjectAnalyticsQuery: vi.fn(),
}));

vi.mock('@/[fsd]/features/settings/api/analyticsApi', () => api);

const answered = {
  currentData: { rows: [], total: 0, health: [], kpis: {} },
  isFetching: false,
  isError: false,
};
const loading = { currentData: undefined, isFetching: true, isError: false };
const answerAll = state => Object.values(api).forEach(query => query.mockReturnValue(state));

const rangeOf = day => ({
  from: new Date(`2026-03-${day}T00:00:00`),
  to: new Date(`2026-03-${day}T23:59:59`),
});

describe('useAnalyticsHealth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    answerAll(answered);
  });

  it('gives the health of the range once it has answered', () => {
    const { result } = renderHook(() =>
      useAnalyticsHealth({ projectId: 1, range: rangeOf('12'), skip: false, withPrevious: true }),
    );
    expect(result.current.data).not.toBeNull();
  });

  it('gives no health while another range loads', () => {
    const { result, rerender } = renderHook(props => useAnalyticsHealth(props), {
      initialProps: { projectId: 1, range: rangeOf('12'), skip: false, withPrevious: true },
    });
    expect(result.current.data).not.toBeNull();

    answerAll(loading);
    rerender({ projectId: 1, range: rangeOf('13'), skip: false, withPrevious: true });
    expect(result.current.data).toBeNull();
    expect(result.current.isFetching).toBe(true);
  });

  it('gives no health while another project loads, even for the same range', () => {
    const range = rangeOf('12');
    const { result, rerender } = renderHook(props => useAnalyticsHealth(props), {
      initialProps: { projectId: 1, range, skip: false, withPrevious: true },
    });
    answerAll(loading);
    rerender({ projectId: 2, range, skip: false, withPrevious: true });
    expect(result.current.data).toBeNull();
  });
});
