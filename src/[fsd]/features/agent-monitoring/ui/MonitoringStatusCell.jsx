import { memo } from 'react';

import { Box, CircularProgress, Tooltip, Typography } from '@mui/material';

import { StatusDot } from '@/[fsd]/shared/ui';

import { MONITORING_STATUSES } from '../lib/constants/agentMonitoring.constants';
import { toStatusLabel } from '../lib/helpers/agentMonitoring.helpers';

// Palette paths, as StatusDot takes them
const STATUS_COLORS = {
  [MONITORING_STATUSES.passed]: 'success.main',
  [MONITORING_STATUSES.warning]: 'warning.main',
  [MONITORING_STATUSES.failed]: 'error.main',
  [MONITORING_STATUSES.notEvaluated]: 'text.disabled',
};

// The latest result, or the agent's place in the running job while it waits or runs
const MonitoringStatusCell = memo(props => {
  const { status, state } = props;

  const styles = monitoringStatusCellStyles();

  if (state) {
    const label = state === 'running' ? 'Running' : 'Queued';
    return (
      <Tooltip
        title="The agent is being evaluated; its last result shows when the run ends."
        placement="top"
      >
        <Box
          component="span"
          sx={styles.root}
          data-testid="monitoring-status"
          data-status={state}
          tabIndex={0}
        >
          <CircularProgress size="0.75rem" />
          <Typography
            variant="bodySmall"
            component="span"
          >
            {label}
          </Typography>
        </Box>
      </Tooltip>
    );
  }

  return (
    <Box
      component="span"
      sx={styles.root}
      data-testid="monitoring-status"
      data-status={status}
    >
      <StatusDot color={STATUS_COLORS[status] ?? STATUS_COLORS[MONITORING_STATUSES.notEvaluated]} />
      <Typography
        variant="bodySmall"
        component="span"
      >
        {toStatusLabel(status)}
      </Typography>
    </Box>
  );
});

MonitoringStatusCell.displayName = 'MonitoringStatusCell';

/** @type {MuiSx} */
const monitoringStatusCellStyles = () => ({
  root: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.375rem',
  },
});

export default MonitoringStatusCell;
