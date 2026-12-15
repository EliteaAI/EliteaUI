import { memo, useMemo, useState } from 'react';

import { Box } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsListsHelpers, AnalyticsPeriodHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { useAnalyticsSkillsList } from '@/[fsd]/features/settings/lib/hooks';

import AnalyticsListChart from './AnalyticsListChart';
import AnalyticsListState from './AnalyticsListState';
import AnalyticsListTable from './AnalyticsListTable';
import AnalyticsMetric from './AnalyticsMetric';
import { analyticsListStyles } from './analyticsLists.styles';

const { AGENT_USE_BUTTONS, LIST_TIPS } = AnalyticsV2Constants;
const { skillUses, sum } = AnalyticsListsHelpers;
const { emptyPeriod } = AnalyticsPeriodHelpers;

const RUNS_NAMES = ['Runs'];

// Skills: uses (own runs and in agents and chats), failed runs, spent, runs per day, the table of skills
const AnalyticsSkills = memo(props => {
  const { projectId, range, period, compare, days, getHref, onOpen } = props;

  const styles = analyticsListStyles();
  const [mode, setMode] = useState('all');
  const [unit, setUnit] = useState('cost');

  const { data, isError } = useAnalyticsSkillsList({ projectId, range, withPrevious: compare });

  const totals = useMemo(() => {
    if (!data) return null;
    const { current, before } = data.rows;
    return {
      uses: skillUses(current, mode),
      usesBefore: before && skillUses(before, mode),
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
      data-testid="analytics-page-skills"
    >
      <Box sx={styles.tiles}>
        <AnalyticsMetric
          label="Uses"
          tooltip={LIST_TIPS.skillUses}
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
          tooltip={LIST_TIPS.skillFailed}
          current={totals.failed}
          previous={totals.failedBefore}
          compare={withBefore}
          days={days}
          testId="analytics-tile-failed"
        />
        <AnalyticsMetric
          mode="spend"
          tooltip={LIST_TIPS.skillSpent}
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
        values={current.daily.skillRuns}
        previous={previous?.daily.skillRuns}
        names={RUNS_NAMES}
        compare={withBefore && Boolean(previous)}
        days={days}
        range={range}
      />
      <AnalyticsListTable
        tab="skills"
        title="Skills"
        rows={data.rows.current}
        placeholder="Search skills"
        cut={data.cut}
        emptyText={`Nothing ${emptyPeriod(range)}.`}
        getHref={getHref}
        onOpen={onOpen}
      />
    </Box>
  );
});

AnalyticsSkills.displayName = 'AnalyticsSkills';

export default AnalyticsSkills;
