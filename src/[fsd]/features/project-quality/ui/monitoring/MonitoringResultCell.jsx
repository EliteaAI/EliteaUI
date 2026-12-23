import { memo } from 'react';

import { Box } from '@mui/material';

import { formatPercent } from '@/[fsd]/features/agent-monitoring/lib';
import { MonitoringScoreCell } from '@/[fsd]/features/agent-monitoring/ui';
import { Text } from '@/[fsd]/shared/ui';

import { monitoringCellsStyles } from './monitoringCells.styles';

// The score with its change, and the coverage on the row's hover
const MonitoringResultCell = memo(props => {
  const { row } = props;
  const styles = monitoringResultCellStyles();

  return (
    <Box sx={[monitoringCellsStyles.twoLines, styles.root]}>
      <MonitoringScoreCell
        score={row.headline_score}
        trend={row.trend}
      />
      {row.status !== 'warning' && Number.isFinite(row.coverage) && (
        <Text.EllipsisTypography sx={monitoringCellsStyles.onHover}>
          Coverage {formatPercent(row.coverage)}
        </Text.EllipsisTypography>
      )}
    </Box>
  );
});

MonitoringResultCell.displayName = 'MonitoringResultCell';

/** @type {MuiSx} */
const monitoringResultCellStyles = () => ({
  // the team's score cell draws its number 14 px on a 24 px line; in the table every value is 12 px on 16 px
  root: { '& .MuiTypography-root': { fontSize: '0.75rem', lineHeight: '1rem' } },
});

export default MonitoringResultCell;
