// @vitest-environment jsdom
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useMonitoringListState } from '../useMonitoringListState.hooks';

const renderState = initial =>
  renderHook(() => ({ state: useMonitoringListState(), location: useLocation() }), {
    wrapper: ({ children }) => <MemoryRouter initialEntries={[initial]}>{children}</MemoryRouter>,
  });

describe('useMonitoringListState', () => {
  it('reads the filters, page and rows from the address', () => {
    const { result } = renderState('/x?tab=monitoring&status=failed&search=bot&page=2&rows=50');
    expect(result.current.state.filters).toEqual({ search: 'bot', status: 'failed', reason: '', mode: '' });
    expect(result.current.state.page).toBe(2);
    expect(result.current.state.rowsPerPage).toBe(50);
  });

  it('falls back to the first page and 20 rows for bad values', () => {
    const { result } = renderState('/x?page=abc&rows=7');
    expect(result.current.state.page).toBe(0);
    expect(result.current.state.rowsPerPage).toBe(20);
  });

  it('writes a filter, resets the page and keeps the tab', () => {
    const { result } = renderState('/x?tab=monitoring&page=3');
    act(() => result.current.state.filterState[1](current => ({ ...current, reason: 'NO_TRAFFIC' })));
    expect(result.current.location.search).toBe('?tab=monitoring&reason=NO_TRAFFIC');
  });

  it('accepts a whole filter value and drops empty ones', () => {
    const { result } = renderState('/x?tab=monitoring&status=failed');
    act(() => result.current.state.filterState[1]({ search: '', status: '', reason: '', mode: 'live' }));
    expect(result.current.location.search).toBe('?tab=monitoring&mode=live');
  });

  it('writes the page and rows per page, leaving defaults out', () => {
    const { result } = renderState('/x?tab=monitoring');
    act(() => result.current.state.setPage(2));
    expect(result.current.location.search).toBe('?tab=monitoring&page=2');
    act(() => result.current.state.setRowsPerPage(50));
    expect(result.current.location.search).toBe('?tab=monitoring&rows=50');
    act(() => result.current.state.setRowsPerPage(20));
    expect(result.current.location.search).toBe('?tab=monitoring');
  });
});
