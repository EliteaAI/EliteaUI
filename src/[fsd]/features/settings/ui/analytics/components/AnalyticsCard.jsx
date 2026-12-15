import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { InfoTooltip } from '@/[fsd]/shared/ui/tooltip';

// A card of a tab: title, ⓘ, a line under the title, controls on the right
const AnalyticsCard = memo(props => {
  const { title, tooltip, subtitle, controls, testId, children } = props;

  const styles = analyticsCardStyles();

  return (
    <Box
      sx={styles.card}
      data-testid={testId}
    >
      <Box sx={styles.header}>
        <Typography
          variant="labelMedium"
          sx={styles.title}
        >
          {title}
        </Typography>
        {tooltip && <InfoTooltip infoTooltip={{ title: tooltip, icon: { width: 12, height: 12 } }} />}
        {controls && <Box sx={styles.controls}>{controls}</Box>}
      </Box>
      {subtitle && (
        <Typography
          variant="bodySmall"
          sx={styles.subtitle}
        >
          {subtitle}
        </Typography>
      )}
      {children}
    </Box>
  );
});

AnalyticsCard.displayName = 'AnalyticsCard';

/** @type {MuiSx} */
const analyticsCardStyles = () => ({
  card: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    padding: '1rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
  }),
  header: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.25rem', minHeight: '1.75rem' },
  title: ({ palette }) => ({ color: palette.text.secondary }),
  controls: { display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginLeft: 'auto' },
  subtitle: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
});

export default AnalyticsCard;
