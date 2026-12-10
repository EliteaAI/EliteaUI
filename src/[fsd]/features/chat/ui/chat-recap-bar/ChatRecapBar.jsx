import { memo, useCallback, useState } from 'react';

import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Box, Typography } from '@mui/material';

import BaseBtn, { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';

const ChatRecapBar = memo(props => {
  const { recap } = props;

  const [collapsed, setCollapsed] = useState(true);

  const toggle = useCallback(() => setCollapsed(prev => !prev), []);

  // The button sits inside the clickable header: stop the bubble so one click toggles once
  const stopAndToggle = useCallback(
    event => {
      event.stopPropagation();
      toggle();
    },
    [toggle],
  );

  const styles = chatRecapBarStyles(collapsed);

  if (!recap?.text) return null;

  return (
    <Box
      sx={styles.container}
      data-testid="chat-recap-bar"
    >
      <Box
        sx={styles.header}
        onClick={toggle}
        data-testid="chat-recap-header"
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
        <BaseBtn
          variant={BUTTON_VARIANTS.tertiary}
          onClick={stopAndToggle}
          sx={styles.toggle}
          aria-label={collapsed ? 'Expand recap' : 'Collapse recap'}
          aria-expanded={!collapsed}
          startIcon={<ExpandMoreIcon />}
        />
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

/** @type {MuiSx} */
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
    border: `0.0625rem solid ${palette.border.lines}`,
    backgroundColor: palette.background.default.secondary,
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
    '& .MuiButton-startIcon': {
      transform: collapsed ? 'rotate(0deg)' : 'rotate(180deg)',
      transition: 'transform 0.2s',
    },
  },
  text: ({ palette }) => ({ color: palette.text.secondary, mt: '0.25rem', whiteSpace: 'pre-wrap' }),
});

export default ChatRecapBar;
