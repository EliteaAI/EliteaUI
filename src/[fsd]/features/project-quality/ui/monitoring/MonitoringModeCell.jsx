import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { toModeLabel, toSampleLabel } from '@/[fsd]/features/agent-monitoring/lib';
import { Text } from '@/[fsd]/shared/ui';

import { monitoringCellsStyles } from './monitoringCells.styles';

// The mode, and its sample on the row's hover
const MonitoringModeCell = memo(props => {
  const { row } = props;

  return (
    <Box sx={monitoringCellsStyles.twoLines}>
      <Typography
        variant="bodySmall"
        sx={monitoringCellsStyles.cellText}
      >
        {toModeLabel(row).split(' · ')[0]}
      </Typography>
      <Text.EllipsisTypography sx={monitoringCellsStyles.onHover}>
        {toSampleLabel(row)}
      </Text.EllipsisTypography>
    </Box>
  );
});

MonitoringModeCell.displayName = 'MonitoringModeCell';

export default MonitoringModeCell;
