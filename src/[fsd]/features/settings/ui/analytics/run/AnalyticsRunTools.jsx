import { memo, useMemo } from 'react';

import { Box } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsFormatHelpers, AnalyticsRunHelpers } from '@/[fsd]/features/settings/lib/helpers';

import AnalyticsCardTable from '../card/AnalyticsCardTable';
import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsTile from '../components/AnalyticsTile';
import AnalyticsMetric from '../lists/AnalyticsMetric';
import { analyticsListStyles } from '../lists/analyticsLists.styles';
import { runCardHref } from './runCardHref';

const { LIST_TIPS, RUN_TIPS } = AnalyticsV2Constants;
const { duration, int } = AnalyticsFormatHelpers;

const getHref = target => runCardHref(target.tab, target.id);

// Tools of a run: how many calls, how many failed, how long they took, and each tool's row
const AnalyticsRunTools = memo(props => {
  const { page } = props;

  const listStyles = analyticsListStyles();

  const { calls, failed, average } = useMemo(() => {
    const totalCalls = page.tools.reduce((total, tool) => total + tool.calls, 0);
    return {
      calls: totalCalls,
      failed: page.tools.reduce((total, tool) => total + tool.failed, 0),
      average: totalCalls
        ? page.tools.reduce((total, tool) => total + tool.calls * tool.ms, 0) / totalCalls
        : 0,
    };
  }, [page.tools]);

  return (
    <Box sx={listStyles.root}>
      <Box sx={listStyles.tiles}>
        <AnalyticsTile
          label="Calls"
          tooltip={LIST_TIPS.toolCalls}
          value={int(calls)}
          testId="analytics-run-tool-calls"
        />
        <AnalyticsMetric
          mode="failure"
          label="Failed calls"
          tooltip={LIST_TIPS.toolFailed}
          current={[failed, calls]}
          testId="analytics-run-tool-failed"
        />
        <AnalyticsTile
          label="Average time"
          tooltip={LIST_TIPS.toolTime}
          value={duration(average)}
          testId="analytics-run-tool-time"
        />
      </Box>
      <AnalyticsCard
        title="Tools"
        tooltip={RUN_TIPS.tools}
        testId="analytics-run-tools"
      >
        <AnalyticsCardTable
          rows={page.tools}
          columns={AnalyticsRunHelpers.RUN_TOOL_COLUMNS}
          label="Tools"
          getHref={getHref}
        />
      </AnalyticsCard>
    </Box>
  );
});

AnalyticsRunTools.displayName = 'AnalyticsRunTools';

export default AnalyticsRunTools;
