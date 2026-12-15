import { useMemo } from 'react';

import { useAnalyticsCostsQuery, useAnalyticsRunDetailQuery } from '../../api/analyticsApi';
import { toRunPage } from '../serialize/analyticsRun.serialize.js';

// The page of one run: the trace and the money of the run's scope (`{ runId }` or `{ evalRunId }`).
// `isMissing`: the run left no usage (404), as opposed to a failed read.
export const useAnalyticsRunPage = ({ projectId, queryArgs }) => {
  const args = { projectId, ...queryArgs };
  const skip = !projectId || !queryArgs || !Object.keys(queryArgs).length;
  const detail = useAnalyticsRunDetailQuery(args, { skip });
  const costs = useAnalyticsCostsQuery(args, { skip });

  const page = useMemo(
    () => toRunPage({ detail: detail.data, costs: costs.data }),
    [detail.data, costs.data],
  );
  const isMissing = detail.error?.status === 404;

  return {
    page,
    isMissing,
    isLoading: !page && !isMissing && (detail.isFetching || costs.isFetching),
    isError: !page && !isMissing && (Boolean(detail.error) || Boolean(costs.error)),
  };
};
