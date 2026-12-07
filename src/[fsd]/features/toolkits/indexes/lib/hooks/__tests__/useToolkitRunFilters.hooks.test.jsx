// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useToolkitRunFilters } from '../useToolkitRunFilters.hooks';

const getFilters = (search, indexRunLookup) =>
  renderHook(() => useToolkitRunFilters({ indexNames: ['docs', 'code'], indexRunLookup }), {
    wrapper: ({ children }) => <MemoryRouter initialEntries={[`/?${search}`]}>{children}</MemoryRouter>,
  }).result.current;

describe('toolkit run filters', () => {
  it.each(['partial', 'stopped', 'failed'])(
    'filters the displayed %s outcome without server filtering',
    status => {
      const filters = getFilters(`run_status=${status}`);

      expect(filters.queryParams).toEqual({});
      expect(filters.filterRow({ run_status: status })).toBe(true);
      expect(filters.filterRow({ run_status: 'success' })).toBe(false);
    },
  );

  it('matches the bare event label and selected index for joined and standalone rows', () => {
    const filters = getFilters('index_event=Index+data&index=docs');

    expect(
      filters.filterRow({ event_label: 'Index data (2 runs)', event_sort: 'Index data', index_name: 'docs' }),
    ).toBe(true);
    expect(filters.filterRow({ event_label: 'Index data', index_name: 'docs' })).toBe(true);
    expect(filters.filterRow({ event_label: 'Index data', index_name: 'code' })).toBe(false);
    expect(filters.filterRow({ event_label: 'Scheduled reindex', index_name: 'docs' })).toBe(false);
    expect(filters.options.event.map(option => option.value)).not.toContain('Reindex');
  });

  it('skips conversation requests for scheduled-only runs without linked scheduled entries', () => {
    expect(getFilters('index_event=Scheduled+reindex').skipConversations).toBe(true);
    expect(getFilters('index_event=Scheduled+reindex,Index+data').skipConversations).toBe(false);
    expect(getFilters('run_status=partial').skipConversations).toBe(false);
  });

  it('keeps conversations when the last linked run has a scheduled event', () => {
    const indexRunLookup = new Map([[7, [{ entry: { state: 'failed', initiator: 'schedule' } }]]]);

    expect(getFilters('index_event=Scheduled+reindex', indexRunLookup).skipConversations).toBe(false);
  });
});
