// Overview: what happened and where to look. Three tiles, the failed-calls strip, one chart, three short lists.
import { memo, useCallback, useMemo, useState } from 'react';

import { Box, Typography, alpha } from '@mui/material';

import { ANALYTICS_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import { AnalyticsTabConstants } from '@/[fsd]/shared/lib/constants';
import TabGroupButton from '@/[fsd]/shared/ui/tab-group-button/TabGroupButton';
import { InfoTooltip } from '@/[fsd]/shared/ui/tooltip';

import ConceptBarChart from './ConceptBarChart';
import ConceptCard from './ConceptCard';
import ConceptDelta from './ConceptDelta';
import ConceptLink from './ConceptLink';
import ConceptTile, { tileLabelSx } from './ConceptTile';
import ConceptTopList from './ConceptTopList';
import {
  COLORS,
  GRAIN_BUTTONS,
  METRIC_BUTTONS,
  MODEL_BUTTONS,
  PEOPLE_BUTTONS,
  RUNS_BUTTONS,
  SPEND_BUTTONS,
  TIPS,
} from './analytics.constants';
import {
  axisMoney,
  daysLabel,
  delta,
  groupSeries,
  int,
  money,
  percent,
  rangeDays,
  rangeLabel,
  share,
  short,
  shortDate,
} from './analytics.helpers';

const { ANALYTICS_TAB_IDS: TAB } = AnalyticsTabConstants;

const METRICS = {
  cost: { title: 'Spent', label: 'Spent', format: money, axis: axisMoney },
  calls: { title: 'Model calls', label: 'Model calls', format: int, axis: short },
  active: { title: 'Active users', label: 'Active users', format: int, axis: int },
};

const getEvents = row => row.events;
const getCost = row => row.cost;
const getCalls = row => row.calls;

const ConceptOverview = memo(props => {
  const { current, previous, onOpenTab, onOpenUser, onOpenTable, canViewSkills, isPersonalProject } = props;

  const styles = conceptOverviewStyles();

  const [spendBy, setSpendBy] = useState('all');
  const [peopleBy, setPeopleBy] = useState('ai');
  const [runsBy, setRunsBy] = useState('agents');
  const [metric, setMetric] = useState('cost');
  const [grain, setGrain] = useState('day');
  const [modelBy, setModelBy] = useState('cost');

  const { kpi } = current;
  const before = previous?.kpi;
  const days = rangeDays(current.range);
  const empty = `Nothing for ${days === 1 ? 'this day' : `these ${daysLabel(days)}`}.`;

  // «▲ +32% vs $6.98»
  const versus = (now, then, kind, format) => {
    if (!before) return null;
    const change = delta(now, then, kind);
    return (
      <>
        <ConceptDelta delta={change} /> vs {format(then)}
      </>
    );
  };

  const spend = {
    all: { tip: TIPS.spent, now: kpi.cost, then: before?.cost, onMore: () => onOpenTab(TAB.costs) },
    people: {
      tip: TIPS.peopleSpend,
      now: Math.max(0, kpi.cost - kpi.automationCost),
      then: before && Math.max(0, before.cost - before.automationCost),
      onMore: () => onOpenTab(TAB.costs),
    },
    automations: {
      tip: TIPS.automations,
      now: kpi.automationCost,
      then: before?.automationCost,
      onMore: () => onOpenTable('automations'),
    },
  }[spendBy];
  const people =
    peopleBy === 'ai'
      ? { tip: TIPS.usedAi, now: kpi.usedAi, then: before?.usedAi, word: 'used AI' }
      : { tip: TIPS.active, now: kpi.active, then: before?.active, word: 'active' };
  const runs =
    runsBy === 'agents'
      ? { tip: TIPS.runs, now: kpi.agentRuns, then: before?.agentRuns, tab: TAB.agents }
      : { tip: TIPS.skillRuns, now: kpi.skillRuns, then: before?.skillRuns, tab: TAB.skills };

  const failedRate = share(kpi.failed, kpi.failedOf);
  const failedBefore = before && share(before.failed, before.failedOf);
  const failedChange =
    failedBefore == null
      ? null
      : failedRate > failedBefore + 1
        ? { text: `from ${percent(failedBefore)}`, tone: 'bad', arrow: '▲ ' }
        : failedRate < failedBefore - 1
          ? { text: `from ${percent(failedBefore)}`, tone: 'down', arrow: '▼ ' }
          : { text: `was ${percent(failedBefore)}`, tone: 'flat', arrow: '' };

  // The people of a week are not the sum of its days, so this series has no weekly view
  const canGroup = days > 7 && metric !== 'active';
  const shownGrain = canGroup ? grain : 'day';
  const { title, label, format, axis } = METRICS[metric];
  const chart = useMemo(
    () => groupSeries({ dates: current.daily.dates, series: current.daily[metric], grain: shownGrain }),
    [current, metric, shownGrain],
  );
  const chartBefore = useMemo(
    () =>
      previous
        ? groupSeries({ dates: previous.daily.dates, series: previous.daily[metric], grain: shownGrain })
            .series
        : null,
    [previous, metric, shownGrain],
  );
  const chartParts = useMemo(
    () => [{ label, color: COLORS.chart, legend: rangeLabel(current.range) }],
    [label, current.range],
  );
  const peak = Math.max(...chart.series);
  const peakDate = chart.dates[chart.series.indexOf(peak)]?.[0];

  const metricButtons = useMemo(
    () => METRIC_BUTTONS.filter(({ value }) => value !== 'active' || !isPersonalProject),
    [isPersonalProject],
  );
  const runsButtons = useMemo(
    () => RUNS_BUTTONS.filter(({ value }) => value !== 'skills' || canViewSkills),
    [canViewSkills],
  );

  const handleMetric = useCallback((_, value) => setMetric(value), []);
  const handleGrain = useCallback((_, value) => setGrain(value), []);
  const handleModelBy = useCallback((_, value) => setModelBy(value), []);
  const handleAdopter = useCallback(row => onOpenUser(row), [onOpenUser]);

  return (
    <Box sx={styles.root}>
      <Box
        sx={styles.tiles}
        data-tour={ANALYTICS_TOUR_TARGET_IDS.kpiCards}
      >
        <ConceptTile
          label="Spent"
          tooltip={spend.tip}
          buttons={SPEND_BUTTONS}
          selected={spendBy}
          onSelect={setSpendBy}
          value={money(spend.now)}
          note={
            <>
              {spendBy !== 'all' &&
                `${percent(share(spend.now, kpi.cost))} of all spent${before ? ' · ' : ''}`}
              {versus(spend.now, spend.then, 'cost', money)}
            </>
          }
          onMore={spend.onMore}
          testId="concept-tile-spend"
        />
        <ConceptTile
          label="Users"
          tooltip={people.tip}
          buttons={PEOPLE_BUTTONS}
          selected={peopleBy}
          onSelect={setPeopleBy}
          value={int(people.now)}
          suffix={`of ${int(kpi.team)}`}
          note={
            <>
              {`${Math.round(share(people.now, kpi.team))}% ${people.word}${before ? ' · ' : ''}`}
              {before && people.now === people.then
                ? 'same as before'
                : versus(people.now, people.then, 'good', int)}
            </>
          }
          onMore={() => onOpenTab(TAB.users)}
          testId="concept-tile-people"
        />
        <ConceptTile
          label="Runs"
          tooltip={runs.tip}
          buttons={runsButtons}
          selected={runsBy}
          onSelect={setRunsBy}
          value={int(runs.now)}
          note={versus(runs.now, runs.then, 'good', int)}
          onMore={() => onOpenTab(runs.tab)}
          testId="concept-tile-runs"
        />
      </Box>
      <Box
        sx={[styles.strip, kpi.failed > 0 && styles.stripAlert]}
        data-testid="concept-failed-strip"
      >
        <Box sx={styles.stripLabel}>
          <Typography
            variant="labelSmall"
            sx={styles.stripTitle}
            data-role="tile-label"
          >
            Failed model calls
          </Typography>
          <InfoTooltip infoTooltip={{ title: TIPS.failed, icon: { width: 12, height: 12 } }} />
        </Box>
        <Typography
          variant="headingSmall"
          sx={[styles.stripValue, kpi.failed > 0 && styles.stripAlertValue]}
        >
          {kpi.failedOf ? percent(failedRate) : '—'}
        </Typography>
        <Typography
          component="div"
          variant="bodySmall"
          sx={styles.stripNote}
        >
          {failedChange && Boolean(kpi.failedOf) && (
            <>
              <ConceptDelta delta={failedChange} />
              {' · '}
            </>
          )}
          {`${int(kpi.failed)} of ${int(kpi.failedOf)} from users' accounts`}
        </Typography>
        <ConceptLink
          onClick={() => onOpenTab(TAB.health)}
          sx={styles.stripMore}
        >
          More details
        </ConceptLink>
      </Box>
      {/* One day: one bar says nothing the tiles and the lists do not */}
      {days > 1 && (
        <ConceptCard
          title={`${title} per ${shownGrain}`}
          testId="concept-overview-chart"
          controls={
            <>
              <TabGroupButton
                arrayBtn={metricButtons}
                value={metric}
                onChange={handleMetric}
                size="xsmall"
                disableTooltip
                aria-label="Chart metric"
              />
              {canGroup && (
                <TabGroupButton
                  arrayBtn={GRAIN_BUTTONS}
                  value={grain}
                  onChange={handleGrain}
                  size="xsmall"
                  disableTooltip
                  aria-label="Chart step"
                />
              )}
            </>
          }
        >
          <ConceptBarChart
            dates={chart.dates}
            values={chart.series}
            previous={chartBefore}
            parts={chartParts}
            previousLabel={`Previous ${daysLabel(days)}`}
            formatValue={format}
            formatAxis={axis}
            note={
              peak > 0 &&
              `Peak ${format(peak)} ${shownGrain === 'week' ? 'in the week of' : 'on'} ${shortDate(peakDate)}`
            }
          />
        </ConceptCard>
      )}
      <Box sx={styles.pair}>
        <ConceptCard
          title="Who drives the work"
          tooltip={TIPS.who}
          subtitle="Model calls and tool runs by user, agents and skills included"
        >
          <ConceptTopList
            rows={current.adopters}
            getValue={getEvents}
            formatValue={int}
            color={COLORS.person}
            onRowClick={handleAdopter}
            emptyText={empty}
          />
          <ConceptLink
            onClick={() => onOpenTab(TAB.users)}
            sx={styles.more}
          >
            All users
          </ConceptLink>
        </ConceptCard>
        <ConceptCard
          title="Automations"
          tooltip={TIPS.automations}
          subtitle="Spent by trigger and entity type"
        >
          <ConceptTopList
            rows={current.automations}
            previousRows={previous?.automations}
            getValue={getCost}
            formatValue={money}
            color={COLORS.automation}
            emptyText={empty}
          />
          {current.automations.length > 0 && (
            <ConceptLink
              onClick={() => onOpenTable('automations')}
              sx={styles.more}
            >
              Show all
            </ConceptLink>
          )}
        </ConceptCard>
      </Box>
      <ConceptCard
        title="Models"
        tooltip={TIPS.models}
        controls={
          <TabGroupButton
            arrayBtn={MODEL_BUTTONS}
            value={modelBy}
            onChange={handleModelBy}
            size="xsmall"
            disableTooltip
            aria-label="Models by"
          />
        }
      >
        <ConceptTopList
          rows={current.models}
          previousRows={previous?.models}
          getValue={modelBy === 'cost' ? getCost : getCalls}
          formatValue={modelBy === 'cost' ? money : short}
          deltaKind={modelBy === 'cost' ? 'cost' : 'good'}
          color={COLORS.model}
          emptyText={empty}
        />
        {current.models.length > 0 && (
          <ConceptLink
            onClick={() => onOpenTable(modelBy === 'cost' ? 'models' : 'modelCalls')}
            sx={styles.more}
          >
            {`Show all ${current.models.length} models`}
          </ConceptLink>
        )}
      </ConceptCard>
    </Box>
  );
});

ConceptOverview.displayName = 'ConceptOverview';

/** @type {MuiSx} */
const conceptOverviewStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  tiles: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: '1rem',
    '@container analytics (max-width: 43rem)': { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
  pair: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)',
    gap: '1rem',
    '@container analytics (max-width: 46rem)': { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
  strip: ({ palette }) => ({
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '0.25rem 0.75rem',
    padding: '0.625rem 1rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
    '& > button': { opacity: 0, transition: 'opacity 0.15s' },
    '&:hover > button, &:focus-within > button': { opacity: 1 },
    '@media (hover: none)': { '& > button': { opacity: 1 } },
  }),
  // any failed call makes the strip red, as a failed run's Result tile: no threshold
  stripAlert: ({ palette }) => ({
    backgroundColor: alpha(palette.error.main, 0.12),
    boxShadow: `inset 0 0 0 0.0625rem ${alpha(palette.error.main, 0.45)}`,
  }),
  stripAlertValue: ({ palette }) => ({ color: palette.text.errorStrong }),
  stripLabel: { display: 'flex', alignItems: 'center', gap: '0.25rem' },
  stripTitle: tileLabelSx,
  stripValue: ({ palette }) => ({ color: palette.text.secondary }),
  stripNote: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
  stripMore: { alignSelf: 'center', marginLeft: 'auto' },
  more: { marginTop: '0.625rem' },
});

export default ConceptOverview;
