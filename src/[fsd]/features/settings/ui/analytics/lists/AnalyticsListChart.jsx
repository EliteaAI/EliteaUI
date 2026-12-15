import { memo, useMemo, useState } from 'react';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import {
  AnalyticsFormatHelpers,
  AnalyticsPeriodHelpers,
  AnalyticsSeriesHelpers,
} from '@/[fsd]/features/settings/lib/helpers';

import AnalyticsBarChart from '../components/AnalyticsBarChart';
import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsSwitch from '../components/AnalyticsSwitch';

const { COLORS, GRAIN_BUTTONS } = AnalyticsV2Constants;
const { int, short } = AnalyticsFormatHelpers;
const { daysLabel, rangeLabel } = AnalyticsPeriodHelpers;

const DEFAULT_COLORS = [COLORS.chart];

const wholeNumbers = value => (Number.isInteger(+Number(value).toFixed(6)) ? short(value) : '');

// The daily chart of a list tab: bars of the range, the previous days dashed, Daily / Weekly beside it.
// One day or no data at all draws nothing. `own`: the series is already grouped (active users per week or month).
const AnalyticsListChart = memo(props => {
  const {
    title,
    tooltip,
    dates,
    values,
    previous,
    compare,
    days,
    range,
    names,
    colors = DEFAULT_COLORS,
    controls,
    own = false,
    formatValue = int,
    formatAxis = wholeNumbers,
    testId = 'analytics-list-chart',
  } = props;

  const [grain, setGrain] = useState('day');

  const hasData = values.some(value => (Array.isArray(value) ? value.some(v => v > 0) : value > 0));
  const weekly = !own && days > 7 && grain === 'week';

  const grouped = useMemo(
    () =>
      own
        ? { dates, series: values }
        : AnalyticsSeriesHelpers.groupSeries({ dates, series: values, grain: weekly ? 'week' : 'day' }),
    [own, dates, values, weekly],
  );
  const aligned = useMemo(() => {
    if (!compare || !previous) return null;
    const before = own
      ? previous
      : AnalyticsSeriesHelpers.groupSeries({
          dates: dates.slice(0, previous.length),
          series: previous,
          grain: weekly ? 'week' : 'day',
        }).series;
    const length = grouped.series.length;
    // The two periods end the same number of days apart: the last bar is compared with the last bar before
    return Array.from({ length }, (_, i) => before[i - length + before.length] ?? null);
  }, [compare, previous, own, dates, weekly, grouped]);

  const parts = useMemo(
    () =>
      names.map((label, i) => ({
        label,
        legend: names.length === 1 && range ? rangeLabel(range) : label,
        color: colors[i],
      })),
    [names, range, colors],
  );

  if (days === 1 || !hasData) return null;

  return (
    <AnalyticsCard
      title={title.replace('per day', weekly ? 'per week' : 'per day')}
      tooltip={tooltip}
      testId={testId}
      controls={
        <>
          {controls}
          {!own && days > 7 && (
            <AnalyticsSwitch
              buttons={GRAIN_BUTTONS}
              value={grain}
              onChange={setGrain}
              label="Chart grouping"
            />
          )}
        </>
      }
    >
      <AnalyticsBarChart
        dates={grouped.dates}
        values={grouped.series}
        previous={aligned}
        parts={parts}
        previousLabel={`Previous ${daysLabel(days)}`}
        formatValue={formatValue}
        formatAxis={formatAxis}
      />
    </AnalyticsCard>
  );
});

AnalyticsListChart.displayName = 'AnalyticsListChart';

export default AnalyticsListChart;
