// A card of the tab: title, ⓘ, a line under the title, controls on the right
import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { InfoTooltip } from '@/[fsd]/shared/ui/tooltip';

import { tileLabelSx } from './ConceptTile';

const ConceptCard = memo(props => {
  // asTile: a card that leads with one number (Costs' Spent) takes the tile's header — the small grey label, the switch at
  // the right — so the same number reads the same on Overview and Costs
  const { title, tooltip, subtitle, controls, testId, children, asTile = false } = props;

  const styles = conceptCardStyles();

  return (
    <Box
      sx={styles.card}
      data-testid={testId}
    >
      {asTile ? (
        <Box sx={styles.tileHeader}>
          <Box sx={styles.tileLabel}>
            <Typography
              variant="labelSmall"
              sx={styles.tileTitle}
              data-role="tile-label"
            >
              {title}
            </Typography>
            {tooltip && <InfoTooltip infoTooltip={{ title: tooltip, icon: { width: 12, height: 12 } }} />}
          </Box>
          {controls}
        </Box>
      ) : (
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
      )}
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

ConceptCard.displayName = 'ConceptCard';

/** @type {MuiSx} */
const conceptCardStyles = () => ({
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
  // as ConceptTile's header: the label left, the switch right on the same line
  tileHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '0.5rem 0.25rem',
    minHeight: '1.75rem',
  },
  tileLabel: { display: 'flex', alignItems: 'center', gap: '0.25rem', minHeight: '1.25rem' },
  tileTitle: tileLabelSx,
  subtitle: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
});

export default ConceptCard;
