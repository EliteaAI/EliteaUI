import { memo, useCallback } from 'react';

import { Box, MenuItem, Select } from '@mui/material';

import ConceptCard from './ConceptCard';
import ConceptGrid from './ConceptGrid';
import ConceptListChart from './ConceptListChart';
import ConceptMetric from './ConceptMetric';
import ConceptSwitch from './ConceptSwitch';
import { COLORS, TIPS } from './analytics.constants';
import { int } from './analytics.helpers';
import { HINT, NO_AI_COLOR } from './analyticsLists.constants';
import { activityRows, emptyPeriod, listStyles, sum } from './analyticsLists.helpers';
import { useListState } from './analyticsLists.state';

const USER_BUTTONS = [
  { value: 'all', label: 'Active' },
  { value: 'ai', label: 'Used AI' },
];
const GRAIN_BUTTONS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
];
const ROLES = [
  ['all', 'All roles'],
  ['admin', 'Admin'],
  ['editor', 'Editor'],
  ['viewer', 'Viewer'],
];

const ConceptPeople = memo(props => {
  const { current, previous, kpi, previousKpi, compare, days, range } = props;
  const [mode, setMode] = useListState('users', 'all');
  const [grain, setGrain] = useListState('activity-grain', 'day');
  const [role, setRole] = useListState('role', 'all');
  const styles = listStyles();
  const ai = mode === 'ai';
  const countKey = ai ? 'ai_active_users' : 'unique_users';
  const step = days > 7 ? grain : 'day';
  const rows = activityRows(current.act, step, role);
  const two = rows.some(row => row[2] > row[3]);
  const hasActivity = rows.some(row => row[2] > 0);
  const handleRole = useCallback(event => setRole(event.target.value), [setRole]);
  const controls = (
    <>
      <Select
        size="small"
        value={role}
        onChange={handleRole}
        inputProps={{ 'aria-label': 'Role' }}
        sx={roleSelectSx}
      >
        {ROLES.map(([value, label]) => (
          <MenuItem
            key={value}
            value={value}
          >
            {label}
          </MenuItem>
        ))}
      </Select>
      {days > 7 && (
        <ConceptSwitch
          buttons={GRAIN_BUTTONS}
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
      data-testid="concept-page-people"
    >
      <Box sx={styles.tiles}>
        <ConceptMetric
          label="Users"
          tooltip={ai ? TIPS.usedAi : TIPS.active}
          current={kpi[countKey] || 0}
          previous={previousKpi[countKey] || 0}
          suffix={`of ${kpi.total_project_users}`}
          compare={compare}
          days={days}
          buttons={USER_BUTTONS}
          selected={mode}
          onSelect={setMode}
        />
        <ConceptMetric
          label="Model calls"
          tooltip={HINT.pCalls}
          current={sum(current.people, 'llm')}
          previous={sum(previous.people, 'llm')}
          compare={compare}
          days={days}
        />
        <ConceptMetric
          label="Failed calls"
          tooltip={HINT.pFail}
          mode="failure"
          current={[sum(current.people, 'err'), sum(current.people, 'ev')]}
          previous={[sum(previous.people, 'err'), sum(previous.people, 'ev')]}
          noun=" model and tool calls"
          compare={compare}
          days={days}
        />
      </Box>
      {hasActivity ? (
        <ConceptListChart
          title="Active users"
          dates={rows.map(row => (row[0] === row[1] ? [row[0]] : [row[0], row[1]]))}
          values={rows.map(row => (two ? [row[3], row[2] - row[3]] : row[2]))}
          previous={step === 'day' ? activityRows(previous.act, 'day', role).map(row => row[2]) : null}
          colors={two ? [COLORS.person, NO_AI_COLOR] : [COLORS.person]}
          names={two ? ['Used AI', 'Active, no AI'] : ['Active users']}
          compare={compare}
          days={days}
          range={range}
          own
          controls={controls}
          formatAxis={value => (Number.isInteger(+value) ? int(value) : '')}
        />
      ) : (
        days > 1 && (
          <ConceptCard
            title="Active users"
            controls={controls}
          >{`Nobody with this role was active ${emptyPeriod(days, range)}.`}</ConceptCard>
        )
      )}
      <ConceptGrid
        tab="people"
        title="Users"
        rows={current.people}
        placeholder="Search users"
        emptyText={`Nothing ${emptyPeriod(days, range)}.`}
      />
    </Box>
  );
});
ConceptPeople.displayName = 'ConceptPeople';
// As high as the switch beside it and in the card's 12 px: a 40 px field with 16 px text stretched the switch to its
// height, as the search field beside the lists' switch
const roleSelectSx = ({ palette }) => ({
  height: '1.5rem',
  fontSize: '0.75rem',
  '& .MuiSelect-select': { paddingTop: 0, paddingBottom: 0 },
  // the arrow grey as the pager's
  '& .MuiSelect-icon': { color: palette.icon.default, fill: palette.icon.default },
});

export default ConceptPeople;
