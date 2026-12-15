// Overview: what happened and where to look. Three tiles, the failed-calls strip, one chart, three short lists.
import { memo, useCallback, useMemo, useState } from 'react';

import { Box } from '@mui/material';

import { ANALYTICS_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import {
  AnalyticsFormatHelpers,
  AnalyticsPeriodHelpers,
  AnalyticsSeriesHelpers,
} from '@/[fsd]/features/settings/lib/helpers';
import { AnalyticsTabConstants } from '@/[fsd]/shared/lib/constants';

import AnalyticsBarChart from '../components/AnalyticsBarChart';
import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsChange from '../components/AnalyticsChange';
import AnalyticsLink from '../components/AnalyticsLink';
import AnalyticsSwitch from '../components/AnalyticsSwitch';
import AnalyticsTile from '../components/AnalyticsTile';
import AnalyticsTopList from '../components/AnalyticsTopList';
import AnalyticsFailedStrip from './AnalyticsFailedStrip';

const { ANALYTICS_TAB_IDS: TAB } = AnalyticsTabConstants;
const {
  COLORS,
  GRAIN_BUTTONS,
  METRIC_BUTTONS,
  MODEL_BUTTONS,
  PEOPLE_BUTTONS,
  RUNS_BUTTONS,
  SPEND_BUTTONS,
  TIPS,
} = AnalyticsV2Constants;
const { axisMoney, delta, int, money, percent, share, short } = AnalyticsFormatHelpers;
const { daysLabel, rangeDays, rangeLabel, shortDate } = AnalyticsPeriodHelpers;

const METRICS = {
  cost: { title: 'Spent', label: 'Spent', format: money, axis: axisMoney },
  calls: { title: 'Model calls', label: 'Model calls', format: int, axis: short },
  active: { title: 'Active users', label: 'Active users', format: int, axis: int },
};

const getEvents = row => row.events;
const getCost = row => row.cost;
const getCalls = row => row.calls;

const AnalyticsOverview = memo(props => {
  const { current, previous, onOpenTab, onOpenUser, onOpenTable, canViewSkills, isPersonalProject } = props;

  const styles = analyticsOverviewStyles();

  const [spendBy, setSpendBy] = useState('all');
  const [peopleBy, setPeopleBy] = useState('ai');
  const [runsBy, setRunsBy] = useState('agents');
  const [metric, setMetric] = useState('cost');
  const [grain, setGrain] = useState('day');
  const [modelBy, setModelBy] = useState('cost');

  const { kpi } = current;
  const before = previous?.kpi;
  const days = rangeDays(current.range);
  const empty = useMemo(() => `Nothing for ${days === 1 ? 'this day' : `these ${daysLabel(days)}`}.`, [days]);

  // «▲ +32% vs $6.98»
  const versus = useCallback(
    (now, then, kind, format) => {
      if (!before) return null;
      return (
        <>
          <AnalyticsChange change={delta(now, then, kind)} /> vs {format(then)}
        </>
      );
    },
    [before],
  );

  const handleMoreCosts = useCallback(() => onOpenTab(TAB.costs), [onOpenTab]);

  const spend = useMemo(
    () =>
      ({
        all: { tip: TIPS.spent, now: kpi.cost, then: before?.cost, onMore: handleMoreCosts },
        people: {
          tip: TIPS.peopleSpend,
          now: Math.max(0, kpi.cost - kpi.automationCost),
          then: before && Math.max(0, before.cost - before.automationCost),
          onMore: handleMoreCosts,
        },
        automations: {
          tip: TIPS.automations,
          now: kpi.automationCost,
          then: before?.automationCost,
          onMore: () => onOpenTable('automations'),
        },
      })[spendBy],
    [spendBy, kpi, before, handleMoreCosts, onOpenTable],
  );
  const people = useMemo(
    () =>
      peopleBy === 'ai'
        ? { tip: TIPS.usedAi, now: kpi.usedAi, then: before?.usedAi, word: 'used AI' }
        : { tip: TIPS.active, now: kpi.active, then: before?.active, word: 'active' },
    [peopleBy, kpi, before],
  );
  const runs = useMemo(
    () =>
      runsBy === 'agents'
        ? { tip: TIPS.runs, now: kpi.agentRuns, then: before?.agentRuns, tab: TAB.agents }
        : { tip: TIPS.skillRuns, now: kpi.skillRuns, then: before?.skillRuns, tab: TAB.skills },
    [runsBy, kpi, before],
  );
  const handleMoreRuns = useCallback(() => onOpenTab(runs.tab), [onOpenTab, runs.tab]);

  // The people of a week are not the sum of its days, so this series has no weekly view
  const canGroup = days > 7 && metric !== 'active';
  const shownGrain = canGroup ? grain : 'day';
  const { title, label, format, axis } = METRICS[metric];
  const chart = useMemo(
    () =>
      AnalyticsSeriesHelpers.groupSeries({
        dates: current.daily.dates,
        series: current.daily[metric],
        grain: shownGrain,
      }),
    [current, metric, shownGrain],
  );
  const chartBefore = useMemo(
    () =>
      previous
        ? AnalyticsSeriesHelpers.groupSeries({
            dates: previous.daily.dates,
            series: previous.daily[metric],
            grain: shownGrain,
          }).series
        : null,
    [previous, metric, shownGrain],
  );
  const chartParts = useMemo(
    () => [{ label, color: COLORS.chart, legend: rangeLabel(current.range) }],
    [label, current.range],
  );
  const { peak, peakDate } = useMemo(() => {
    const max = Math.max(...chart.series);
    return { peak: max, peakDate: chart.dates[chart.series.indexOf(max)]?.[0] };
  }, [chart]);

  const metricButtons = useMemo(
    () => METRIC_BUTTONS.filter(({ value }) => value !== 'active' || !isPersonalProject),
    [isPersonalProject],
  );
  const runsButtons = useMemo(
    () => RUNS_BUTTONS.filter(({ value }) => value !== 'skills' || canViewSkills),
    [canViewSkills],
  );

  const handleMoreHealth = useCallback(() => onOpenTab(TAB.health), [onOpenTab]);
  const handleMoreUsers = useCallback(() => onOpenTab(TAB.users), [onOpenTab]);
  const handleMoreAutomations = useCallback(() => onOpenTable('automations'), [onOpenTable]);
  const handleMoreModels = useCallback(
    () => onOpenTable(modelBy === 'cost' ? 'models' : 'modelCalls'),
    [onOpenTable, modelBy],
  );

  return (
    <Box sx={styles.root}>
      <Box
        sx={styles.tiles}
        data-tour={ANALYTICS_TOUR_TARGET_IDS.kpiCards}
      >
        <AnalyticsTile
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
          testId="analytics-tile-spend"
        />
        <AnalyticsTile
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
          onMore={handleMoreUsers}
          testId="analytics-tile-people"
        />
        <AnalyticsTile
          label="Runs"
          tooltip={runs.tip}
          buttons={runsButtons}
          selected={runsBy}
          onSelect={setRunsBy}
          value={int(runs.now)}
          note={versus(runs.now, runs.then, 'good', int)}
          onMore={handleMoreRuns}
          testId="analytics-tile-runs"
        />
      </Box>
      <AnalyticsFailedStrip
        kpi={kpi}
        before={before}
        onMore={handleMoreHealth}
      />
      {/* One day: one bar says nothing the tiles and the lists do not */}
      {days > 1 && (
        <AnalyticsCard
          title={`${title} per ${shownGrain}`}
          testId="analytics-overview-chart"
          controls={
            <>
              <AnalyticsSwitch
                buttons={metricButtons}
                value={metric}
                onChange={setMetric}
                label="Chart metric"
              />
              {canGroup && (
                <AnalyticsSwitch
                  buttons={GRAIN_BUTTONS}
                  value={grain}
                  onChange={setGrain}
                  label="Chart step"
                />
              )}
            </>
          }
        >
          <AnalyticsBarChart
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
        </AnalyticsCard>
      )}
      <Box sx={styles.pair}>
        <AnalyticsCard
          title="Who drives the work"
          tooltip={TIPS.who}
          subtitle="Model calls and tool runs by user, agents and skills included"
        >
          <AnalyticsTopList
            rows={current.adopters}
            getValue={getEvents}
            formatValue={int}
            color={COLORS.person}
            onRowClick={onOpenUser}
            emptyText={empty}
          />
          <AnalyticsLink
            onClick={handleMoreUsers}
            sx={styles.more}
          >
            All users
          </AnalyticsLink>
        </AnalyticsCard>
        <AnalyticsCard
          title="Automations"
          tooltip={TIPS.automations}
          subtitle="Spent by trigger and entity type"
        >
          <AnalyticsTopList
            rows={current.automations}
            previousRows={previous?.automations}
            getValue={getCost}
            formatValue={money}
            color={COLORS.automation}
            emptyText={empty}
          />
          {current.automations.length > 0 && (
            <AnalyticsLink
              onClick={handleMoreAutomations}
              sx={styles.more}
            >
              Show all
            </AnalyticsLink>
          )}
        </AnalyticsCard>
      </Box>
      <AnalyticsCard
        title="Models"
        tooltip={TIPS.models}
        controls={
          <AnalyticsSwitch
            buttons={MODEL_BUTTONS}
            value={modelBy}
            onChange={setModelBy}
            label="Models by"
          />
        }
      >
        <AnalyticsTopList
          rows={current.models}
          previousRows={previous?.models}
          getValue={modelBy === 'cost' ? getCost : getCalls}
          formatValue={modelBy === 'cost' ? money : short}
          deltaKind={modelBy === 'cost' ? 'cost' : 'good'}
          color={COLORS.model}
          emptyText={empty}
        />
        {current.models.length > 0 && (
          <AnalyticsLink
            onClick={handleMoreModels}
            sx={styles.more}
          >
            {`Show all ${current.models.length} models`}
          </AnalyticsLink>
        )}
      </AnalyticsCard>
    </Box>
  );
});

AnalyticsOverview.displayName = 'AnalyticsOverview';

/** @type {MuiSx} */
const analyticsOverviewStyles = () => ({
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
  more: { marginTop: '0.625rem' },
});

export default AnalyticsOverview;
