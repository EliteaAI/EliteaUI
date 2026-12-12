import { memo } from 'react';

import ConceptDelta from './ConceptDelta';
import ConceptTile from './ConceptTile';
import { int, percent, share } from './analytics.helpers';
import { SPENT_BUTTONS } from './analyticsLists.constants';
import { compact, comparison, failureChange, spend } from './analyticsLists.helpers';
import { useListState } from './analyticsLists.state';

const ConceptMetric = memo(props => {
  const {
    label,
    tooltip,
    current,
    previous,
    compare,
    days,
    mode = 'count',
    noun = '',
    value,
    suffix,
    buttons,
    selected,
    onSelect,
    note,
    testId,
  } = props;
  const [unit, setUnit] = useListState('spend', 'cost');
  const failed = mode === 'failure',
    paid = mode === 'spend';
  const format = paid ? (unit === 'tok' ? compact : spend) : int;
  const index = unit === 'tok' ? 1 : 0;
  const change = failed
    ? Boolean(current[1] && previous[1]) && compare && failureChange(current, previous)
    : compare &&
      comparison(
        paid ? current[index] : current,
        paid ? previous[index] : previous,
        days,
        format,
        paid ? 'cost' : 'good',
      );
  const detail = failed ? (
    <>
      {change && (
        <>
          <ConceptDelta delta={change} /> ·{' '}
        </>
      )}
      {current[1] ? `${int(current[0])} of ${int(current[1])}${noun}` : ''}
    </>
  ) : (
    (note ?? <ConceptDelta delta={change} />)
  );
  return (
    <ConceptTile
      label={paid ? (unit === 'tok' ? 'Tokens' : 'Spent') : label}
      tooltip={tooltip}
      buttons={paid ? SPENT_BUTTONS : buttons}
      selected={paid ? unit : selected}
      onSelect={paid ? setUnit : onSelect}
      value={
        value ??
        (failed
          ? current[1]
            ? percent(share(current[0], current[1]))
            : '—'
          : format(paid ? current[index] : current))
      }
      suffix={suffix}
      note={detail}
      testId={testId}
    />
  );
});
ConceptMetric.displayName = 'ConceptMetric';
export default ConceptMetric;
