import { memo } from 'react';

import ConceptDelta from './ConceptDelta';
import ConceptMetric from './ConceptMetric';
import { int } from './analytics.helpers';
import { agentUses, skillUses, whenText } from './analyticsCards.helpers';
import { HINT, USE_BUTTONS } from './analyticsLists.constants';
import { duration, timeChange } from './analyticsLists.helpers';
import { useListState } from './analyticsLists.state';

const Tiles = memo(props => {
  const { tab, row, card, before, current, previous, compare, days } = props;
  const [uses, setUses] = useListState('uses', 'all');
  const common = { compare, days };
  const failure = (label, tooltip, total, noun) => (
    <ConceptMetric
      {...common}
      label={label}
      tooltip={tooltip}
      mode="failure"
      current={[row.err, row[total]]}
      previous={before ? [before.err, before[total]] : [0, 0]}
      noun={noun}
    />
  );
  const spent = tooltip => (
    <ConceptMetric
      {...common}
      tooltip={tooltip}
      mode="spend"
      current={[row.cost, row.tp[4]]}
      previous={before ? [before.cost, before.tp[4]] : [0, 0]}
    />
  );
  const count = (label, tooltip, value, was, extra = {}) => (
    <ConceptMetric
      {...common}
      label={label}
      tooltip={tooltip}
      current={value}
      previous={was || 0}
      {...extra}
    />
  );
  switch (tab) {
    case 'agents': {
      const evaluations = card.eval?.[0]
        ? ` Evaluation runs are not included: ${int(card.eval[1])} tokens in ${card.eval[0]}.`
        : '';
      return (
        <>
          {count(
            'Uses',
            HINT.aUses,
            agentUses(row, current.tools, uses),
            agentUses(before, previous.tools, uses),
            {
              buttons: USE_BUTTONS,
              selected: uses,
              onSelect: setUses,
            },
          )}
          {failure('Failed runs', HINT.aFail, 'runs')}
          {spent(HINT.aSpend + evaluations)}
        </>
      );
    }
    case 'chats': {
      const span = card.first
        ? ` First ${whenText(card.first)}, last ${whenText(row.last)}.`
        : ` Last ${whenText(row.last)}.`;
      return (
        <>
          {count(
            'Responses',
            `AI replies in this chat; regenerating or continuing a reply counts as one more.${span}`,
            row.runs,
            before?.runs,
          )}
          {failure('Failed responses', HINT.cFail, 'runs')}
          {spent('Estimated USD cost, or tokens, of all model calls in this chat.')}
        </>
      );
    }
    case 'skills':
      return (
        <>
          {count('Uses', HINT.sUses, skillUses(row, uses), skillUses(before, uses), {
            buttons: USE_BUTTONS,
            selected: uses,
            onSelect: setUses,
          })}
          {failure('Failed runs', HINT.sFail, 'own')}
          {spent(HINT.sSpend)}
        </>
      );
    case 'tools':
      return (
        <>
          {count('Calls', HINT.tCalls, row.runs, before?.runs)}
          {failure('Failed calls', HINT.tFail, 'runs')}
          {count('Average time', 'Average time of one call.', 0, 0, {
            value: duration(row.ms),
            note: compare && before?.ms ? <ConceptDelta delta={timeChange(row.ms, before.ms)} /> : '',
          })}
        </>
      );
    case 'people':
      return (
        <>
          {count('Model calls', HINT.pCalls, row.llm, before?.llm)}
          {failure('Failed calls', HINT.pFail, 'ev', ' model and tool calls')}
          {spent(HINT.pSpend)}
        </>
      );
    default:
      return null;
  }
});
Tiles.displayName = 'Tiles';

export default Tiles;
