import { memo } from 'react';

import { Link as RouterLink } from 'react-router-dom';

import { Box, Link, Typography } from '@mui/material';

import ArrowBackIcon from '@/components/Icons/ArrowBackIcon';

// The top line of a card behind a row: the way back to the list, the name, what it is, and the actions on the right
const AnalyticsEntityHeader = memo(props => {
  const { backLabel, backHref, name, chips, actions, testId } = props;

  const styles = analyticsEntityHeaderStyles();

  return (
    <Box
      sx={styles.root}
      data-testid={testId}
    >
      <Link
        component={RouterLink}
        to={backHref}
        sx={styles.back}
        data-testid={testId && `${testId}-back`}
      >
        <ArrowBackIcon />
        {backLabel}
      </Link>
      <Typography
        component="span"
        sx={styles.slash}
      >
        /
      </Typography>
      <Typography
        variant="headingSmall"
        component="h2"
        title={name}
        sx={styles.name}
      >
        {name}
      </Typography>
      {chips}
      <Box sx={styles.spacer} />
      {actions}
    </Box>
  );
});

AnalyticsEntityHeader.displayName = 'AnalyticsEntityHeader';

/** @type {MuiSx} */
const analyticsEntityHeaderStyles = () => ({
  root: { display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, minHeight: '2rem' },
  back: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    flexShrink: 0,
    fontSize: '0.875rem',
    textDecoration: 'none',
  },
  slash: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
  name: ({ palette }) => ({
    margin: 0,
    color: palette.text.secondary,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
  spacer: { flex: 1 },
});

export default AnalyticsEntityHeader;
