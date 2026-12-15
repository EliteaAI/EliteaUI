// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useAnalyticsRunPage } from '../useAnalyticsRunPage.hooks.js';

const { useAnalyticsRunDetailQuery, useAnalyticsCostsQuery } = vi.hoisted(() => ({
  useAnalyticsRunDetailQuery: vi.fn(),
  useAnalyticsCostsQuery: vi.fn(),
}));

vi.mock('../../../api/analyticsApi', () => ({ useAnalyticsRunDetailQuery, useAnalyticsCostsQuery }));

const DETAIL = { kpis: {}, llm_calls: [], tool_calls: [] };
const COSTS = { kpis: { total_cost: 2 } };
const idle = { data: undefined, isFetching: false, error: undefined };

describe('useAnalyticsRunPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAnalyticsRunDetailQuery.mockReturnValue(idle);
    useAnalyticsCostsQuery.mockReturnValue(idle);
  });

  it('reads the trace and the costs of the run scope', () => {
    renderHook(() => useAnalyticsRunPage({ projectId: 1, queryArgs: { runId: 'r1' } }));

    expect(useAnalyticsRunDetailQuery).toHaveBeenCalledWith({ projectId: 1, runId: 'r1' }, { skip: false });
    expect(useAnalyticsCostsQuery).toHaveBeenCalledWith({ projectId: 1, runId: 'r1' }, { skip: false });
  });

  it.each([
    ['no project', { projectId: undefined, queryArgs: { runId: 'r1' } }],
    ['no scope', { projectId: 1, queryArgs: {} }],
  ])('reads nothing with %s', (_, args) => {
    renderHook(() => useAnalyticsRunPage(args));

    expect(useAnalyticsRunDetailQuery).toHaveBeenCalledWith(expect.anything(), { skip: true });
    expect(useAnalyticsCostsQuery).toHaveBeenCalledWith(expect.anything(), { skip: true });
  });

  it('is loading while a request is in flight and there is no page yet', () => {
    useAnalyticsRunDetailQuery.mockReturnValue({ ...idle, isFetching: true });
    const { result } = renderHook(() => useAnalyticsRunPage({ projectId: 1, queryArgs: { runId: 'r1' } }));

    expect(result.current).toMatchObject({ page: null, isLoading: true, isError: false, isMissing: false });
  });

  it('builds the page once both answers are in', () => {
    useAnalyticsRunDetailQuery.mockReturnValue({ ...idle, data: DETAIL });
    useAnalyticsCostsQuery.mockReturnValue({ ...idle, data: COSTS });
    const { result } = renderHook(() => useAnalyticsRunPage({ projectId: 1, queryArgs: { runId: 'r1' } }));

    expect(result.current.page.cost).toBe(2);
    expect(result.current).toMatchObject({ isLoading: false, isError: false });
  });

  it('calls a run with no usage (404) missing, not failed', () => {
    useAnalyticsRunDetailQuery.mockReturnValue({ ...idle, error: { status: 404 } });
    const { result } = renderHook(() => useAnalyticsRunPage({ projectId: 1, queryArgs: { runId: 'r1' } }));

    expect(result.current).toMatchObject({ isMissing: true, isError: false });
  });

  it('reports a failed read', () => {
    useAnalyticsCostsQuery.mockReturnValue({ ...idle, error: { status: 500 } });
    const { result } = renderHook(() => useAnalyticsRunPage({ projectId: 1, queryArgs: { runId: 'r1' } }));

    expect(result.current).toMatchObject({ isError: true, isMissing: false });
  });
});
