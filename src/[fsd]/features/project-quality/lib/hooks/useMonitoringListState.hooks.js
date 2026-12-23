import { useCallback, useEffect, useMemo, useState } from 'react';

import { useSearchParams } from 'react-router-dom';

import { NO_MONITORING_FILTERS } from '@/[fsd]/features/agent-monitoring/lib';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';

import { LIST_ROWS_PER_PAGE_OPTIONS, MONITORING_SEARCH_PARAMS } from '../constants/projectQuality.constants';

const KEYS = MONITORING_SEARCH_PARAMS;
const DEFAULT_ROWS = LIST_ROWS_PER_PAGE_OPTIONS[1];
const FILTER_KEYS = ['search', 'status', 'reason', 'mode'];

const toNumber = (text, fallback) => {
  const value = Number.parseInt(text ?? '', 10);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
};

// The Monitoring list's state in the address: filters, page and rows per page. `filterState` is the
// `[filters, setFilters]` pair the team's useAgentMonitoring takes; setFilters accepts a value or an updater.
// The filters and the page belong to one project: after a project switch they are cleared (rows per page is a
// preference and stays), as the hook did when it kept them itself. Until the address is cleared the old values are not
// handed out, so no request asks the new project with them.
export const useMonitoringListState = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const projectId = useSelectedProjectId();
  const [settledProjectId, setSettledProjectId] = useState(projectId);
  // A project that is not known yet is no switch: a bookmarked link keeps its filters while the id arrives
  const isStale = Boolean(settledProjectId && projectId && settledProjectId !== projectId);

  const filters = useMemo(
    () =>
      FILTER_KEYS.reduce(
        (all, key) => ({
          ...all,
          [key]: (!isStale && searchParams.get(KEYS[key])) || NO_MONITORING_FILTERS[key],
        }),
        {},
      ),
    [searchParams, isStale],
  );
  const page = isStale ? 0 : toNumber(searchParams.get(KEYS.page), 0);
  const rowsAsked = toNumber(searchParams.get(KEYS.rowsPerPage), DEFAULT_ROWS);
  const rowsPerPage = LIST_ROWS_PER_PAGE_OPTIONS.includes(rowsAsked) ? rowsAsked : DEFAULT_ROWS;

  const write = useCallback(
    updates =>
      setSearchParams(
        previous => {
          const next = new URLSearchParams(previous);
          Object.entries(updates).forEach(([key, value]) => {
            const text = value == null ? '' : String(value);
            if (
              text === '' ||
              (key === KEYS.page && text === '0') ||
              (key === KEYS.rowsPerPage && Number(text) === DEFAULT_ROWS)
            )
              next.delete(key);
            else next.set(key, text);
          });
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  // A new filter starts from the first page
  const setFilters = useCallback(
    valueOrUpdater => {
      const next = typeof valueOrUpdater === 'function' ? valueOrUpdater(filters) : valueOrUpdater;
      write({
        ...FILTER_KEYS.reduce((all, key) => ({ ...all, [KEYS[key]]: next[key] }), {}),
        [KEYS.page]: 0,
      });
    },
    [filters, write],
  );
  const setPage = useCallback(next => write({ [KEYS.page]: next }), [write]);
  const setRowsPerPage = useCallback(next => write({ [KEYS.rowsPerPage]: next, [KEYS.page]: 0 }), [write]);

  useEffect(() => {
    if (!settledProjectId && projectId) setSettledProjectId(projectId);
  }, [settledProjectId, projectId]);

  useEffect(() => {
    if (!isStale) return;
    setSearchParams(
      previous => {
        const next = new URLSearchParams(previous);
        [...FILTER_KEYS.map(key => KEYS[key]), KEYS.page].forEach(key => next.delete(key));
        return next;
      },
      { replace: true },
    );
    setSettledProjectId(projectId);
  }, [isStale, projectId, setSearchParams]);

  const filterState = useMemo(() => [filters, setFilters], [filters, setFilters]);

  return { filters, filterState, page, rowsPerPage, setPage, setRowsPerPage };
};
