import { memo } from 'react';

import { Box } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsFormatHelpers, AnalyticsRunHelpers } from '@/[fsd]/features/settings/lib/helpers';

import AnalyticsCardTable from '../card/AnalyticsCardTable';
import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsTile from '../components/AnalyticsTile';
import AnalyticsFailureRates from '../lists/AnalyticsFailureRates';
import AnalyticsMetric from '../lists/AnalyticsMetric';
import { analyticsListStyles } from '../lists/analyticsLists.styles';

const { RUN_TIPS } = AnalyticsV2Constants;
const { int } = AnalyticsFormatHelpers;

// Health of a run: failed model and tool calls, how the run ended, the failure rate by type, the failed calls
const AnalyticsRunHealth = memo(props => {
  const { page } = props;

  const styles = analyticsRunHealthStyles();
  const listStyles = analyticsListStyles();

  const { llm, tool } = page.health;
  // The backend calls a run failed when any of its calls failed
  const isFailed = page.errors > 0;

  return (
    <Box sx={listStyles.root}>
      <Box sx={listStyles.tiles}>
        <AnalyticsMetric
          mode="failure"
          label="Failed model calls"
          tooltip={RUN_TIPS.failedModel}
          current={[llm[1], llm[0]]}
          note="No model calls in this run"
          testId="analytics-run-failed-model"
        />
        <AnalyticsMetric
          mode="failure"
          label="Failed tool calls"
          tooltip={RUN_TIPS.failedTool}
          current={[tool[1], tool[0]]}
          note="No tool calls in this run"
          testId="analytics-run-failed-tool"
        />
        <AnalyticsTile
          label="Result"
          tooltip={RUN_TIPS.result}
          value={isFailed ? 'Failed' : 'Success'}
          alert={isFailed}
          note={
            page.errors
              ? `${int(page.errors)} failed call${page.errors === 1 ? '' : 's'} inside`
              : 'No failed calls'
          }
          testId="analytics-run-result"
        />
      </Box>
      <AnalyticsFailureRates health={page.health} />
      {page.fails.length > 0 && (
        <AnalyticsCard
          title="Failed calls"
          testId="analytics-run-failed-calls"
        >
          <Box sx={styles.names}>
            <AnalyticsCardTable
              rows={page.fails}
              columns={AnalyticsRunHelpers.RUN_FAIL_COLUMNS}
              label="Failed calls"
              defaultSort="ts"
              isAscending
            />
          </Box>
        </AnalyticsCard>
      )}
    </Box>
  );
});

AnalyticsRunHealth.displayName = 'AnalyticsRunHealth';

/** @type {MuiSx} */
const analyticsRunHealthStyles = () => ({
  names: ({ palette }) => ({ '& tbody td:nth-of-type(3)': { color: palette.text.errorStrong } }),
});

export default AnalyticsRunHealth;
