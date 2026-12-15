import { memo, useCallback, useMemo } from 'react';

import { useNavigate, useSearchParams } from 'react-router-dom';

import { Box } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsFormatHelpers, AnalyticsUrlStateHelpers } from '@/[fsd]/features/settings/lib/helpers';

import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsSplitBar from '../components/AnalyticsSplitBar';
import AnalyticsTile from '../components/AnalyticsTile';
import AnalyticsTokenParts from '../components/AnalyticsTokenParts';
import AnalyticsTopList from '../components/AnalyticsTopList';
import AnalyticsMetric from '../lists/AnalyticsMetric';
import { analyticsListStyles } from '../lists/analyticsLists.styles';
import { runCardHref } from './runCardHref';

const { COLORS, RUN_TIPS, UNITS } = AnalyticsV2Constants;
const { int, money, short } = AnalyticsFormatHelpers;

const getCost = row => row.cost;
const getTokens = row => row.tokens;

// Costs of a run: what it spent (or used in tokens), by part, and by model, agent and skill
const AnalyticsRunCosts = memo(props => {
  const { page } = props;

  const styles = analyticsRunCostsStyles();
  const listStyles = analyticsListStyles();
  const navigate = useNavigate();

  // Spent or Tokens is kept in the address, so a link, a reload and the Back button keep the choice
  const [searchParams, setSearchParams] = useSearchParams();
  const unit = AnalyticsUrlStateHelpers.readAnalyticsUnit(searchParams);
  const handleUnitChange = useCallback(
    next =>
      setSearchParams(previous => AnalyticsUrlStateHelpers.writeAnalyticsUnit(previous, next), {
        replace: true,
      }),
    [setSearchParams],
  );

  const isTokens = unit === UNITS.tokens;
  const format = isTokens ? short : money;
  const getValue = isTokens ? getTokens : getCost;
  const total = isTokens ? page.tokens : page.cost;

  const handleOpenAgent = useCallback(row => row.id && navigate(runCardHref('agents', row.id)), [navigate]);
  const handleOpenSkill = useCallback(row => row.id && navigate(runCardHref('skills', row.id)), [navigate]);

  const lists = useMemo(
    () => [
      { id: 'models', title: 'By model', rows: page.models, color: COLORS.model },
      {
        id: 'agents',
        title: 'By agent',
        tip: RUN_TIPS.agents,
        rows: page.agents,
        color: COLORS.agent,
        onRowClick: handleOpenAgent,
      },
      {
        id: 'skills',
        title: 'By skill',
        rows: page.skills,
        color: COLORS.skill,
        onRowClick: handleOpenSkill,
      },
    ],
    [page.models, page.agents, page.skills, handleOpenAgent, handleOpenSkill],
  );

  return (
    <Box sx={listStyles.root}>
      <Box sx={listStyles.tiles}>
        <AnalyticsMetric
          mode="spend"
          tooltip={isTokens ? RUN_TIPS.tokens : RUN_TIPS.spent}
          current={[page.cost, page.tokens]}
          unit={unit}
          onUnitChange={handleUnitChange}
          testId="analytics-run-spent"
        />
        <AnalyticsTile
          label="Model calls"
          tooltip={RUN_TIPS.calls}
          value={int(page.modelCalls)}
          testId="analytics-run-calls"
        />
        <AnalyticsTile
          label="Per model call"
          tooltip={RUN_TIPS.perCall}
          value={page.modelCalls ? format(total / page.modelCalls) : '—'}
          testId="analytics-run-per-call"
        />
      </Box>
      <AnalyticsCard
        title="By part"
        tooltip={RUN_TIPS.parts}
        testId="analytics-run-parts"
      >
        {isTokens ? (
          <AnalyticsTokenParts values={page.tokenParts} />
        ) : (
          <AnalyticsSplitBar
            values={page.costParts}
            formatValue={money}
          />
        )}
      </AnalyticsCard>
      <Box sx={styles.lists}>
        {lists
          .filter(({ rows }) => rows.some(row => getValue(row) > 0))
          .map(({ id, title, tip, rows, color, onRowClick }) => (
            <AnalyticsCard
              key={id}
              title={title}
              tooltip={tip}
              testId={`analytics-run-${id}`}
            >
              <AnalyticsTopList
                rows={rows}
                getValue={getValue}
                formatValue={format}
                color={color}
                onRowClick={onRowClick}
              />
            </AnalyticsCard>
          ))}
      </Box>
    </Box>
  );
});

AnalyticsRunCosts.displayName = 'AnalyticsRunCosts';

/** @type {MuiSx} */
const analyticsRunCostsStyles = () => ({
  lists: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '1rem',
    '@container analytics (max-width: 46rem)': { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
});

export default AnalyticsRunCosts;
