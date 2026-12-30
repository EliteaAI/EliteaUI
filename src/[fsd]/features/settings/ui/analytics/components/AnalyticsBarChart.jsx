// Bars of the period (one series, or stacked parts) and the previous period as a dashed line, drawn as Usage's spend chart.
// A previous period more than twice as high would flatten the bars: the line is cut at the top and its peaks carry the value.
import { memo, useCallback, useMemo } from 'react';

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  Tooltip as RechartsTooltip,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';

import { Box, Typography, useTheme } from '@mui/material';

import {
  AnalyticCommonHelpers,
  AnalyticsPeriodHelpers,
  AnalyticsSeriesHelpers,
} from '@/[fsd]/features/settings/lib/helpers';
import UsageTooltip from '@/[fsd]/features/settings/ui/usage/components/UsageTooltip';

const MAX_PEAKS = 3;

const toList = value => (Array.isArray(value) ? value : [value]);
const total = value => toList(value).reduce((a, b) => a + b, 0);

// The highest point of each stretch where the previous period leaves the chart
const cutPeaks = (rows, max) => {
  const stretches = [];
  rows.forEach((row, index) => {
    if (row.previous == null || row.previous <= max) return;
    const last = stretches[stretches.length - 1];
    if (last && last.end === index - 1) {
      last.end = index;
      if (row.previous > last.row.previous) last.row = row;
    } else stretches.push({ end: index, row });
  });
  return stretches
    .map(({ row }) => row)
    .sort((a, b) => b.previous - a.previous)
    .slice(0, MAX_PEAKS);
};

const AnalyticsBarChart = memo(props => {
  const { dates, values, previous, parts, previousLabel, formatValue, formatAxis, note } = props;

  const { palette } = useTheme();
  const styles = analyticsBarChartStyles();
  const axisStroke = palette.text.hint || palette.border.lines;
  const gridStroke = palette.border.lines;

  const { rows, ticks, peaks } = useMemo(() => {
    const highest = Math.max(...values.map(total), 0);
    const highestBefore = Math.max(...(previous ?? []).map(v => v ?? 0), 0);
    const isCut = highest > 0 && highestBefore > highest * 2;
    const axis = AnalyticsSeriesHelpers.niceTicks(
      (isCut ? highest * 1.25 : Math.max(highest, highestBefore)) * 1.05,
    );
    const max = axis[axis.length - 1];
    const points = values.map((value, i) => ({
      date: dates[i][0],
      label:
        dates[i].length > 1
          ? `${AnalyticsPeriodHelpers.shortDate(dates[i][0])} – ${AnalyticsPeriodHelpers.shortDate(dates[i][dates[i].length - 1])}`
          : AnalyticsPeriodHelpers.shortDate(dates[i][0]),
      ...Object.fromEntries(toList(value).map((part, p) => [`part${p}`, part])),
      __prev: previous?.[i] == null ? null : Math.min(previous[i], max),
      __prevActual: previous?.[i] ?? null,
      previous: previous?.[i] ?? null,
    }));
    return { rows: points, ticks: axis, peaks: isCut ? cutPeaks(points, max) : [] };
  }, [dates, values, previous]);

  // The tooltip names a bar by its date, a stretch of weeks by its first and last day
  const formatLabel = useCallback(date => rows.find(row => row.date === date)?.label ?? date, [rows]);

  return (
    <>
      <Box sx={styles.chart}>
        <ResponsiveContainer
          width="100%"
          height="100%"
        >
          <ComposedChart
            data={rows}
            barCategoryGap="30%"
            margin={{ top: peaks.length ? 20 : 8, right: 8, bottom: 0, left: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke={gridStroke}
              vertical={false}
            />
            <XAxis
              dataKey="date"
              tick={AnalyticCommonHelpers.axisTick(axisStroke)}
              tickFormatter={AnalyticsPeriodHelpers.shortDate}
              axisLine={{ stroke: gridStroke }}
              tickLine={false}
              minTickGap={8}
              // The default interval picks labels from the right and drops any that is a pixel short of the gap, so a
              // bar loses its label while its neighbours keep theirs. Equidistant thins them evenly when they do not fit.
              interval="equidistantPreserveStart"
            />
            <YAxis
              tick={AnalyticCommonHelpers.axisTick(axisStroke)}
              tickFormatter={formatAxis}
              ticks={ticks}
              domain={[0, ticks[ticks.length - 1]]}
              axisLine={false}
              tickLine={false}
              width={48}
            />
            <RechartsTooltip
              cursor={AnalyticCommonHelpers.barChartCursor(palette)}
              content={
                <UsageTooltip
                  formatValue={formatValue}
                  formatLabel={formatLabel}
                  previousLabel={previousLabel}
                />
              }
            />
            {parts.map((part, i) => (
              <Bar
                key={part.label}
                dataKey={`part${i}`}
                name={part.label}
                stackId="period"
                fill={part.color}
                maxBarSize={28}
                isAnimationActive={false}
              />
            ))}
            {previous && (
              <Line
                dataKey="__prev"
                name={previousLabel}
                dot={false}
                activeDot={false}
                stroke={axisStroke}
                strokeWidth={1.5}
                strokeDasharray="6 5"
                connectNulls
                isAnimationActive={false}
              />
            )}
            {peaks.map(peak => (
              <ReferenceLine
                key={peak.date}
                x={peak.date}
                stroke="transparent"
                label={{
                  value: `${formatValue(peak.previous)} ↑`,
                  position: 'top',
                  fill: axisStroke,
                  fontSize: 11,
                }}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </Box>
      <Box sx={styles.legend}>
        {parts.map(part => (
          <Box
            key={part.label}
            sx={styles.legendItem}
          >
            <Box sx={styles.dot(part.color)} />
            <Typography variant="bodySmall">{part.legend ?? part.label}</Typography>
          </Box>
        ))}
        {previous && (
          <Box sx={styles.legendItem}>
            <Box sx={styles.dash} />
            <Typography variant="bodySmall">{previousLabel}</Typography>
          </Box>
        )}
        {note && (
          <Typography
            variant="bodySmall"
            sx={styles.note}
          >
            {note}
          </Typography>
        )}
      </Box>
    </>
  );
});

AnalyticsBarChart.displayName = 'AnalyticsBarChart';

/** @type {MuiSx} */
const analyticsBarChartStyles = () => ({
  chart: { width: '100%', height: '12.5rem', marginTop: '0.5rem' },
  legend: ({ palette }) => ({
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '0.375rem 1rem',
    marginTop: '0.5rem',
    color: palette.text.secondary,
  }),
  legendItem: { display: 'flex', alignItems: 'center', gap: '0.375rem' },
  dot: color => ({ width: '0.5rem', height: '0.5rem', borderRadius: '50%', backgroundColor: color }),
  dash: ({ palette }) => ({
    width: '1rem',
    // the border takes the text colour: the dash matches the previous period's line
    color: palette.text.hint,
    borderTop: '0.125rem dashed',
  }),
  note: ({ palette }) => ({
    marginLeft: 'auto',
    color: palette.text.metrics || palette.text.disabled,
  }),
});

export default AnalyticsBarChart;
