import { useCallback } from 'react';

import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { NavigationHelpers } from '@/[fsd]/shared/lib/helpers';
import { SearchParams } from '@/common/constants';

const DEFAULT_TAB = 'all';

/**
 * Opens the analytics of a run. The page's own route params fill the analytics route, and the run
 * travels as `history_run_id`, so the Run History breadcrumb (which forwards the search) brings the
 * user back to the same run.
 */
export const useRunAnalyticsLink = ({ analyticsRoute }) => {
  const params = useParams();
  const navigate = useNavigate();
  const { search } = useLocation();

  return useCallback(
    id => {
      const query = new URLSearchParams(search);
      query.delete(SearchParams.UsageRunId);
      query.set(SearchParams.HistoryRunId, String(id));

      navigate(
        `${NavigationHelpers.buildRoute(analyticsRoute, { tab: DEFAULT_TAB, ...params })}?${query.toString()}`,
      );
    },
    [navigate, params, analyticsRoute, search],
  );
};
