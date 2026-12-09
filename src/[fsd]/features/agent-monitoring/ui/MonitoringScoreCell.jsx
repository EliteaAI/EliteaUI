import { memo } from 'react';

import { Box, Tooltip, Typography, useTheme } from '@mui/material';

import { buildScorePath, deltaHint, formatDelta, formatScore } from '../lib/helpers/agentMonitoring.helpers';
import { EMPTY_CELL } from './MonitoringCellText';

// The latest score with the last results drawn on the 0-100 scale, and the change since the one before
const MonitoringScoreCell = memo(props => {
  const { score, trend } = props;
  const { palette } = useTheme();
  const points = trend?.points ?? [];
  const path = points.length > 1 ? buildScorePath(points) : '';
  const delta = formatDelta(trend?.delta);
  const hint = deltaHint(trend?.delta_mode);
  const styles = monitoringScoreCellStyles(trend?.delta);

  if (!Number.isFinite(score)) {
    return (
      <Typography
        variant="bodySmall"
        color="text.disabled"
      >
        {EMPTY_CELL}
      </Typography>
    );
  }

  return (
    <Box
      sx={styles.root}
      data-testid="monitoring-trend"
      data-points={points.length}
    >
      <Typography
        variant="bodyMedium"
        component="span"
      >
        {formatScore(score)}
      </Typography>
      {path && (
        <Box
          sx={styles.spark}
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 100 28"
            preserveAspectRatio="none"
            width="100%"
            height="100%"
          >
            <path
              d={path}
              fill="none"
              stroke={palette.primary.main}
              strokeWidth="2.5"
            />
          </svg>
        </Box>
      )}
      {delta && (
        <Tooltip
          title={hint}
          placement="top"
        >
          <Typography
            variant="bodySmall"
            component="span"
            sx={styles.delta}
            data-delta-mode={trend?.delta_mode ?? ''}
            aria-label={`Change since the previous result: ${delta}${hint ? `, ${hint}` : ''}`}
          >
            {delta}
          </Typography>
        </Tooltip>
      )}
    </Box>
  );
});

MonitoringScoreCell.displayName = 'MonitoringScoreCell';

/** @type {MuiSx} */
const monitoringScoreCellStyles = delta => ({
  root: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    minWidth: 0,
  },
  spark: {
    width: '3rem',
    height: '1rem',
    flexShrink: 0,
  },
  delta: ({ palette }) => ({
    color: delta > 0 ? palette.success.main : delta < 0 ? palette.error.main : palette.text.secondary,
  }),
});

export default MonitoringScoreCell;
