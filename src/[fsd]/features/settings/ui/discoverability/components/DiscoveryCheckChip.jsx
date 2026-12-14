import { memo } from 'react';

import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { Box, Typography } from '@mui/material';

import { DiscoverabilityConstants } from '@/[fsd]/features/settings/lib/constants';

const { CHECK_LABELS, CHECK_STATES } = DiscoverabilityConstants;

const CHECK_ICONS = {
  [CHECK_STATES.needsRework]: { Icon: WarningAmberIcon, color: 'warning' },
  [CHECK_STATES.pending]: { Icon: HourglassEmptyIcon, color: 'info' },
  [CHECK_STATES.ok]: { Icon: CheckCircleOutlineIcon, color: 'success' },
  [CHECK_STATES.notChecked]: { Icon: HelpOutlineIcon, color: 'disabled' },
};

const DiscoveryCheckChip = memo(props => {
  const { check, testId = 'discovery-check-chip' } = props;

  const styles = discoveryCheckChipStyles();
  const { Icon, color } = CHECK_ICONS[check] ?? CHECK_ICONS[CHECK_STATES.notChecked];

  return (
    <Box
      component="span"
      sx={styles.root}
      data-testid={testId}
    >
      <Icon
        color={color}
        sx={styles.icon}
      />
      <Typography
        variant="bodySmall"
        component="span"
      >
        {CHECK_LABELS[check] ?? CHECK_LABELS[CHECK_STATES.notChecked]}
      </Typography>
    </Box>
  );
});

DiscoveryCheckChip.displayName = 'DiscoveryCheckChip';

/** @type {MuiSx} */
const discoveryCheckChipStyles = () => ({
  root: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.375rem',
  },
  icon: { fontSize: '1rem' },
});

export default DiscoveryCheckChip;
