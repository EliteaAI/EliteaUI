import { memo, useMemo, useState } from 'react';

import { Box } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsListsHelpers, AnalyticsPeriodHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { useAnalyticsAgentsList } from '@/[fsd]/features/settings/lib/hooks';

import AnalyticsListChart from './AnalyticsListChart';
import AnalyticsListState from './AnalyticsListState';
import AnalyticsListTable from './AnalyticsListTable';
import AnalyticsMetric from './AnalyticsMetric';
import { analyticsListStyles } from './analyticsLists.styles';

const { AGENT_USE_BUTTONS, LIST_TIPS } = AnalyticsV2Constants;
const { agentUses, sum } = AnalyticsListsHelpers;
const { emptyPeriod } = AnalyticsPeriodHelpers;

const RUNS_NAMES = ['Runs'];

const defaultKind = row => row.kind || 'agent';

// Agents & Pipelines: uses, failed runs, spent, runs per day, and the table of every agent and pipeline
const AnalyticsAgents = memo(props => {
  const { projectId, range, period, compare, days, getHref, onOpen } = props;

  const styles = analyticsListStyles();
  const [mode, setMode] = useState('all');
  const [unit, setUnit] = useState('cost');

  const { data, isError } = useAnalyticsAgentsList({ projectId, range, withPrevious: compare });

  const totals = useMemo(() => {
    if (!data) return null;
    const { current, before } = data.rows;
    return {
      uses: agentUses(current, data.tools.current, mode),
      usesBefore: before && agentUses(before, data.tools.before ?? [], mode),
      failed: [sum(current, 'failed'), sum(current, 'runs')],
      failedBefore: before && [sum(before, 'failed'), sum(before, 'runs')],
      spent: [sum(current, 'cost'), sum(current, 'tokens')],
      spentBefore: before && [sum(before, 'cost'), sum(before, 'tokens')],
    };
  }, [data, mode]);

  if (!data) return <AnalyticsListState isError={isError} />;

  const { current, previous } = period;
  const withBefore = compare && Boolean(data.rows.before);

  return (
    <Box
      sx={styles.root}
      data-testid="analytics-page-agents"
    >
      <Box sx={styles.tiles}>
        <AnalyticsMetric
          label="Uses"
          tooltip={LIST_TIPS.agentUses}
          current={totals.uses}
          previous={totals.usesBefore}
          compare={withBefore}
          days={days}
          buttons={AGENT_USE_BUTTONS}
          selected={mode}
          onSelect={setMode}
          testId="analytics-tile-uses"
        />
        <AnalyticsMetric
          mode="failure"
          label="Failed runs"
          tooltip={LIST_TIPS.agentFailed}
          current={totals.failed}
          previous={totals.failedBefore}
          compare={withBefore}
          days={days}
          testId="analytics-tile-failed"
        />
        <AnalyticsMetric
          mode="spend"
          tooltip={LIST_TIPS.agentSpent}
          current={totals.spent}
          previous={totals.spentBefore}
          compare={withBefore}
          days={days}
          unit={unit}
          onUnitChange={setUnit}
          testId="analytics-tile-spent"
        />
      </Box>
      <AnalyticsListChart
        title="Runs per day"
        dates={current.daily.dates}
        values={current.daily.agentRuns}
        previous={previous?.daily.agentRuns}
        names={RUNS_NAMES}
        compare={withBefore && Boolean(previous)}
        days={days}
        range={range}
      />
      <AnalyticsListTable
        tab="agents"
        title="Agents & Pipelines"
        rows={data.rows.current}
        tools={data.tools.current}
        placeholder="Search by name"
        emptyText={`Nothing ${emptyPeriod(range)}.`}
        getKind={defaultKind}
        cut={data.cut}
        getHref={getHref}
        onOpen={onOpen}
      />
    </Box>
  );
});

AnalyticsAgents.displayName = 'AnalyticsAgents';

export default AnalyticsAgents;
