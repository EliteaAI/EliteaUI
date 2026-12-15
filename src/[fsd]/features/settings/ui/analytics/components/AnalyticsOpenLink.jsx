import { memo } from 'react';

import AnalyticsLink from './AnalyticsLink';

// The link under a card's list: «Show all 12», «Open as table»; the card opens its table
const AnalyticsOpenLink = memo(props => {
  const { count, onClick, noun = '', testId } = props;

  if (!count) return null;

  return (
    <AnalyticsLink
      onClick={onClick}
      sx={{ marginTop: '0.625rem' }}
      testId={testId}
    >
      {count > 5 ? `Show all ${count}${noun ? ` ${noun}` : ''}` : 'Open as table'}
    </AnalyticsLink>
  );
});

AnalyticsOpenLink.displayName = 'AnalyticsOpenLink';

export default AnalyticsOpenLink;
