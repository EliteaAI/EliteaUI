import { memo, useMemo } from 'react';

import { Box } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import {
  AnalyticsFormatHelpers,
  AnalyticsListsHelpers,
  AnalyticsPeriodHelpers,
} from '@/[fsd]/features/settings/lib/helpers';
import { useAnalyticsToolsList } from '@/[fsd]/features/settings/lib/hooks';

import AnalyticsChange from '../components/AnalyticsChange';
import AnalyticsListChart from './AnalyticsListChart';
import AnalyticsListState from './AnalyticsListState';
import AnalyticsListTable from './AnalyticsListTable';
import AnalyticsMetric from './AnalyticsMetric';
import { analyticsListStyles } from './analyticsLists.styles';

const { LIST_TIPS } = AnalyticsV2Constants;
const { duration } = AnalyticsFormatHelpers;
const { averageTime, normalizeName, sum, timeChange } = AnalyticsListsHelpers;
const { emptyPeriod } = AnalyticsPeriodHelpers;

// Tools: calls, failed calls, average time, calls per day, the table of tools.
// A tool that is an agent or a pipeline another agent called wears its type icon.
const AnalyticsTools = memo(props => {
  const { projectId, range, period, compare, days, getHref, onOpen } = props;

  const styles = analyticsListStyles();

  const { data, isError } = useAnalyticsToolsList({ projectId, range, withPrevious: compare });

  const agentKinds = useMemo(
    () => new Map((data?.agents ?? []).map(agent => [normalizeName(agent.name), agent.kind || 'agent'])),
    [data],
  );
  const getKind = useMemo(() => row => agentKinds.get(normalizeName(row.name)) ?? 'tool', [agentKinds]);

  if (!data) return <AnalyticsListState isError={isError} />;

  const { current, previous } = period;
  const rows = data.rows.current;
  const before = data.rows.before;
  const withBefore = compare && Boolean(before);
  const average = averageTime(rows);

  return (
    <Box
      sx={styles.root}
      data-testid="analytics-page-tools"
    >
      <Box sx={styles.tiles}>
        <AnalyticsMetric
          label="Calls"
          tooltip={LIST_TIPS.toolCalls}
          current={sum(rows, 'runs')}
          previous={before && sum(before, 'runs')}
          compare={withBefore}
          days={days}
          testId="analytics-tile-calls"
        />
        <AnalyticsMetric
          mode="failure"
          label="Failed calls"
          tooltip={LIST_TIPS.toolFailed}
          current={[sum(rows, 'failed'), sum(rows, 'runs')]}
          previous={before && [sum(before, 'failed'), sum(before, 'runs')]}
          compare={withBefore}
          days={days}
          testId="analytics-tile-failed"
        />
        <AnalyticsMetric
          label="Average time"
          tooltip={LIST_TIPS.toolTime}
          value={duration(average)}
          note={withBefore && <AnalyticsChange change={timeChange(average, averageTime(before))} />}
          testId="analytics-tile-time"
        />
      </Box>
      <AnalyticsListChart
        title="Calls per day"
        dates={current.daily.dates}
        values={current.daily.toolRuns}
        previous={previous?.daily.toolRuns}
        names={['Calls']}
        compare={withBefore && Boolean(previous)}
        days={days}
        range={range}
      />
      <AnalyticsListTable
        tab="tools"
        title="Tools"
        tooltip={LIST_TIPS.toolsTable}
        rows={rows}
        placeholder="Search tools"
        emptyText={`Nothing ${emptyPeriod(range)}.`}
        getKind={getKind}
        getHref={getHref}
        onOpen={onOpen}
      />
    </Box>
  );
});

AnalyticsTools.displayName = 'AnalyticsTools';

export default AnalyticsTools;
