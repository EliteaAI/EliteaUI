import { memo } from 'react';

import { Box } from '@mui/material';

import { formatPercent, toReasonLabel } from '@/[fsd]/features/agent-monitoring/lib';
import { MonitoringStatusCell } from '@/[fsd]/features/agent-monitoring/ui';
import { Text } from '@/[fsd]/shared/ui';

import { monitoringCellsStyles } from './monitoringCells.styles';

// The status, and under it what stopped the agent (or its coverage for a warning)
const MonitoringStateCell = memo(props => {
  const { row } = props;

  return (
    <Box sx={monitoringCellsStyles.twoLines}>
      <MonitoringStatusCell
        status={row.status}
        state={row.state}
      />
      {row.status !== 'passed' && (
        <Text.EllipsisTypography sx={monitoringCellsStyles.second}>
          {row.status === 'warning'
            ? `Coverage ${formatPercent(row.coverage)}`
            : toReasonLabel(row.reason_code ?? '')}
        </Text.EllipsisTypography>
      )}
    </Box>
  );
});

MonitoringStateCell.displayName = 'MonitoringStateCell';

export default MonitoringStateCell;
