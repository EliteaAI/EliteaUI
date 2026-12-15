// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useAnalyticsAllPages, useAnalyticsCollection } from '../useAnalyticsAllPages.hooks.js';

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

// A list query over `total` rows, a page at a time: `version` stands for what the backend answers now and `stamp` for
// the time the answer came, which RTK Query changes every time a page is fetched again
const pagedQuery = ({ total, version, stamp }) =>
  vi.fn(({ offset, limit }) => ({
    currentData: {
      rows: Array.from({ length: Math.min(limit, total - offset) }, (_, i) => `v${version}-${offset + i}`),
      total,
    },
    fulfilledTimeStamp: stamp,
    isFetching: false,
    isError: false,
  }));

describe('useAnalyticsAllPages after the list is complete', () => {
  const args = { projectId: 1, dateFrom: '2026-03-01', dateTo: '2026-03-12' };

  it('shows the rows again when the one page of a list is fetched again for the same arguments', () => {
    const { result, rerender } = renderHook(props => useAnalyticsAllPages(props.useQuery, args), {
      initialProps: { useQuery: pagedQuery({ total: 2, version: 1, stamp: 1 }) },
    });
    expect(result.current.data.rows).toEqual(['v1-0', 'v1-1']);

    rerender({ useQuery: pagedQuery({ total: 2, version: 2, stamp: 2 }) });
    expect(result.current.data.rows).toEqual(['v2-0', 'v2-1']);
  });

  it('reads a list of several pages again from the first page, so no page keeps its old rows', () => {
    const { result, rerender } = renderHook(props => useAnalyticsAllPages(props.useQuery, args), {
      initialProps: { useQuery: pagedQuery({ total: 150, version: 1, stamp: 1 }) },
    });
    expect(result.current.data.rows).toHaveLength(150);
    expect(result.current.data.rows[0]).toBe('v1-0');

    rerender({ useQuery: pagedQuery({ total: 150, version: 2, stamp: 2 }) });
    expect(result.current.data.rows).toHaveLength(150);
    expect(result.current.data.rows.every(row => row.startsWith('v2-'))).toBe(true);
  });

  it('keeps the rows while nothing was fetched again', () => {
    const query = pagedQuery({ total: 150, version: 1, stamp: 1 });
    const { result, rerender } = renderHook(props => useAnalyticsAllPages(props.useQuery, args), {
      initialProps: { useQuery: query },
    });
    const first = result.current.data;
    rerender({ useQuery: query });
    expect(result.current.data).toBe(first);
  });
});
