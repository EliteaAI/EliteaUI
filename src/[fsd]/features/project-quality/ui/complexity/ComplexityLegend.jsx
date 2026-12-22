import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { ComplexityConstants } from '@/[fsd]/features/settings/lib/constants';
import { ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';

// The legend of the Breakdown bars: a round dot and the word (the column says «Breakdown»)
const ComplexityLegend = memo(() => {
  const styles = complexityLegendStyles();

  return (
    <Box
      sx={styles.root}
      data-testid="quality-complexity-legend"
    >
      {ComplexityConstants.DIMENSIONS.map(({ key, label }, index) => (
        <Typography
          key={key}
          variant="bodySmall"
          component="span"
          sx={styles.item}
        >
          <Box
            component="span"
            sx={styles.dot(index)}
          />
          {label}
        </Typography>
      ))}
    </Box>
  );
});

ComplexityLegend.displayName = 'ComplexityLegend';

/** @type {MuiSx} */
const complexityLegendStyles = () => ({
  root: { display: 'flex', alignItems: 'center', gap: '0.75rem' },
  item: ({ palette }) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    color: palette.text.metrics || palette.text.secondary,
  }),
  dot:
    index =>
    ({ palette }) => ({
      width: '0.5rem',
      height: '0.5rem',
      borderRadius: '50%',
      backgroundColor: ComplexityHelpers.dimensionColor(palette, index),
    }),
});

export default ComplexityLegend;
