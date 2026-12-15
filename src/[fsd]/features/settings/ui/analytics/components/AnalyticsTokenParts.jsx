import { memo, useMemo } from 'react';

import { Box, Typography } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsFormatHelpers } from '@/[fsd]/features/settings/lib/helpers';

const { PARTS } = AnalyticsV2Constants;

// The tokens of a total by part, largest first. No bar: input tokens already hold the cached part, so the pieces
// would not add up to the total.
const AnalyticsTokenParts = memo(props => {
  const { values } = props;

  const styles = analyticsTokenPartsStyles();

  const parts = useMemo(
    () =>
      PARTS.map(({ label, color }, i) => ({ label, color, value: values[i] })).sort(
        (a, b) => b.value - a.value,
      ),
    [values],
  );

  return (
    <Box sx={styles.root}>
      {parts.map(({ label, color, value }) => (
        <Box key={label}>
          <Typography
            variant="bodySmall"
            sx={styles.name}
          >
            <Box
              component="span"
              sx={styles.dot(color)}
            />
            {`${label} tokens`}
          </Typography>
          <Typography
            variant="labelMedium"
            sx={styles.value}
          >
            {AnalyticsFormatHelpers.short(value)}
          </Typography>
        </Box>
      ))}
    </Box>
  );
});

AnalyticsTokenParts.displayName = 'AnalyticsTokenParts';

/** @type {MuiSx} */
const analyticsTokenPartsStyles = () => ({
  root: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: '0.5rem 0.75rem',
    marginTop: '0.875rem',
    '@container analytics (max-width: 43rem)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
  },
  name: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.375rem',
    color: palette.text.metrics || palette.text.disabled,
  }),
  value: ({ palette }) => ({ color: palette.text.secondary, fontVariantNumeric: 'tabular-nums' }),
  dot: color => ({ width: '0.5rem', height: '0.5rem', borderRadius: '50%', backgroundColor: color }),
});

export default AnalyticsTokenParts;
