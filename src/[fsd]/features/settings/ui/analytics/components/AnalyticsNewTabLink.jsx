import { memo } from 'react';

import { Link as RouterLink } from 'react-router-dom';

import { Link, Tooltip } from '@mui/material';

import OpenInNewIcon from '@/assets/open-new-icon.svg?react';

// The small «open in a new tab» icon beside a name: an agent, a pipeline or a chat; a tooltip says what it opens
const AnalyticsNewTabLink = memo(props => {
  const { to, label, size = '1rem' } = props;

  const styles = analyticsNewTabLinkStyles(size);

  return (
    <Tooltip
      title={label}
      placement="top"
    >
      <Link
        component={RouterLink}
        to={to}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        sx={styles.root}
      >
        <OpenInNewIcon />
      </Link>
    </Tooltip>
  );
});

AnalyticsNewTabLink.displayName = 'AnalyticsNewTabLink';

/** @type {MuiSx} */
const analyticsNewTabLinkStyles = size => ({
  root: ({ palette }) => ({
    display: 'inline-flex',
    flexShrink: 0,
    color: palette.icon.default,
    '& svg': { width: size, height: size, fill: 'currentColor' },
  }),
});

export default AnalyticsNewTabLink;
