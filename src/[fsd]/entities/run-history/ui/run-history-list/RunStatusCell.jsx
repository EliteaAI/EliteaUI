import { memo } from 'react';

import { Box, Tooltip, Typography } from '@mui/material';

import { NO_VALUE, RUN_STATUS_STYLES } from '@/[fsd]/entities/run-history/lib/constants/runHistory.constants';
import { toRunStatusMeta } from '@/[fsd]/entities/schedule';
import { StatusDot } from '@/[fsd]/shared/ui';

const stopPropagation = event => event.stopPropagation();

const RunStatusCell = memo(props => {
  const { status, reason, emptyMark = NO_VALUE } = props;

  const styles = runStatusCellStyles();

  if (!status) return emptyMark;

  // Schedule-only statuses (waiting for input, expired, cancelled) fall back to the shared status table
  const { label, color } = RUN_STATUS_STYLES[status] ?? toRunStatusMeta(status);

  const content = (
    <Box
      component="span"
      sx={styles.root}
      data-testid="run-status-cell"
      tabIndex={reason ? 0 : undefined}
      onClick={reason ? stopPropagation : undefined}
    >
      <StatusDot color={color} />
      <Typography
        variant="bodySmall"
        component="span"
      >
        {label}
      </Typography>
    </Box>
  );

  if (!reason) return content;

  return (
    <Tooltip
      title={reason}
      describeChild
      placement="top"
      slotProps={{ tooltip: { onClick: stopPropagation } }}
    >
      {content}
    </Tooltip>
  );
});

RunStatusCell.displayName = 'RunStatusCell';

/** @type {MuiSx} */
const runStatusCellStyles = () => ({
  root: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
  },
});

export default RunStatusCell;
