import { useCallback } from 'react';

import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { SearchParams } from '@/common/constants';

const withoutRunId = search => {
  const params = new URLSearchParams(search);
  params.delete(SearchParams.HistoryRunId);
  const query = params.toString();

  return query ? `?${query}` : '';
};

/**
 * Path of the run list the reader is on or came from. A run lives one segment below its list
 * (`…/history/:runId`), so the list is the current path, or its parent when a run is open.
 */
export const useRunListPath = () => {
  const { pathname } = useLocation();
  const { runId } = useParams();
  const path = pathname.replace(/\/+$/, '');

  return runId === undefined ? path : path.slice(0, path.lastIndexOf('/'));
};

/**
 * Opens a run on its own page. The list's search travels along, so the Run History crumb and the
 * close button bring the reader back to the same filters. `runs` is the list's order, which the run
 * page walks with previous and next; `fromList` tells the close button that Back leads to the list.
 */
export const useOpenRun = () => {
  const navigate = useNavigate();
  const { search } = useLocation();
  const listPath = useRunListPath();

  return useCallback(
    (runId, { replace = false, runs, fromList = true } = {}) => {
      navigate(
        { pathname: `${listPath}/${encodeURIComponent(runId)}`, search: withoutRunId(search) },
        { replace, state: { runs, fromList } },
      );
    },
    [navigate, listPath, search],
  );
};

/**
 * Leaves a run page for the list. Back when the reader came from the list, so no history entry
 * piles up; a direct link has nothing to go back to, so it opens the list.
 */
export const useCloseRun = () => {
  const navigate = useNavigate();
  const { search, state } = useLocation();
  const listPath = useRunListPath();

  return useCallback(() => {
    if (state?.fromList) {
      navigate(-1);
      return;
    }

    navigate({ pathname: listPath, search: withoutRunId(search) });
  }, [navigate, listPath, search, state]);
};
