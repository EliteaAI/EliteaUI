// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useAnalyticsCollection } from '../useAnalyticsAllPages.hooks.js';

const rangeArgs = day => ({ projectId: 1, dateFrom: `2026-03-${day}`, dateTo: `2026-03-${day}` });

// A list query that has answered with one page, or one that is still loading its arguments
const answered = vi.fn(() => ({
  currentData: { rows: [{ id: 1 }], total: 1 },
  isFetching: false,
  isError: false,
}));
const loading = vi.fn(() => ({ currentData: undefined, isFetching: true, isError: false }));

describe('useAnalyticsCollection', () => {
  it('gives the pair once both periods have answered', () => {
    const { result } = renderHook(() =>
      useAnalyticsCollection({ useQuery: answered, args: rangeArgs('12'), previousArgs: rangeArgs('11') }),
    );
    expect(result.current.shown.current.rows).toEqual([{ id: 1 }]);
    expect(result.current.shown.before.rows).toEqual([{ id: 1 }]);
  });

  it('gives no pair while another range loads, so the tab shows loading instead of the old rows', () => {
    const { result, rerender } = renderHook(props => useAnalyticsCollection(props), {
      initialProps: { useQuery: answered, args: rangeArgs('12'), previousArgs: rangeArgs('11') },
    });
    expect(result.current.shown).not.toBeNull();

    rerender({ useQuery: loading, args: rangeArgs('13'), previousArgs: rangeArgs('12') });
    expect(result.current.shown).toBeNull();
    expect(result.current.isFetching).toBe(true);
  });

  it('gives no pair while another project loads, even for the same range', () => {
    const { result, rerender } = renderHook(props => useAnalyticsCollection(props), {
      initialProps: { useQuery: answered, args: rangeArgs('12'), previousArgs: rangeArgs('11') },
    });
    expect(result.current.shown).not.toBeNull();

    rerender({
      useQuery: loading,
      args: { ...rangeArgs('12'), projectId: 2 },
      previousArgs: { ...rangeArgs('11'), projectId: 2 },
    });
    expect(result.current.shown).toBeNull();
  });

  it('gives the pair of the new arguments once they have answered', () => {
    const { result, rerender } = renderHook(props => useAnalyticsCollection(props), {
      initialProps: { useQuery: answered, args: rangeArgs('12'), previousArgs: rangeArgs('11') },
    });
    rerender({ useQuery: loading, args: rangeArgs('13'), previousArgs: rangeArgs('12') });
    rerender({ useQuery: answered, args: rangeArgs('13'), previousArgs: rangeArgs('12') });
    expect(result.current.shown).not.toBeNull();
  });
});
