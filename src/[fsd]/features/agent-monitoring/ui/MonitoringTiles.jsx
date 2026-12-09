import { memo, useCallback } from 'react';

import { Box, ButtonBase, Typography } from '@mui/material';

import { MONITORING_TILES } from '../lib/constants/agentMonitoring.constants';

// One count per status over every monitored agent; a status tile filters the table by it
const MonitoringTiles = memo(props => {
  const { tiles, activeStatus, onSelectStatus } = props;

  const styles = monitoringTilesStyles();

  const handleClick = useCallback(
    event => {
      const key = event.currentTarget.dataset.tile;
      // The Monitored tile clears the status filter; a status tile toggles it
      onSelectStatus(key === 'monitored' || key === activeStatus ? '' : key);
    },
    [activeStatus, onSelectStatus],
  );

  return (
    <Box
      sx={styles.row}
      role="group"
      aria-label="Monitored agents by status"
    >
      {MONITORING_TILES.map(tile => {
        const isActive = tile.key === activeStatus || (tile.key === 'monitored' && !activeStatus);
        return (
          <ButtonBase
            key={tile.key}
            data-tile={tile.key}
            data-testid={`monitoring-tile-${tile.key}`}
            onClick={handleClick}
            aria-pressed={isActive}
            sx={styles.tile(isActive)}
          >
            <Typography
              variant="bodySmall"
              color="text.secondary"
            >
              {tile.label}
            </Typography>
            <Typography
              variant="headingMedium"
              data-testid="monitoring-tile-value"
            >
              {tiles?.[tile.key] ?? 0}
            </Typography>
          </ButtonBase>
        );
      })}
    </Box>
  );
});

MonitoringTiles.displayName = 'MonitoringTiles';

/** @type {MuiSx} */
const monitoringTilesStyles = () => ({
  // Same side padding as the table below, so the first tile clears the sidebar toggle; fixed-width tiles
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.75rem',
    padding: '0 1.5rem',
  },
  tile:
    isActive =>
    ({ palette }) => ({
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      gap: '0.25rem',
      width: '10rem',
      padding: '0.75rem 1rem',
      borderRadius: '0.5rem',
      border: `0.0625rem solid ${isActive ? palette.border.hover : palette.border.lines}`,
      backgroundColor: isActive
        ? palette.background.surface.interactive.default
        : palette.background.default.secondary,
      '&:hover': { backgroundColor: palette.background.surface.interactive.default },
    }),
});

export default MonitoringTiles;
