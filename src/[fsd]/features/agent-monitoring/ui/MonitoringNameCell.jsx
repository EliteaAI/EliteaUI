import { memo } from 'react';

import { Box, Link, Typography } from '@mui/material';

import { AppLink } from '@/[fsd]/shared/ui';

import { agentUrl } from '../lib/helpers/agentMonitoring.helpers';

const MonitoringNameCell = memo(props => {
  const { row } = props;

  const styles = monitoringNameCellStyles();

  return (
    <Box sx={styles.root}>
      <Link
        component={AppLink}
        to={agentUrl(row.application_id)}
        underline="hover"
        sx={styles.link}
        data-testid={`monitoring-agent-link-${row.application_id}`}
      >
        <Typography
          variant="bodyMedium"
          component="span"
          sx={styles.name}
        >
          {row.agent_name}
        </Typography>
      </Link>
    </Box>
  );
});

MonitoringNameCell.displayName = 'MonitoringNameCell';

/** @type {MuiSx} */
const monitoringNameCellStyles = () => ({
  root: { minWidth: 0, display: 'flex', alignItems: 'center' },
  link: ({ palette }) => ({ color: palette.text.secondary, minWidth: 0 }),
  name: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' },
});

export default MonitoringNameCell;
