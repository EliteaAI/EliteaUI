import { memo } from 'react';

import { Box, Tooltip, Typography } from '@mui/material';

import { formatRunTimestamp } from '@/[fsd]/entities/run-history';
import { formatDelta } from '@/[fsd]/features/agent-monitoring/lib';
import { tileLabelSx } from '@/[fsd]/features/settings/ui/analytics/components/kpiCard.styles';

import { MONITORING_PARTS } from '../../lib/constants/projectQuality.constants';
import PartsBar from '../PartsBar';

// The Monitoring statistics card: passed of all, the average score and its change, the statuses as a bar that filters
const MonitoringSummaryCard = memo(props => {
  const { tiles, hasView, averages, lastResult, selectedStatus, onSelectStatus } = props;
  const styles = monitoringSummaryCardStyles();

  const monitored = tiles?.monitored ?? 0;
  const passed = tiles?.passed ?? 0;
  const average = averages.score == null ? '—' : averages.score.toFixed(1);
  const averageDelta = averages.delta == null ? '' : formatDelta(Number(averages.delta.toFixed(1)));
  const parts = MONITORING_PARTS.map(part => ({ ...part, value: tiles?.[part.id] ?? 0 }));

  return (
    <Box
      sx={styles.card}
      data-testid="quality-monitoring-summary"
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
            {hasView ? passed : '—'}
            <Box
              component="span"
              sx={styles.suffix}
            >
              {hasView ? `of ${monitored} · ${monitored ? Math.round((100 * passed) / monitored) : 0}%` : ''}
            </Box>
          </Typography>
        </Box>
        <Tooltip
          title={`Mean of the latest scores of the ${averages.scored} scored agents, 0–100; the change is the mean of each agent's change since its previous run of the same mode. ${averages.lower} of ${averages.changed} scored lower.`}
          placement="top"
        >
          <Box tabIndex={0}>
            <Typography
              variant="labelSmall"
              sx={tileLabelSx}
              data-role="tile-label"
            >
              Average score
            </Typography>
            <Typography sx={styles.value}>
              {hasView ? average : '—'}
              <Box
                component="span"
                data-testid="quality-monitoring-average-delta"
                sx={[styles.suffix, averages.delta < 0 && styles.down, averages.delta > 0 && styles.up]}
              >
                {hasView ? averageDelta : ''}
              </Box>
            </Typography>
          </Box>
        </Tooltip>
        <Box sx={styles.barColumn}>
          <Typography
            variant="bodySmall"
            sx={styles.asOf}
          >
            {lastResult ? `Last result ${formatRunTimestamp(lastResult, 'MMM d')}` : ''}
          </Typography>
          <PartsBar
            parts={parts}
            selected={selectedStatus || null}
            onSelect={onSelectStatus}
            testId="quality-monitoring-parts"
          />
        </Box>
      </Box>
    </Box>
  );
});

MonitoringSummaryCard.displayName = 'MonitoringSummaryCard';

/** @type {MuiSx} */
const monitoringSummaryCardStyles = () => ({
  card: ({ palette }) => ({
    padding: '1rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
  }),
  summary: {
    display: 'grid',
    gridTemplateColumns: 'auto auto minmax(0, 1fr)',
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
  down: ({ palette }) => ({ color: palette.text.errorStrong }),
  up: ({ palette }) => ({ color: palette.text.success }),
  barColumn: { display: 'flex', flexDirection: 'column', gap: '0.5rem', minWidth: 0 },
  asOf: ({ palette }) => ({
    alignSelf: 'flex-end',
    minHeight: '1rem',
    color: palette.text.metrics || palette.text.disabled,
    visibility: 'hidden',
    '[data-testid="quality-monitoring-summary"]:hover &, [data-testid="quality-monitoring-summary"]:focus-within &':
      { visibility: 'visible' },
  }),
});

export default MonitoringSummaryCard;
