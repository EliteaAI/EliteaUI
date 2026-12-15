import { useEffect, useMemo, useState } from 'react';

import {
  useAnalyticsCostsQuery,
  useProjectAnalyticsQuery,
  useProjectAnalyticsUsageQuery,
} from '@/[fsd]/features/settings/api/analyticsApi';

import { toValidISOString } from '../helpers/analyticsCommon.helpers.js';
import { previousRange } from '../helpers/analyticsPeriod.helpers.js';
import { toPeriod } from '../serialize/analyticsOverview.serialize.js';

// The three answers of one period as one object
const usePeriod = (projectId, range, skip) => {
  const params = useMemo(
    () => ({ projectId, dateFrom: toValidISOString(range.from), dateTo: toValidISOString(range.to) }),
    [projectId, range],
  );
  const options = { skip: skip || !projectId };
  const core = useProjectAnalyticsQuery(params, options);
  const usage = useProjectAnalyticsUsageQuery(params, options);
  const costs = useAnalyticsCostsQuery(params, options);
  const answers = [core, usage, costs];
  const isFetching = answers.some(answer => answer.isFetching);

  // The period is kept with the project it was read for: another project's numbers are never given out
  const [last, setLast] = useState(null);
  useEffect(() => {
    if (isFetching) return;
    setLast({
      projectId,
      period: toPeriod({
        core: core.currentData,
        usage: usage.currentData,
        costs: costs.currentData,
        range,
      }),
    });
  }, [isFetching, core.currentData, usage.currentData, costs.currentData, range, projectId]);

  return {
    period: last?.projectId === projectId ? last.period : null,
    isFetching,
    isError: answers.some(answer => answer.isError),
  };
};

// The selected range and the same number of days right before it. The two change on screen together.
// The pair is given only for the project and the range it was read for: while another range or project loads,
// there is no pair, so the page shows its loading state instead of the numbers of the range or project before.
// `withPrevious` false (Compare off) skips the second request.
export const useAnalyticsPeriods = ({ projectId, range, skip = false, withPrevious = true }) => {
  const rangeBefore = useMemo(() => previousRange(range), [range]);

  const current = usePeriod(projectId, range, skip);
  const before = usePeriod(projectId, rangeBefore, skip || !withPrevious);

  const [pair, setPair] = useState(null);
  useEffect(() => {
    const isCurrent = current.period?.range === range;
    const isBefore = !withPrevious || before.period?.range === rangeBefore;
    if (isCurrent && isBefore)
      setPair({ projectId, current: current.period, before: withPrevious ? before.period : null });
  }, [current.period, before.period, range, rangeBefore, withPrevious, projectId]);

  const isShown = Boolean(pair) && pair.projectId === projectId && pair.current.range === range;

  return {
    pair: isShown ? pair : null,
    isFetching: current.isFetching || before.isFetching,
    isError: current.isError || before.isError,
  };
};
