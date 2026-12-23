import { memo } from 'react';

import { Box, ButtonBase, Typography } from '@mui/material';

import { tileLabelSx } from '@/[fsd]/features/settings/ui/analytics/components/kpiCard.styles';

import PartsBar from './PartsBar';

// A tile of the Overview: the tab's name, its «as of» line on hover or focus, one number and the bar of its parts;
// the whole tile opens its tab.
const QualityTile = memo(props => {
  const { label, asOf, value, suffix, parts, onOpen, testId } = props;
  const styles = qualityTileStyles();

  return (
    <ButtonBase
      onClick={onOpen}
      sx={styles.tile}
      data-testid={testId}
    >
      <Box sx={styles.head}>
        <Typography
          variant="labelSmall"
          sx={tileLabelSx}
          data-role="tile-label"
        >
          {label}
        </Typography>
        <Typography
          variant="bodySmall"
          sx={styles.asOf}
        >
          {asOf}
        </Typography>
      </Box>
      <Typography sx={styles.value}>
        {value}
        <Box
          component="span"
          sx={styles.suffix}
        >
          {suffix}
        </Box>
      </Typography>
      <PartsBar parts={parts} />
    </ButtonBase>
  );
});

QualityTile.displayName = 'QualityTile';

/** @type {MuiSx} */
const qualityTileStyles = () => ({
  tile: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    // a button centres its content; the tile's content starts at the top, level with the other tiles
    justifyContent: 'flex-start',
    textAlign: 'left',
    gap: '0.75rem',
    minWidth: 0,
    padding: '1rem',
    // a button does not take the page's font by itself
    fontFamily: 'inherit',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
    '&:hover, &:focus-visible': { backgroundColor: palette.background.interactiveItem.hover },
  }),
  head: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '0.5rem',
    minHeight: '1.25rem',
  },
  // the «as of» line shows on hover or focus; its place is kept so the tile does not move
  asOf: ({ palette }) => ({
    fontSize: '0.6875rem',
    color: palette.text.metrics || palette.text.disabled,
    whiteSpace: 'nowrap',
    visibility: 'hidden',
    '.MuiButtonBase-root:hover &, .MuiButtonBase-root:focus-visible &': { visibility: 'visible' },
  }),
  value: ({ palette }) => ({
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
});

export default QualityTile;
