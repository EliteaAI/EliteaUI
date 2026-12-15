import { memo } from 'react';

import AnalyticsLink from './AnalyticsLink';
import AnalyticsSwitch from './AnalyticsSwitch';
import KpiCard from './KpiCard';

const NO_BUTTONS = [];

// A tile of a tab: one number with a switch of what it counts, the change under it,
// «More details» on hover or focus. The look is the team's KpiCard.
const AnalyticsTile = memo(props => {
  const {
    label,
    tooltip,
    buttons = NO_BUTTONS,
    selected,
    onSelect,
    value,
    suffix,
    note,
    onMore,
    testId,
    alert,
  } = props;

  const styles = analyticsTileStyles();

  return (
    <KpiCard
      prominent
      alert={alert}
      label={label}
      tooltip={tooltip}
      value={value}
      valueSuffix={suffix}
      subtitle={note}
      testId={testId}
      sx={styles.tile}
      controls={
        buttons.length > 1 && (
          <AnalyticsSwitch
            buttons={buttons}
            value={selected}
            onChange={onSelect}
            label={`${label}: what to count`}
          />
        )
      }
    >
      {onMore && (
        <AnalyticsLink
          onClick={onMore}
          sx={styles.more}
        >
          More details
        </AnalyticsLink>
      )}
    </KpiCard>
  );
});

AnalyticsTile.displayName = 'AnalyticsTile';

/** @type {MuiSx} */
const analyticsTileStyles = () => ({
  tile: {
    '& > button': { opacity: 0, transition: 'opacity 0.15s' },
    '&:hover > button, &:focus-within > button': { opacity: 1 },
    '@media (hover: none)': { '& > button': { opacity: 1 } },
  },
  more: { alignSelf: 'flex-end', marginTop: '0.75rem' },
});

export default AnalyticsTile;
