import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { NEED_ACTIONS } from '../lib/constants/projectQuality.constants';
import QualityNeedRow from './QualityNeedRow';

// «What needs you» over the tiles' numbers: one row per trouble, nothing when there is none
const QualityNeeds = memo(props => {
  const { needs, onAction, busy } = props;
  const styles = qualityNeedsStyles();

  if (!needs.length) return null;

  return (
    <Box
      component="section"
      sx={styles.root}
      data-testid="quality-overview-needs"
    >
      <Typography
        variant="labelMedium"
        component="h2"
        sx={styles.title}
      >
        What needs you
      </Typography>
      <Box sx={styles.card}>
        {needs.map(need => (
          <QualityNeedRow
            key={need.id}
            need={need}
            onAction={onAction}
            busy={busy && need.action?.type === NEED_ACTIONS.run}
          />
        ))}
      </Box>
    </Box>
  );
});

QualityNeeds.displayName = 'QualityNeeds';

/** @type {MuiSx} */
const qualityNeedsStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' },
  title: ({ palette }) => ({ color: palette.text.secondary }),
  card: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    borderRadius: '0.5rem',
    // the rows run to the card's edges; the card rounds the first and the last row
    overflow: 'hidden',
    backgroundColor: palette.background.surface.interactive.default,
  }),
});

export default QualityNeeds;
