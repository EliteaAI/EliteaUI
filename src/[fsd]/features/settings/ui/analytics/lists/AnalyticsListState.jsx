import { memo } from 'react';

import { Box, CircularProgress, Typography } from '@mui/material';

// What a list tab shows while its answers are not all here yet, or when one failed
const AnalyticsListState = memo(props => {
  const { isError } = props;

  const styles = analyticsListStateStyles();

  return (
    <Box
      sx={styles.root}
      data-testid={isError ? 'analytics-list-error' : 'analytics-list-loading'}
    >
      {isError ? (
        <Typography
          variant="bodyMedium"
          sx={styles.text}
        >
          Failed to load analytics data.
        </Typography>
      ) : (
        <CircularProgress size={32} />
      )}
    </Box>
  );
});

AnalyticsListState.displayName = 'AnalyticsListState';

/** @type {MuiSx} */
const analyticsListStateStyles = () => ({
  root: { display: 'flex', justifyContent: 'center', padding: '3rem 0' },
  text: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
});

export default AnalyticsListState;
