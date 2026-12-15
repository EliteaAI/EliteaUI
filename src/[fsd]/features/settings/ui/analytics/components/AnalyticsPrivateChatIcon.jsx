import { memo } from 'react';

import { Box, Tooltip } from '@mui/material';

import LockIcon from '@/assets/lock-icon.svg?react';

const PRIVATE_CHAT = 'Private chat: its name and messages are visible only to its members';

// The lock beside the name of a private chat
const AnalyticsPrivateChatIcon = memo(props => {
  const { size = '1rem' } = props;

  const styles = analyticsPrivateChatIconStyles(size);

  return (
    <Tooltip title={PRIVATE_CHAT}>
      <Box
        component="span"
        role="img"
        aria-label={PRIVATE_CHAT}
        sx={styles.root}
      >
        <LockIcon />
      </Box>
    </Tooltip>
  );
});

AnalyticsPrivateChatIcon.displayName = 'AnalyticsPrivateChatIcon';

/** @type {MuiSx} */
const analyticsPrivateChatIconStyles = size => ({
  root: ({ palette }) => ({
    display: 'inline-flex',
    flexShrink: 0,
    color: palette.icon.default,
    '& svg': { width: size, height: size, fill: 'currentColor' },
  }),
});

export default AnalyticsPrivateChatIcon;
