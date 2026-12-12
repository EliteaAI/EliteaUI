import { memo } from 'react';

import ConceptBarChart from './ConceptBarChart';
import ConceptCard from './ConceptCard';
import ConceptSwitch from './ConceptSwitch';
import { COLORS, GRAIN_BUTTONS } from './analytics.constants';
import { daysLabel, groupSeries, int, rangeLabel } from './analytics.helpers';
import { compact } from './analyticsLists.helpers';
import { useListState } from './analyticsLists.state';

const ConceptListChart = memo(props => {
  const {
    title,
    dates,
    values,
    previous,
    compare,
    days,
    range,
    names,
    colors = [COLORS.chart],
    controls,
    own = false,
    formatValue = int,
    formatAxis = value => (Number.isInteger(+Number(value).toFixed(6)) ? compact(value) : ''),
  } = props;
  const [grain, setGrain] = useListState('grain', 'day', true);
  if (days === 1 || !values.some(value => (Array.isArray(value) ? value.some(v => v > 0) : value > 0)))
    return null;
  const weekly = !own && days > 7 && grain === 'week';
  const grouped = own
    ? { dates, series: values }
    : groupSeries({ dates, series: values, grain: weekly ? 'week' : 'day' });
  const before =
    compare && previous
      ? own
        ? previous
        : groupSeries({
            dates: dates.slice(0, previous.length),
            series: previous,
            grain: weekly ? 'week' : 'day',
          }).series
      : null;
  const aligned =
    before &&
    Array.from(
      { length: grouped.series.length },
      (_, i) => before[i - grouped.series.length + before.length] ?? null,
    );
  const parts = names.map((label, i) => ({
    label,
    legend: names.length === 1 && range ? rangeLabel(range) : label,
    color: colors[i],
  }));
  return (
    <ConceptCard
      title={title.replace('per day', weekly ? 'per week' : 'per day')}
      testId="concept-list-chart"
      controls={
        <>
          {controls}
          {!own && days > 7 && (
            <ConceptSwitch
              buttons={GRAIN_BUTTONS}
              value={grain}
              onChange={setGrain}
              label="Chart grouping"
            />
          )}
        </>
      }
    >
      <ConceptBarChart
        dates={grouped.dates}
        values={grouped.series}
        previous={aligned}
        parts={parts}
        previousLabel={`Previous ${daysLabel(days)}`}
        formatValue={formatValue}
        formatAxis={formatAxis}
      />
    </ConceptCard>
  );
});
ConceptListChart.displayName = 'ConceptListChart';
export default ConceptListChart;
