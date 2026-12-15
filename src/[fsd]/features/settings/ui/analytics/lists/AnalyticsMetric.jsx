import { memo } from 'react';

import { AnalyticsFormatHelpers, AnalyticsListsHelpers } from '@/[fsd]/features/settings/lib/helpers';

import AnalyticsChange from '../components/AnalyticsChange';
import AnalyticsTile from '../components/AnalyticsTile';

const { int, money, percent, share, short } = AnalyticsFormatHelpers;
const { comparison, failureChange } = AnalyticsListsHelpers;

const UNIT_BUTTONS = [
  { label: 'Spent', value: 'cost' },
  { label: 'Tokens', value: 'tokens' },
];

// One tile of a list tab. `mode`: count (a number and its change), failure (a share and «3 of 100»),
// spend (money or tokens with the Spent / Tokens switch).
const AnalyticsMetric = memo(props => {
  const {
    mode = 'count',
    label,
    tooltip,
    current,
    previous,
    compare,
    days,
    noun = '',
    value,
    suffix,
    buttons,
    selected,
    onSelect,
    unit,
    onUnitChange,
    note,
    testId,
  } = props;

  const isFailure = mode === 'failure';
  const isSpend = mode === 'spend';
  const inTokens = unit === 'tokens';
  const index = inTokens ? 1 : 0;
  const format = isSpend ? (inTokens ? short : money) : int;

  const hasPrevious = compare && previous != null;
  let change = null;
  if (isFailure) change = hasPrevious && current[1] && previous[1] ? failureChange(current, previous) : null;
  else if (hasPrevious)
    change = comparison(
      isSpend ? current[index] : current,
      isSpend ? previous[index] : previous,
      days,
      format,
      isSpend ? 'cost' : 'good',
    );

  let detail = note ?? <AnalyticsChange change={change} />;
  if (isFailure && !current[1] && note) detail = note;
  else if (isFailure)
    detail = (
      <>
        {change && (
          <>
            <AnalyticsChange change={change} /> ·{' '}
          </>
        )}
        {current[1] ? `${int(current[0])} of ${int(current[1])}${noun}` : ''}
      </>
    );

  let shown = value;
  if (shown === undefined) {
    if (isFailure) shown = current[1] ? percent(share(current[0], current[1])) : '—';
    else shown = format(isSpend ? current[index] : current);
  }

  return (
    <AnalyticsTile
      label={isSpend ? (inTokens ? 'Tokens' : 'Spent') : label}
      tooltip={tooltip}
      buttons={isSpend ? UNIT_BUTTONS : buttons}
      selected={isSpend ? unit : selected}
      onSelect={isSpend ? onUnitChange : onSelect}
      value={shown}
      suffix={suffix}
      note={detail}
      testId={testId}
    />
  );
});

AnalyticsMetric.displayName = 'AnalyticsMetric';

export default AnalyticsMetric;
