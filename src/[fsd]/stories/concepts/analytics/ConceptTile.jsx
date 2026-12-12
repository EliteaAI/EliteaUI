// A tile of the Overview: one number with a switch of what it counts, the change under it, «More details →» on hover or focus
import { memo, useCallback } from 'react';

import { Box, Typography, alpha } from '@mui/material';

import TabGroupButton from '@/[fsd]/shared/ui/tab-group-button/TabGroupButton';
import { InfoTooltip } from '@/[fsd]/shared/ui/tooltip';

import ConceptLink from './ConceptLink';
import { withHints } from './ConceptSwitch';

// The small label over a tile's number, as dev's KpiCard: 11 px, grey, in capitals as dev writes «TOTAL COST»
// Shared by the tile, a card that acts as a tile and the failed-calls strip.
export const tileLabelSx = ({ palette }) => ({
  color: palette.text.metrics || palette.text.disabled,
  fontSize: '0.6875rem',
  textTransform: 'uppercase',
});

const ConceptTile = memo(props => {
  const {
    label,
    tooltip,
    buttons = [],
    selected,
    onSelect,
    value,
    suffix,
    note,
    onMore,
    testId,
    alert,
  } = props;

  const styles = conceptTileStyles(alert);

  const handleChange = useCallback((_, next) => onSelect(next), [onSelect]);

  return (
    <Box
      sx={styles.tile}
      data-testid={testId}
    >
      <Box sx={styles.header}>
        <Box sx={styles.labelRow}>
          <Typography
            variant="labelSmall"
            sx={styles.label}
            data-role="tile-label"
          >
            {label}
          </Typography>
          <InfoTooltip infoTooltip={{ title: tooltip, icon: { width: 12, height: 12 } }} />
        </Box>
        {buttons.length > 1 && (
          <TabGroupButton
            arrayBtn={withHints(buttons)}
            value={selected}
            onChange={handleChange}
            size="xsmall"
            disableTooltip
            aria-label={`${label}: what to count`}
          />
        )}
      </Box>
      <Typography sx={styles.value}>
        {value}
        {suffix && (
          <Box
            component="span"
            sx={styles.suffix}
          >
            {suffix}
          </Box>
        )}
      </Typography>
      <Typography
        component="div"
        variant="bodySmall"
        sx={styles.note}
      >
        {note}
      </Typography>
      {onMore && (
        <ConceptLink
          onClick={onMore}
          sx={styles.more}
        >
          More details
        </ConceptLink>
      )}
    </Box>
  );
});

ConceptTile.displayName = 'ConceptTile';

/** @type {MuiSx} */
const conceptTileStyles = alert => ({
  tile: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    padding: '1rem',
    borderRadius: '0.5rem',
    backgroundColor: alert ? alpha(palette.error.main, 0.12) : palette.background.surface.interactive.default,
    boxShadow: alert ? `inset 0 0 0 0.0625rem ${alpha(palette.error.main, 0.45)}` : undefined,
    '& > button': { opacity: 0, transition: 'opacity 0.15s' },
    '&:hover > button, &:focus-within > button': { opacity: 1 },
    '@media (hover: none)': { '& > button': { opacity: 1 } },
  }),
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '0.5rem 0.25rem',
    minHeight: '1.75rem',
    // Three tiles in a row too narrow for the switch beside the label: under it in every tile, so the numbers stay level
    '@container analytics (min-width: 43.0625rem) and (max-width: 54rem)': {
      flexDirection: 'column',
      alignItems: 'flex-start',
    },
  },
  labelRow: { display: 'flex', alignItems: 'center', gap: '0.25rem' },
  label: tileLabelSx,
  value: ({ palette }) => ({
    margin: '0.75rem 0 0.25rem',
    fontSize: '1.5rem',
    fontWeight: 600,
    lineHeight: 1.2,
    color: alert ? palette.text.errorStrong : palette.text.secondary,
    fontVariantNumeric: 'tabular-nums',
  }),
  suffix: ({ palette }) => ({
    marginLeft: '0.375rem',
    fontSize: '0.875rem',
    fontWeight: 500,
    color: palette.text.metrics || palette.text.disabled,
  }),
  note: ({ palette }) => ({ minHeight: '1rem', color: palette.text.metrics || palette.text.disabled }),
  more: { alignSelf: 'flex-end', marginTop: '0.75rem' },
});

export default ConceptTile;
