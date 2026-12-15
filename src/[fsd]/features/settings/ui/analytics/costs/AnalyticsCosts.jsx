// Costs: where the money (or the tokens) went. The total and its parts, one chart, short lists.
import { memo, useCallback, useMemo, useState } from 'react';

import { Box } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import {
  AnalyticsFormatHelpers,
  AnalyticsPeriodHelpers,
  AnalyticsSeriesHelpers,
} from '@/[fsd]/features/settings/lib/helpers';

import AnalyticsBarChart from '../components/AnalyticsBarChart';
import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsChange from '../components/AnalyticsChange';
import AnalyticsOpenLink from '../components/AnalyticsOpenLink';
import AnalyticsSplitBar from '../components/AnalyticsSplitBar';
import AnalyticsSwitch from '../components/AnalyticsSwitch';
import AnalyticsTokenParts from '../components/AnalyticsTokenParts';
import AnalyticsTopList from '../components/AnalyticsTopList';
import KpiCard from '../components/KpiCard';

const { COLORS, GRAIN_BUTTONS, PARTS, TIPS, UNIT_BUTTONS, UNITS } = AnalyticsV2Constants;
const { axisMoney, delta, int, money, short } = AnalyticsFormatHelpers;
const { daysLabel, rangeDays } = AnalyticsPeriodHelpers;

const LISTS = [
  { id: 'models', title: 'By model', color: COLORS.model },
  { id: 'people', title: 'By user', color: COLORS.person },
  { id: 'agents', title: 'By agent & pipeline', color: COLORS.agent },
  { id: 'skills', title: 'By skill', color: COLORS.skill },
  // Only when the period has such spend, and never in tokens: the API has no tokens for them
  {
    id: 'evaluations',
    title: 'Evaluations',
    color: COLORS.evaluation,
    tip: TIPS.evaluations,
    spendOnly: true,
  },
  { id: 'paidTools', title: 'Paid tools', color: COLORS.paidTool, tip: TIPS.paidTools, spendOnly: true },
];

const getCost = row => row.cost;
const getTokens = row => row.tokens;

const AnalyticsCosts = memo(props => {
  const { current, previous, unit, onUnitChange, onOpenTable, canViewSkills } = props;

  const styles = analyticsCostsStyles();

  const [grain, setGrain] = useState('day');

  const isTokens = unit === UNITS.tokens;
  const { kpi } = current;
  const before = previous?.kpi;
  const days = rangeDays(current.range);
  const format = isTokens ? short : money;
  const getValue = isTokens ? getTokens : getCost;
  const total = isTokens ? kpi.tokens : kpi.cost;
  const totalBefore = before && (isTokens ? before.tokens : before.cost);
  const word = isTokens ? 'Tokens' : 'Spent';
  const shownGrain = days > 7 ? grain : 'day';

  const spentTip = useMemo(
    () =>
      [
        TIPS.spent,
        kpi.evaluationCost > 0 &&
          `Includes ${money(kpi.evaluationCost)} of agent evaluations (${int(kpi.evaluationCalls)} calls).`,
        kpi.paidToolCost > 0 &&
          `Web search and other paid tools are billed separately, not in ${money(kpi.cost)}: ${money(kpi.paidToolCost)}.`,
        'Budget and limits are in Usage.',
      ]
        .filter(Boolean)
        .join(' '),
    [kpi.evaluationCost, kpi.evaluationCalls, kpi.paidToolCost, kpi.cost],
  );

  const chart = useMemo(
    () =>
      AnalyticsSeriesHelpers.groupSeries({
        dates: current.daily.dates,
        series: isTokens ? current.daily.tokenParts : current.daily.costParts,
        grain: shownGrain,
      }),
    [current, isTokens, shownGrain],
  );
  const chartBefore = useMemo(() => {
    if (!previous) return null;
    const series = isTokens
      ? previous.daily.tokenParts.map(p => p.reduce((a, b) => a + b, 0))
      : previous.daily.cost;
    return AnalyticsSeriesHelpers.groupSeries({ dates: previous.daily.dates, series, grain: shownGrain })
      .series;
  }, [previous, isTokens, shownGrain]);

  const lists = useMemo(
    () =>
      LISTS.filter(
        ({ id, spendOnly }) =>
          (id !== 'skills' || canViewSkills) &&
          (!spendOnly || (!isTokens && current[id].some(row => row.cost > 0))),
      ),
    [canViewSkills, isTokens, current],
  );

  const handleOpenTable = useCallback(id => () => onOpenTable(`costs-${id}`), [onOpenTable]);

  return (
    <Box sx={styles.root}>
      <KpiCard
        prominent
        label={word}
        tooltip={isTokens ? TIPS.tokens : spentTip}
        testId="analytics-costs-total"
        value={format(total)}
        subtitle={
          before && (
            <>
              <AnalyticsChange change={delta(total, totalBefore, 'cost')} /> vs {format(totalBefore)}
            </>
          )
        }
        controls={
          <AnalyticsSwitch
            buttons={UNIT_BUTTONS}
            value={unit}
            onChange={onUnitChange}
            label="Cost or tokens"
          />
        }
      >
        {isTokens ? (
          <AnalyticsTokenParts values={kpi.tokenParts} />
        ) : (
          <AnalyticsSplitBar
            values={kpi.costParts}
            formatValue={money}
          />
        )}
      </KpiCard>
      {days > 1 && (
        <AnalyticsCard
          title={`${word} per ${shownGrain}`}
          testId="analytics-costs-chart"
          controls={
            days > 7 && (
              <AnalyticsSwitch
                buttons={GRAIN_BUTTONS}
                value={grain}
                onChange={setGrain}
                label="Chart step"
              />
            )
          }
        >
          <AnalyticsBarChart
            dates={chart.dates}
            values={chart.series}
            previous={chartBefore}
            parts={PARTS}
            previousLabel={`Previous ${daysLabel(days)}, total`}
            formatValue={format}
            formatAxis={isTokens ? short : axisMoney}
          />
        </AnalyticsCard>
      )}
      <Box sx={styles.lists}>
        {lists.map(({ id, title, color, tip }) => (
          <AnalyticsCard
            key={id}
            title={title}
            tooltip={tip}
            testId={`analytics-costs-${id}`}
          >
            <AnalyticsTopList
              rows={current[id]}
              previousRows={previous?.[id]}
              getValue={getValue}
              formatValue={format}
              color={color}
              emptyText={`Nothing for ${days === 1 ? 'this day' : `these ${daysLabel(days)}`}.`}
            />
            <AnalyticsOpenLink
              count={current[id].length}
              onClick={handleOpenTable(id)}
            />
          </AnalyticsCard>
        ))}
      </Box>
    </Box>
  );
});

AnalyticsCosts.displayName = 'AnalyticsCosts';

/** @type {MuiSx} */
const analyticsCostsStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  lists: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '1rem',
    '& > :last-child:nth-of-type(odd)': { gridColumn: '1 / -1' },
    '@container analytics (max-width: 46rem)': { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
});

export default AnalyticsCosts;
