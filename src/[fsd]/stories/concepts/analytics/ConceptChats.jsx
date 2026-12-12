import { memo } from 'react';

import { Box } from '@mui/material';

import ConceptCard from './ConceptCard';
import ConceptGrid from './ConceptGrid';
import ConceptListChart from './ConceptListChart';
import ConceptMetric from './ConceptMetric';
import ConceptSplitBar from './ConceptSplitBar';
import ConceptSwitch from './ConceptSwitch';
import { COLORS } from './analytics.constants';
import { axisMoney, int, percent } from './analytics.helpers';
import { HINT } from './analyticsLists.constants';
import { compact, emptyPeriod, listStyles, spend } from './analyticsLists.helpers';
import { useListState } from './analyticsLists.state';

const CHAT_BUTTONS = [
  { value: 'chats', label: 'Chats' },
  { value: 'resp', label: 'Responses' },
];
const WHO_BUTTONS = [
  { value: 'cost', label: 'Spent' },
  { value: 'resp', label: 'Responses' },
  { value: 'tok', label: 'Tokens' },
];
const CHART_BUTTONS = [WHO_BUTTONS[1], WHO_BUTTONS[0], WHO_BUTTONS[2]];
const PARTICIPANT_COLORS = {
  agent: COLORS.chart,
  pipeline: COLORS.agent,
  model: COLORS.model,
  skill: COLORS.person,
};

const ConceptChats = memo(props => {
  const { current, previous, compare, days, range } = props;
  const [count, setCount] = useListState('count', 'chats');
  const [who, setWho] = useListState('who', 'cost');
  const [metric, setMetric] = useListState('metric', 'resp');
  const styles = listStyles();
  const summary = current.chatsum,
    kpi = summary.k,
    before = previous.chatsum.k;
  const byResponses = count === 'resp';
  const whoIndex = { cost: 4, resp: 2, tok: 3 }[who];
  const chartIndex = { resp: 0, tok: 1, cost: 2 }[metric];
  const chartLabel = { resp: 'Responses', tok: 'Tokens', cost: 'Spent' }[metric];
  const parts = summary.by.map(row => ({
    label: row[0],
    color: PARTICIPANT_COLORS[row[1]],
    value: row[whoIndex],
  }));
  const spendHint = `Estimated USD cost, or tokens, of all model calls made in chats. ${spend(kpi.avg_cost_per_chat)} per chat, ${spend(kpi.avg_cost_per_response)} per response. ${percent((kpi.share_of_project_cost || 0) * 100)} of everything spent from users' accounts in the project. Agents used in chats are also in Agents & Pipelines: do not add the two.`;
  return (
    <Box
      sx={styles.root}
      data-testid="concept-page-chats"
    >
      <Box sx={styles.tiles}>
        <ConceptMetric
          label={byResponses ? 'Responses' : 'Chats'}
          tooltip={`${HINT.cChats} ${int(kpi.users)} users wrote in them.`}
          current={byResponses ? kpi.responses : kpi.active_chats}
          previous={byResponses ? before.responses : before.active_chats}
          compare={compare}
          days={days}
          buttons={CHAT_BUTTONS}
          selected={count}
          onSelect={setCount}
        />
        <ConceptMetric
          label="Failed responses"
          tooltip={HINT.cFail}
          mode="failure"
          current={[kpi.errors, kpi.responses]}
          previous={[before.errors, before.responses]}
          compare={compare}
          days={days}
        />
        <ConceptMetric
          tooltip={spendHint}
          mode="spend"
          current={[kpi.llm_cost, kpi.total_tokens]}
          previous={[before.llm_cost, before.total_tokens]}
          compare={compare}
          days={days}
        />
      </Box>
      {parts.some(part => part.value > 0) && (
        <ConceptCard
          title="Who answers in chats"
          testId="concept-chat-answers"
          controls={
            <ConceptSwitch
              buttons={WHO_BUTTONS}
              value={who}
              onChange={setWho}
              label="Who answers: measure"
            />
          }
        >
          <ConceptSplitBar
            values={parts.map(part => part.value)}
            parts={parts}
            formatValue={who === 'cost' ? spend : who === 'tok' ? compact : int}
          />
        </ConceptCard>
      )}
      <ConceptListChart
        title={`${chartLabel} per day`}
        dates={current.dates}
        values={summary.d.map(row => row[chartIndex])}
        previous={previous.chatsum.d.map(row => row[chartIndex])}
        names={[chartLabel]}
        compare={compare}
        days={days}
        range={range}
        formatValue={metric === 'cost' ? spend : int}
        formatAxis={metric === 'cost' ? axisMoney : undefined}
        controls={
          <ConceptSwitch
            buttons={CHART_BUTTONS}
            value={metric}
            onChange={setMetric}
            label="Chart metric"
          />
        }
      />
      <ConceptGrid
        tab="chats"
        title="Chats"
        rows={current.chats}
        placeholder="Search chats"
        emptyText={`Nothing ${emptyPeriod(days, range)}.`}
      />
    </Box>
  );
});
ConceptChats.displayName = 'ConceptChats';
export default ConceptChats;
