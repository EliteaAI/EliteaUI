import { memo } from 'react';

import { Box, ToggleButton, Typography } from '@mui/material';

import Tooltip from '@/ComponentsLib/Tooltip';

const TabButtonItem = memo(props => {
  const { item, borderRadius, customSx, theme, disableTooltip, compact } = props;
  const styles = tabButtonItemStyles(item, compact);

  const button = (
    <ToggleButton
      variant="elitea"
      value={item.value}
      {...item.buttonProps}
      sx={[
        styles.toggleButton,
        styles.toggleButtonRadius(borderRadius),
        ...(Array.isArray(customSx) ? customSx : [customSx]),
      ]}
    >
      {item.label && (
        <Typography
          variant="labelSmall"
          sx={[styles.toggleLabel, compact && styles.compactLabel]}
        >
          {item.label}
        </Typography>
      )}
      {item.icon && (typeof item.icon === 'function' ? item.icon(theme) : item.icon)}
    </ToggleButton>
  );

  if (disableTooltip) {
    return button;
  }

  return (
    <Tooltip
      title={item.tooltip || item.label || item.value}
      placement="top"
    >
      <Box
        component="span"
        sx={{ display: 'inline-flex' }}
      >
        {button}
      </Box>
    </Tooltip>
  );
});

TabButtonItem.displayName = 'TabButtonItem';

/** @type {MuiSx} */
const tabButtonItemStyles = (item, compact) => ({
  toggleButtonRadius: borderRadius => ({
    borderRadius,
  }),
  toggleButton: compact
    ? { padding: item.label ? '0.25rem 0.75rem' : '0.25rem 0.375rem' }
    : item.label
      ? { padding: '0.375rem 1rem' }
      : {},
  toggleLabel: { ml: item.icon ? 0.5 : 0 },
  compactLabel: { fontSize: '0.6875rem' },
});

export default TabButtonItem;
