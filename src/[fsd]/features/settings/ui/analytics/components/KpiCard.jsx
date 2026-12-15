import { memo } from 'react';

import { Box, Typography, alpha } from '@mui/material';

import { InfoTooltip } from '@/[fsd]/shared/ui/tooltip';

import { tileLabelSx } from './kpiCard.styles';

const KpiCard = memo(props => {
  const {
    label,
    value,
    valueSuffix,
    subtitle,
    color,
    badge,
    tooltip,
    testId,
    valueTestId,
    // A switch (or any control) at the right end of the label row
    controls,
    // Any red number or border: the card turns red when something failed
    alert = false,
    // The label in capitals and a larger number, as the Analytics tiles
    prominent = false,
    // Content under the subtitle: a link, a chart, a list
    children,
    sx = {},
  } = props;

  const styles = kpiCardStyles(alert, prominent, color);

  return (
    <Box
      sx={[styles.kpiCard, sx]}
      data-testid={testId}
    >
      <Box sx={styles.kpiLabelRow}>
        <Box sx={styles.kpiLabelGroup}>
          <Typography
            variant="labelSmall"
            sx={styles.kpiLabel}
            data-role="tile-label"
            title={prominent && typeof label === 'string' ? label : undefined}
          >
            {label}
          </Typography>
          {tooltip && (
            <InfoTooltip
              infoTooltip={{
                title: tooltip,
                icon: { width: 12, height: 12 },
              }}
            />
          )}
        </Box>
        {controls}
      </Box>
      <Box sx={styles.valueRow}>
        <Typography
          variant="headingMedium"
          sx={styles.kpiValue}
          data-testid={valueTestId}
        >
          {value}
        </Typography>
        {valueSuffix && (
          <Typography
            variant="bodySmall"
            sx={styles.kpiValueSuffix}
          >
            {valueSuffix}
          </Typography>
        )}
        {badge && (
          <Typography
            variant="bodySmall"
            sx={styles.badge}
          >
            {badge}
          </Typography>
        )}
      </Box>
      {subtitle && (
        <Typography
          component={prominent ? 'div' : 'p'}
          variant="bodySmall"
          sx={styles.kpiSubtitle}
        >
          {subtitle}
        </Typography>
      )}
      {children}
    </Box>
  );
});

KpiCard.displayName = 'KpiCard';

/** @type {MuiSx} */
const kpiCardStyles = (alert, prominent, color) => ({
  badge: ({ palette }) => ({ color: palette.status.published, fontWeight: 600, fontSize: '0.75rem' }),
  valueRow: {
    display: 'flex',
    alignItems: 'baseline',
    gap: '0.5rem',
    ...(prominent && { margin: '0.5rem 0 0.25rem' }),
  },
  kpiCard: ({ palette }) => ({
    padding: '1rem',
    borderRadius: '0.5rem',
    backgroundColor: alert ? alpha(palette.error.main, 0.12) : palette.background.surface.interactive.default,
    boxShadow: alert ? `inset 0 0 0 0.0625rem ${alpha(palette.error.main, 0.45)}` : undefined,
    border: 'none',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
    minWidth: 0,
  }),
  kpiLabelRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    // A switch always stands beside its label, on the same line: a long label is cut, the switch never moves
    flexWrap: prominent ? 'nowrap' : 'wrap',
    gap: prominent ? '0.75rem' : '0.5rem 0.25rem',
    ...(prominent && { minHeight: '1.75rem', '& > :not(:first-of-type)': { flexShrink: 0 } }),
  },
  kpiLabelGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
    minWidth: 0,
  },
  kpiLabel: prominent
    ? [tileLabelSx, { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }]
    : ({ palette }) => ({
        color: palette.text.metrics || palette.text.disabled,
        fontSize: '0.6875rem',
      }),
  kpiValue: ({ palette }) => ({
    color: color || (alert ? palette.text.errorStrong : palette.text.secondary),
    ...(prominent && {
      fontSize: '1.5rem',
      fontWeight: 600,
      lineHeight: 1.2,
      fontVariantNumeric: 'tabular-nums',
    }),
  }),
  kpiValueSuffix: ({ palette }) => ({
    color: palette.text.metrics || palette.text.disabled,
    fontSize: '0.875rem',
  }),
  kpiSubtitle: ({ palette }) => ({
    color: palette.text.metrics || palette.text.disabled,
    fontSize: '0.6875rem',
    marginTop: '-0.125rem',
    ...(prominent && { fontSize: '0.75rem', minHeight: '1rem', marginTop: 0 }),
  }),
});

export default KpiCard;
