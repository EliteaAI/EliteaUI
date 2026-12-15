import { memo, useMemo, useState } from 'react';

import { Box } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsFormatHelpers, AnalyticsListsHelpers } from '@/[fsd]/features/settings/lib/helpers';

import AnalyticsChange from '../components/AnalyticsChange';
import AnalyticsMetric from '../lists/AnalyticsMetric';
import { analyticsListStyles } from '../lists/analyticsLists.styles';

const { AGENT_USE_BUTTONS, LIST_TIPS } = AnalyticsV2Constants;
const { duration, int } = AnalyticsFormatHelpers;
const { timeChange } = AnalyticsListsHelpers;

// The uses of an agent or a skill: its own runs, those inside other agents and chats, or both
const usesOf = (mode, own, inside) => (mode === 'inside' ? 0 : own) + (mode === 'own' ? 0 : inside);

// The three tiles of a card; each kind has its own: uses, failed runs and spent; calls, failed calls and average time;
// model calls, failed calls and spent
const AnalyticsEntityTiles = memo(props => {
  const { tab, card, before, inside, insideBefore, compare, days } = props;

  const listStyles = analyticsListStyles();
  const [mode, setMode] = useState('all');
  const [unit, setUnit] = useState('cost');

  const common = useMemo(() => ({ compare, days }), [compare, days]);
  const pairs = useMemo(
    () => ({
      spent: { current: [card.cost, card.tokens], previous: before ? [before.cost, before.tokens] : [0, 0] },
      failedRuns: {
        current: [card.failed, card.runs],
        previous: before ? [before.failed, before.runs] : [0, 0],
      },
      failedEvents: {
        current: [card.failed, card.events],
        previous: before ? [before.failed, before.events] : [0, 0],
      },
    }),
    [card, before],
  );
  const spent = tip => (
    <AnalyticsMetric
      {...common}
      mode="spend"
      tooltip={tip}
      current={pairs.spent.current}
      previous={pairs.spent.previous}
      unit={unit}
      onUnitChange={setUnit}
      testId="analytics-tile-spent"
    />
  );
  const failure = (label, tip, total, noun) => (
    <AnalyticsMetric
      {...common}
      mode="failure"
      label={label}
      tooltip={tip}
      current={(total === 'events' ? pairs.failedEvents : pairs.failedRuns).current}
      previous={(total === 'events' ? pairs.failedEvents : pairs.failedRuns).previous}
      noun={noun}
      testId="analytics-tile-failed"
    />
  );

  let tiles = null;
  if (tab === 'agents') {
    const evaluation = card.evaluation.runs
      ? ` Evaluation runs are not included: ${int(card.evaluation.tokens)} tokens in ${int(card.evaluation.runs)}.`
      : '';
    tiles = (
      <>
        <AnalyticsMetric
          {...common}
          label="Uses"
          tooltip={LIST_TIPS.agentUses}
          current={usesOf(mode, card.runs, inside)}
          previous={before ? usesOf(mode, before.runs, insideBefore) : 0}
          buttons={AGENT_USE_BUTTONS}
          selected={mode}
          onSelect={setMode}
          testId="analytics-tile-uses"
        />
        {failure('Failed runs', LIST_TIPS.agentFailed, 'runs')}
        {spent(LIST_TIPS.agentSpent + evaluation)}
      </>
    );
  } else if (tab === 'skills') {
    tiles = (
      <>
        <AnalyticsMetric
          {...common}
          label="Uses"
          tooltip={LIST_TIPS.skillUses}
          current={usesOf(mode, card.runs, card.inAgents)}
          previous={before ? usesOf(mode, before.runs, before.inAgents) : 0}
          buttons={AGENT_USE_BUTTONS}
          selected={mode}
          onSelect={setMode}
          testId="analytics-tile-uses"
        />
        {failure('Failed runs', LIST_TIPS.skillFailed, 'runs')}
        {spent(LIST_TIPS.skillSpent)}
      </>
    );
  } else if (tab === 'tools') {
    tiles = (
      <>
        <AnalyticsMetric
          {...common}
          label="Calls"
          tooltip={LIST_TIPS.toolCalls}
          current={card.runs}
          previous={before?.runs ?? 0}
          testId="analytics-tile-calls"
        />
        {failure('Failed calls', LIST_TIPS.toolFailed, 'runs')}
        <AnalyticsMetric
          label="Average time"
          tooltip={LIST_TIPS.toolTime}
          value={duration(card.ms)}
          note={compare && before?.ms ? <AnalyticsChange change={timeChange(card.ms, before.ms)} /> : ''}
          testId="analytics-tile-time"
        />
      </>
    );
  } else {
    tiles = (
      <>
        <AnalyticsMetric
          {...common}
          label="Model calls"
          tooltip={LIST_TIPS.userCalls}
          current={card.llm}
          previous={before?.llm ?? 0}
          testId="analytics-tile-calls"
        />
        {failure('Failed calls', LIST_TIPS.userFailed, 'events', ' model and tool calls')}
        {spent(LIST_TIPS.userSpent)}
      </>
    );
  }

  return <Box sx={listStyles.tiles}>{tiles}</Box>;
});

AnalyticsEntityTiles.displayName = 'AnalyticsEntityTiles';

export default AnalyticsEntityTiles;
