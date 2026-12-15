import { memo, useCallback, useMemo, useState } from 'react';

import { Box, MenuItem, Select } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import {
  AnalyticsFormatHelpers,
  AnalyticsListsHelpers,
  AnalyticsPeriodHelpers,
} from '@/[fsd]/features/settings/lib/helpers';
import { useAnalyticsUsersList } from '@/[fsd]/features/settings/lib/hooks';

import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsSwitch from '../components/AnalyticsSwitch';
import AnalyticsListChart from './AnalyticsListChart';
import AnalyticsListState from './AnalyticsListState';
import AnalyticsListTable from './AnalyticsListTable';
import AnalyticsMetric from './AnalyticsMetric';
import { analyticsListStyles } from './analyticsLists.styles';

const { ACTIVITY_GRAIN_BUTTONS, COLORS, LIST_TIPS, PEOPLE_BUTTONS, TIPS } = AnalyticsV2Constants;
const { int } = AnalyticsFormatHelpers;
const { sum } = AnalyticsListsHelpers;
const { emptyPeriod } = AnalyticsPeriodHelpers;

const ALL_ROLES = { label: 'All roles', value: 'all' };
const AI_COLORS = [COLORS.person, COLORS.noAi];
const ACTIVE_COLORS = [COLORS.person];
const AI_NAMES = ['Used AI', 'Active, no AI'];
const ACTIVE_NAMES = ['Active users'];

const wholeUsers = value => (Number.isInteger(+value) ? int(value) : '');

// Users: active (or AI) users of the team, model calls, failed calls; active users per day, week or month,
// by role; the table of users
const AnalyticsUsers = memo(props => {
  const { projectId, range, period, compare, days, isPersonalProject, getHref, onOpen } = props;

  const styles = analyticsListStyles();
  const [mode, setMode] = useState('active');
  const [grain, setGrain] = useState('day');
  const [role, setRole] = useState('all');

  // Shorter than a week, only days make sense
  const step = days > 7 ? grain : 'day';
  const { data, isError } = useAnalyticsUsersList({
    projectId,
    range,
    withPrevious: compare,
    grain: step,
    role,
  });

  const handleRole = useCallback(event => setRole(event.target.value), []);

  const roleOptions = useMemo(
    () => [ALL_ROLES, ...(data?.roles ?? []).map(name => ({ label: name, value: name }))],
    [data],
  );

  const totals = useMemo(() => {
    if (!data) return null;
    const { current: rows, before } = data.rows;
    return {
      calls: sum(rows, 'llm'),
      callsBefore: before && sum(before, 'llm'),
      failed: [sum(rows, 'failed'), sum(rows, 'events')],
      failedBefore: before && [sum(before, 'failed'), sum(before, 'events')],
    };
  }, [data]);

  const activity = useMemo(() => {
    if (!data) return null;
    const rows = data.activity;
    const splitsAi = rows.some(row => row[2] > row[3]);
    return {
      hasActivity: rows.some(row => row[2] > 0),
      splitsAi,
      dates: rows.map(row => (row[0] === row[1] ? [row[0]] : [row[0], row[1]])),
      values: rows.map(row => (splitsAi ? [row[3], row[2] - row[3]] : row[2])),
      previous: step === 'day' && data.activityBefore ? data.activityBefore.map(row => row[2]) : null,
    };
  }, [data, step]);

  if (!data) return <AnalyticsListState isError={isError} />;

  const { current, previous } = period;
  const rows = data.rows.current;
  const before = data.rows.before;
  const withBefore = compare && Boolean(before);
  const ai = mode === 'ai';
  const team = current.kpi.team;
  const count = ai ? current.kpi.usedAi : current.kpi.active;
  const countBefore = previous && (ai ? previous.kpi.usedAi : previous.kpi.active);

  const controls = (
    <>
      {!isPersonalProject && (
        <Select
          size="small"
          value={role}
          onChange={handleRole}
          inputProps={{ 'aria-label': 'Role', 'data-testid': 'analytics-users-role-select' }}
          sx={styles.roleSelect}
        >
          {roleOptions.map(({ label, value }) => (
            <MenuItem
              key={value}
              value={value}
            >
              {label}
            </MenuItem>
          ))}
        </Select>
      )}
      {days > 7 && (
        <AnalyticsSwitch
          buttons={ACTIVITY_GRAIN_BUTTONS}
          value={grain}
          onChange={setGrain}
          label="Activity grouping"
        />
      )}
    </>
  );

  return (
    <Box
      sx={styles.root}
      data-testid="analytics-page-users"
    >
      <Box sx={styles.tiles}>
        <AnalyticsMetric
          label="Users"
          tooltip={ai ? TIPS.usedAi : TIPS.active}
          current={count}
          previous={countBefore}
          suffix={`of ${int(team)}`}
          compare={withBefore && Boolean(previous)}
          days={days}
          buttons={PEOPLE_BUTTONS}
          selected={mode}
          onSelect={setMode}
          testId="analytics-tile-users"
        />
        <AnalyticsMetric
          label="Model calls"
          tooltip={LIST_TIPS.userCalls}
          current={totals.calls}
          previous={totals.callsBefore}
          compare={withBefore}
          days={days}
          testId="analytics-tile-calls"
        />
        <AnalyticsMetric
          mode="failure"
          label="Failed calls"
          tooltip={LIST_TIPS.userFailed}
          current={totals.failed}
          previous={totals.failedBefore}
          noun=" model and tool calls"
          compare={withBefore}
          days={days}
          testId="analytics-tile-failed"
        />
      </Box>
      {activity.hasActivity ? (
        <AnalyticsListChart
          title="Active users"
          tooltip={LIST_TIPS.activeUsers}
          testId="analytics-users-chart"
          dates={activity.dates}
          values={activity.values}
          previous={activity.previous}
          colors={activity.splitsAi ? AI_COLORS : ACTIVE_COLORS}
          names={activity.splitsAi ? AI_NAMES : ACTIVE_NAMES}
          compare={withBefore}
          days={days}
          range={range}
          own
          controls={controls}
          formatAxis={wholeUsers}
        />
      ) : (
        days > 1 && (
          <AnalyticsCard
            title="Active users"
            tooltip={LIST_TIPS.activeUsers}
            controls={controls}
          >
            {`Nobody with this role was active ${emptyPeriod(range)}.`}
          </AnalyticsCard>
        )
      )}
      <AnalyticsListTable
        tab="users"
        title="Users"
        rows={rows}
        placeholder="Search users"
        cut={data.cut}
        emptyText={`Nothing ${emptyPeriod(range)}.`}
        getHref={getHref}
        onOpen={onOpen}
      />
    </Box>
  );
});

AnalyticsUsers.displayName = 'AnalyticsUsers';

export default AnalyticsUsers;
