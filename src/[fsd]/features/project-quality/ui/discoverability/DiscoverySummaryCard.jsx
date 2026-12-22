import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { tileLabelSx } from '@/[fsd]/features/settings/ui/analytics/components/kpiCard.styles';

import { DISCOVERY_PARTS } from '../../lib/constants/projectQuality.constants';
import PartsBar from '../PartsBar';

const format = value => value.toLocaleString('en-US');

// The Discoverability statistics card: passed of all, and the checks as a bar that filters
const DiscoverySummaryCard = memo(props => {
  const { counts, lastCheck, selectedCheck, onSelectCheck } = props;
  const styles = discoverySummaryCardStyles();

  const all = counts ? Object.values(counts).reduce((sum, value) => sum + value, 0) : 0;
  const passed = counts?.ok ?? 0;
  const parts = DISCOVERY_PARTS.map(part => ({ ...part, value: counts?.[part.id] ?? 0 }));

  return (
    <Box
      sx={styles.card}
      data-testid="quality-discoverability-summary"
    >
      <Box sx={styles.summary}>
        <Box>
          <Typography
            variant="labelSmall"
            sx={tileLabelSx}
            data-role="tile-label"
          >
            Passed
          </Typography>
          <Typography sx={styles.value}>
            {counts ? format(passed) : '—'}
            <Box
              component="span"
              sx={styles.suffix}
            >
              {counts ? `of ${format(all)} · ${all ? Math.round((100 * passed) / all) : 0}%` : ''}
            </Box>
          </Typography>
        </Box>
        <Box sx={styles.barColumn}>
          <Typography
            variant="bodySmall"
            sx={styles.asOf}
          >
            {lastCheck ? `Last check ${lastCheck}` : ''}
          </Typography>
          <PartsBar
            parts={parts}
            selected={selectedCheck}
            onSelect={onSelectCheck}
            testId="quality-discoverability-parts"
          />
        </Box>
      </Box>
    </Box>
  );
});

DiscoverySummaryCard.displayName = 'DiscoverySummaryCard';

/** @type {MuiSx} */
const discoverySummaryCardStyles = () => ({
  card: ({ palette }) => ({
    padding: '1rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
  }),
  summary: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    alignItems: 'end',
    gap: '0.5rem 1rem',
  },
  value: ({ palette }) => ({
    marginTop: '0.375rem',
    fontSize: '1.5rem',
    fontWeight: 600,
    lineHeight: 1.2,
    color: palette.text.secondary,
    fontVariantNumeric: 'tabular-nums',
  }),
  suffix: ({ palette }) => ({
    marginLeft: '0.375rem',
    fontSize: '0.875rem',
    fontWeight: 500,
    color: palette.text.metrics || palette.text.disabled,
  }),
  barColumn: { display: 'flex', flexDirection: 'column', gap: '0.5rem', minWidth: 0 },
  asOf: ({ palette }) => ({
    alignSelf: 'flex-end',
    minHeight: '1rem',
    color: palette.text.metrics || palette.text.disabled,
    visibility: 'hidden',
    '[data-testid="quality-discoverability-summary"]:hover &, [data-testid="quality-discoverability-summary"]:focus-within &':
      { visibility: 'visible' },
  }),
});

export default DiscoverySummaryCard;
