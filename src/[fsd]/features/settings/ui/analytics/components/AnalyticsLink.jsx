import { memo } from 'react';

import { Link } from '@mui/material';

// The text link of Usage («View in Analytics»), as a button: it switches a tab or opens a table
const AnalyticsLink = memo(props => {
  const { children, onClick, sx = {}, testId } = props;

  const styles = analyticsLinkStyles();

  return (
    <Link
      component="button"
      type="button"
      onClick={onClick}
      sx={[styles.link, sx]}
      data-testid={testId}
    >
      {children}
    </Link>
  );
});

AnalyticsLink.displayName = 'AnalyticsLink';

/** @type {MuiSx} */
const analyticsLinkStyles = () => ({
  link: ({ palette, typography }) => ({
    ...typography.labelSmall,
    alignSelf: 'flex-start',
    flexShrink: 0,
    color: palette.primary.main,
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    '&:hover': { textDecoration: 'underline' },
  }),
});

export default AnalyticsLink;
