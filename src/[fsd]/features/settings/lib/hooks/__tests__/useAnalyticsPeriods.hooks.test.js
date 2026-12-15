// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useAnalyticsPeriods } from '../useAnalyticsPeriods.hooks.js';

const api = vi.hoisted(() => ({
  useProjectAnalyticsQuery: vi.fn(),
  useProjectAnalyticsUsageQuery: vi.fn(),
  useAnalyticsCostsQuery: vi.fn(),
}));

vi.mock('@/[fsd]/features/settings/api/analyticsApi', () => api);

// A query that has answered for its arguments, or one that is still loading them
const answered = { isFetching: false, isError: false, currentData: { kpis: {} } };
const loading = { isFetching: true, isError: false, currentData: undefined };

const answerAll = state => Object.values(api).forEach(query => query.mockReturnValue(state));

const rangeOf = day => ({
  from: new Date(`2026-03-${day}T00:00:00`),
  to: new Date(`2026-03-${day}T23:59:59`),
});

describe('useAnalyticsPeriods', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    answerAll(answered);
  });

  it('gives the pair once both periods have answered', () => {
    const range = rangeOf('12');
    const { result } = renderHook(() => useAnalyticsPeriods({ projectId: 1, range }));
    expect(result.current.pair).not.toBeNull();
    expect(result.current.pair.current.range).toBe(range);
  });

  it('gives no pair while another range loads, so the page shows loading instead of the old numbers', () => {
    const { result, rerender } = renderHook(props => useAnalyticsPeriods(props), {
      initialProps: { projectId: 1, range: rangeOf('12') },
    });
    expect(result.current.pair).not.toBeNull();

    answerAll(loading);
    rerender({ projectId: 1, range: rangeOf('13') });
    expect(result.current.pair).toBeNull();
    expect(result.current.isFetching).toBe(true);
  });

  it('gives no pair while another project loads, even for the same range', () => {
    const range = rangeOf('12');
    const { result, rerender } = renderHook(props => useAnalyticsPeriods(props), {
      initialProps: { projectId: 1, range },
    });
    expect(result.current.pair).not.toBeNull();

    answerAll(loading);
    rerender({ projectId: 2, range });
    expect(result.current.pair).toBeNull();
  });

  it('gives the pair of the new project once it has answered', () => {
    const range = rangeOf('12');
    const { result, rerender } = renderHook(props => useAnalyticsPeriods(props), {
      initialProps: { projectId: 1, range },
    });
    answerAll(loading);
    rerender({ projectId: 2, range });
    answerAll(answered);
    rerender({ projectId: 2, range });
    expect(result.current.pair).not.toBeNull();
    expect(result.current.pair.projectId).toBe(2);
  });
});
