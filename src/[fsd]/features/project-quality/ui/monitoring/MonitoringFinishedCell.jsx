import { memo } from 'react';

import { Box, Link, Typography } from '@mui/material';

import { formatRunTimestamp } from '@/[fsd]/entities/run-history';
import { runUrl, toTriggerLabel } from '@/[fsd]/features/agent-monitoring/lib';
import { AppLink, Text } from '@/[fsd]/shared/ui';

import { MONITORING_FINISHED_FORMAT } from '../../lib/constants/projectQuality.constants';
import { monitoringCellsStyles } from './monitoringCells.styles';

// When the run finished (a link to it), and what started it on the row's hover
const MonitoringFinishedCell = memo(props => {
  const { row } = props;

  return (
    <Box sx={monitoringCellsStyles.twoLines}>
      {row.eval_run_id ? (
        <Link
          component={AppLink}
          to={runUrl(row.application_id, row.eval_run_id)}
          underline="hover"
          sx={monitoringCellsStyles.cellLink}
        >
          {formatRunTimestamp(row.finished_at, MONITORING_FINISHED_FORMAT)}
        </Link>
      ) : (
        <Typography
          variant="bodySmall"
          sx={monitoringCellsStyles.cellText}
        >
          {row.finished_at ? formatRunTimestamp(row.finished_at, MONITORING_FINISHED_FORMAT) : '—'}
        </Typography>
      )}
      <Text.EllipsisTypography sx={monitoringCellsStyles.onHover}>
        {[toTriggerLabel(row.trigger), row.eval_run_id ? `run #${row.eval_run_id}` : '']
          .filter(Boolean)
          .join(' · ')}
      </Text.EllipsisTypography>
    </Box>
  );
});

MonitoringFinishedCell.displayName = 'MonitoringFinishedCell';

export default MonitoringFinishedCell;
