// Costs: where the money (or the tokens, the old Tokens tab) went. The total and its parts, one chart, short lists.
import { memo, useCallback, useMemo, useState } from 'react';

import { Box, Typography } from '@mui/material';

import TabGroupButton from '@/[fsd]/shared/ui/tab-group-button/TabGroupButton';

import ConceptBarChart from './ConceptBarChart';
import ConceptCard from './ConceptCard';
import ConceptDelta from './ConceptDelta';
import ConceptLink from './ConceptLink';
import ConceptSplitBar from './ConceptSplitBar';
import ConceptTopList from './ConceptTopList';
import { COLORS, GRAIN_BUTTONS, PARTS, TIPS, UNIT_BUTTONS } from './analytics.constants';
import { axisMoney, daysLabel, delta, groupSeries, int, money, rangeDays, short } from './analytics.helpers';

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

const ConceptCosts = memo(props => {
  const { current, previous, unit, onUnitChange, onOpenTable, canViewSkills } = props;

  const styles = conceptCostsStyles();

  const [grain, setGrain] = useState('day');

  const isTokens = unit === 'tokens';
  const { kpi } = current;
  const before = previous?.kpi;
  const days = rangeDays(current.range);
  const format = isTokens ? short : money;
  const getValue = isTokens ? getTokens : getCost;
  const total = isTokens ? kpi.tokens : kpi.cost;
  const totalBefore = before && (isTokens ? before.tokens : before.cost);
  const word = isTokens ? 'Tokens' : 'Spent';
  const shownGrain = days > 7 ? grain : 'day';

  const spentTip = [
    TIPS.spent,
    kpi.evaluationCost > 0 &&
      `Includes ${money(kpi.evaluationCost)} of agent evaluations (${int(kpi.evaluationCalls)} calls).`,
    kpi.paidToolCost > 0 &&
      `Web search and other paid tools are billed separately, not in ${money(kpi.cost)}: ${money(kpi.paidToolCost)}.`,
    'Budget and limits are in Usage.',
  ]
    .filter(Boolean)
    .join(' ');

  const chart = useMemo(
    () =>
      groupSeries({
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
    return groupSeries({ dates: previous.daily.dates, series, grain: shownGrain }).series;
  }, [previous, isTokens, shownGrain]);

  const lists = LISTS.filter(
    ({ id, spendOnly }) =>
      (id !== 'skills' || canViewSkills) &&
      (!spendOnly || (!isTokens && current[id].some(row => row.cost > 0))),
  );

  const handleGrain = useCallback((_, value) => setGrain(value), []);

  return (
    <Box sx={styles.root}>
      <ConceptCard
        title={word}
        tooltip={isTokens ? TIPS.tokens : spentTip}
        testId="concept-costs-total"
        asTile
        controls={
          <TabGroupButton
            arrayBtn={UNIT_BUTTONS}
            value={unit}
            onChange={(_, value) => onUnitChange(value)}
            size="xsmall"
            disableTooltip
            aria-label="Cost or tokens"
          />
        }
      >
        <Box sx={styles.totalRow}>
          <Typography sx={styles.total}>{format(total)}</Typography>
          {before && (
            <Typography
              component="div"
              variant="bodySmall"
              sx={styles.versus}
            >
              <ConceptDelta delta={delta(total, totalBefore, 'cost')} /> vs {format(totalBefore)}
            </Typography>
          )}
        </Box>
        {isTokens ? (
          // No bar: input tokens already hold the cached part, the pieces would not add up to the total
          <Box sx={styles.tokenParts}>
            {PARTS.map(({ label, color }, i) => ({ label, color, value: kpi.tokenParts[i] }))
              .sort((a, b) => b.value - a.value)
              .map(({ label, color, value }) => (
                <Box key={label}>
                  <Typography
                    variant="bodySmall"
                    sx={styles.partName}
                  >
                    <Box
                      component="span"
                      sx={[styles.dot, { backgroundColor: color }]}
                    />
                    {`${label} tokens`}
                  </Typography>
                  <Typography
                    variant="labelMedium"
                    sx={styles.partValue}
                  >
                    {short(value)}
                  </Typography>
                </Box>
              ))}
          </Box>
        ) : (
          <ConceptSplitBar
            values={kpi.costParts}
            formatValue={money}
          />
        )}
      </ConceptCard>
      {days > 1 && (
        <ConceptCard
          title={`${word} per ${shownGrain}`}
          testId="concept-costs-chart"
          controls={
            days > 7 && (
              <TabGroupButton
                arrayBtn={GRAIN_BUTTONS}
                value={grain}
                onChange={handleGrain}
                size="xsmall"
                disableTooltip
                aria-label="Chart step"
              />
            )
          }
        >
          <ConceptBarChart
            dates={chart.dates}
            values={chart.series}
            previous={chartBefore}
            parts={PARTS}
            previousLabel={`Previous ${daysLabel(days)}, total`}
            formatValue={format}
            formatAxis={isTokens ? short : axisMoney}
          />
        </ConceptCard>
      )}
      <Box sx={styles.lists}>
        {lists.map(({ id, title, color, tip }) => (
          <ConceptCard
            key={id}
            title={title}
            tooltip={tip}
            testId={`concept-costs-${id}`}
          >
            <ConceptTopList
              rows={current[id]}
              previousRows={previous?.[id]}
              getValue={getValue}
              formatValue={format}
              color={color}
              emptyText={`Nothing for ${days === 1 ? 'this day' : `these ${daysLabel(days)}`}.`}
            />
            {current[id].length > 0 && (
              <ConceptLink
                onClick={() => onOpenTable(`costs-${id}`)}
                sx={styles.more}
              >
                {current[id].length > 5 ? `Show all ${current[id].length}` : 'Open as table'}
              </ConceptLink>
            )}
          </ConceptCard>
        ))}
      </Box>
    </Box>
  );
});

ConceptCosts.displayName = 'ConceptCosts';

/** @type {MuiSx} */
const conceptCostsStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  // the number as on an Overview tile: 24 px, 12 px under the label
  totalRow: {
    display: 'flex',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: '0.375rem 0.75rem',
    marginTop: '0.75rem',
  },
  total: ({ palette }) => ({
    fontSize: '1.5rem',
    fontWeight: 600,
    lineHeight: 1.2,
    color: palette.text.secondary,
    fontVariantNumeric: 'tabular-nums',
  }),
  versus: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
  tokenParts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: '0.5rem 0.75rem',
    marginTop: '0.875rem',
    '@container analytics (max-width: 43rem)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
  },
  partName: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.375rem',
    color: palette.text.metrics || palette.text.disabled,
  }),
  partValue: ({ palette }) => ({ color: palette.text.secondary, fontVariantNumeric: 'tabular-nums' }),
  dot: { width: '0.5rem', height: '0.5rem', borderRadius: '50%' },
  lists: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '1rem',
    '& > :last-child:nth-of-type(odd)': { gridColumn: '1 / -1' },
    '@container analytics (max-width: 46rem)': { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
  more: { marginTop: '0.625rem' },
});

export default ConceptCosts;
