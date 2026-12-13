import { useCallback, useMemo } from 'react';

import { useSearchParams } from 'react-router-dom';

import { DiscoverabilityConstants } from '@/[fsd]/features/settings/lib/constants';
import { DiscoverabilityHelpers } from '@/[fsd]/features/settings/lib/helpers';

const { ALL_FILTER_VALUE, DEFAULT_SORT, LIST_SEARCH_PARAMS, ROWS_PER_PAGE_OPTIONS } =
  DiscoverabilityConstants;

// Defaults are left out of the URL so a plain link stays clean
const DEFAULTS = {
  [LIST_SEARCH_PARAMS.kind]: ALL_FILTER_VALUE,
  [LIST_SEARCH_PARAMS.check]: ALL_FILTER_VALUE,
  [LIST_SEARCH_PARAMS.sortBy]: DEFAULT_SORT.sortBy,
  [LIST_SEARCH_PARAMS.sortOrder]: DEFAULT_SORT.sortOrder,
  [LIST_SEARCH_PARAMS.page]: '0',
  [LIST_SEARCH_PARAMS.rowsPerPage]: String(ROWS_PER_PAGE_OPTIONS[1]),
  [LIST_SEARCH_PARAMS.search]: '',
};

export const useDiscoverabilityListState = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const state = useMemo(() => DiscoverabilityHelpers.readListState(searchParams), [searchParams]);

  const update = useCallback(
    (updates, { resetPage = true } = {}) =>
      setSearchParams(
        previous => {
          const next = new URLSearchParams(previous);
          const all = resetPage ? { [LIST_SEARCH_PARAMS.page]: 0, ...updates } : updates;
          Object.entries(all).forEach(([key, value]) => {
            const text = value === null || value === undefined ? '' : String(value);
            if (text === '' || DEFAULTS[key] === text) next.delete(key);
            else next.set(key, text);
          });
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  return { ...state, update };
};
