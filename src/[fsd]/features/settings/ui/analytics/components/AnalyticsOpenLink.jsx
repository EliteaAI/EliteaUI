import { memo } from 'react';

import AnalyticsLink from './AnalyticsLink';

// The link under a card's list: «Show all 12», «Open as table»; the card opens its table
const AnalyticsOpenLink = memo(props => {
  const { count, onClick, noun = '', testId } = props;

  const styles = analyticsOpenLinkStyles();

  if (!count) return null;

  return (
    <AnalyticsLink
      onClick={onClick}
      sx={styles.link}
      testId={testId}
    >
      {count > 5 ? `Show all ${count}${noun ? ` ${noun}` : ''}` : 'Open as table'}
    </AnalyticsLink>
  );
});

AnalyticsOpenLink.displayName = 'AnalyticsOpenLink';

/** @type {MuiSx} */
const analyticsOpenLinkStyles = () => ({
  link: { marginTop: '0.625rem' },
});

export default AnalyticsOpenLink;
