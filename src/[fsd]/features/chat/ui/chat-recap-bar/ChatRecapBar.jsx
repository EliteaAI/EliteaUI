import { memo, useCallback, useState } from 'react';

import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Box, IconButton, Typography } from '@mui/material';

const ChatRecapBar = memo(({ recap }) => {
  const [collapsed, setCollapsed] = useState(true);

  const toggle = useCallback(() => setCollapsed(prev => !prev), []);

  if (!recap?.text) return null;
  const styles = chatRecapBarStyles(collapsed);

  return (
    <Box
      sx={styles.container}
      data-testid="chat-recap-bar"
    >
      <Box
        sx={styles.header}
        onClick={toggle}
      >
        <Typography
          variant="labelSmall"
          sx={styles.label}
        >
          Recap
        </Typography>
        {collapsed && (
          <Typography
            variant="bodySmall"
            sx={styles.preview}
          >
            {recap.text}
          </Typography>
        )}
        <IconButton
          size="small"
          sx={styles.toggle}
          aria-label={collapsed ? 'Expand recap' : 'Collapse recap'}
        >
          <ExpandMoreIcon fontSize="small" />
        </IconButton>
      </Box>
      {!collapsed && (
        <Typography
          variant="bodySmall"
          sx={styles.text}
        >
          {recap.text}
        </Typography>
      )}
    </Box>
  );
});

ChatRecapBar.displayName = 'ChatRecapBar';

const chatRecapBarStyles = collapsed => ({
  container: ({ palette }) => ({
    alignSelf: 'stretch',
    minWidth: 0,
    overflow: 'hidden',
    mx: '0.5rem',
    mb: '0.5rem',
    px: '0.75rem',
    py: '0.375rem',
    borderRadius: '0.5rem',
    border: `1px solid ${palette.border.lines}`,
    background: palette.background.default.secondary,
  }),
  header: { display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', minWidth: 0 },
  label: ({ palette }) => ({ color: palette.text.metrics, flexShrink: 0 }),
  preview: ({ palette }) => ({
    flex: '1 1 0',
    minWidth: 0,
    width: 0,
    color: palette.text.secondary,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
  toggle: {
    ml: 'auto',
    p: '0.125rem',
    transform: collapsed ? 'rotate(0deg)' : 'rotate(180deg)',
    transition: 'transform 0.2s',
  },
  text: ({ palette }) => ({ color: palette.text.secondary, mt: '0.25rem', whiteSpace: 'pre-wrap' }),
});

export default ChatRecapBar;
