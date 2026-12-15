import { memo, useMemo, useState } from 'react';

import { Box } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsFormatHelpers, AnalyticsPeriodHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { useAnalyticsChatsList } from '@/[fsd]/features/settings/lib/hooks';

import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsSplitBar from '../components/AnalyticsSplitBar';
import AnalyticsSwitch from '../components/AnalyticsSwitch';
import AnalyticsListChart from './AnalyticsListChart';
import AnalyticsListState from './AnalyticsListState';
import AnalyticsListTable from './AnalyticsListTable';
import AnalyticsMetric from './AnalyticsMetric';
import { analyticsListStyles } from './analyticsLists.styles';

const { CHAT_CHART_BUTTONS, CHAT_COUNT_BUTTONS, CHAT_WHO_BUTTONS, COLORS, LIST_TIPS } = AnalyticsV2Constants;
const { axisMoney, int, money, percent, short } = AnalyticsFormatHelpers;
const { emptyPeriod } = AnalyticsPeriodHelpers;

const PARTICIPANTS = {
  agent: { label: 'Agents', color: COLORS.chart },
  pipeline: { label: 'Pipelines', color: COLORS.agent },
  model: { label: 'Direct model', color: COLORS.model },
  skill: { label: 'Skills', color: COLORS.person },
};
const WHO_VALUE = { cost: 'cost', responses: 'responses', tokens: 'tokens' };
const WHO_FORMAT = { cost: money, responses: int, tokens: short };
const CHART_LABELS = { responses: 'Responses', tokens: 'Tokens', cost: 'Spent' };

// Chats: chats or responses, failed responses, spent; who answers in them; a chart per day; the table of chats
const AnalyticsChats = memo(props => {
  const { projectId, range, compare, days, getHref, onOpen } = props;

  const styles = analyticsListStyles();
  const [count, setCount] = useState('chats');
  const [who, setWho] = useState('cost');
  const [metric, setMetric] = useState('responses');
  const [unit, setUnit] = useState('cost');

  const { data, isError } = useAnalyticsChatsList({ projectId, range, withPrevious: compare });

  const parts = useMemo(
    () =>
      (data?.summary.current.answers ?? [])
        .filter(answer => PARTICIPANTS[answer.type])
        .map(answer => ({
          label: PARTICIPANTS[answer.type].label,
          color: PARTICIPANTS[answer.type].color,
          value: answer[WHO_VALUE[who]],
        })),
    [data, who],
  );

  if (!data) return <AnalyticsListState isError={isError} />;

  const { current, before } = data.summary;
  const withBefore = compare && Boolean(before);
  const byResponses = count === 'responses';
  const spendTip = `Estimated USD cost, or tokens, of all model calls made in chats. ${money(current.perChat)} per chat, ${money(current.perResponse)} per response. ${percent(current.projectShare * 100)} of everything spent from users' accounts in the project. Agents used in chats are also in Agents & Pipelines: do not add the two.`;

  const dates = current.daily.map(day => day.date);
  const series = daily => daily.map(day => day[metric]);

  return (
    <Box
      sx={styles.root}
      data-testid="analytics-page-chats"
    >
      <Box sx={styles.tiles}>
        <AnalyticsMetric
          label={byResponses ? 'Responses' : 'Chats'}
          tooltip={`${LIST_TIPS.chats} ${int(current.users)} users wrote in them.`}
          current={byResponses ? current.responses : current.chats}
          previous={before && (byResponses ? before.responses : before.chats)}
          compare={withBefore}
          days={days}
          buttons={CHAT_COUNT_BUTTONS}
          selected={count}
          onSelect={setCount}
          testId="analytics-tile-chats"
        />
        <AnalyticsMetric
          mode="failure"
          label="Failed responses"
          tooltip={LIST_TIPS.chatFailed}
          current={[current.failed, current.responses]}
          previous={before && [before.failed, before.responses]}
          compare={withBefore}
          days={days}
          testId="analytics-tile-failed"
        />
        <AnalyticsMetric
          mode="spend"
          tooltip={spendTip}
          current={[current.cost, current.tokens]}
          previous={before && [before.cost, before.tokens]}
          compare={withBefore}
          days={days}
          unit={unit}
          onUnitChange={setUnit}
          testId="analytics-tile-spent"
        />
      </Box>
      {parts.some(part => part.value > 0) && (
        <AnalyticsCard
          title="Who answers in chats"
          testId="analytics-chat-answers"
          controls={
            <AnalyticsSwitch
              buttons={CHAT_WHO_BUTTONS}
              value={who}
              onChange={setWho}
              label="Who answers: measure"
            />
          }
        >
          <AnalyticsSplitBar
            values={parts.map(part => part.value)}
            parts={parts}
            formatValue={WHO_FORMAT[who]}
          />
        </AnalyticsCard>
      )}
      <AnalyticsListChart
        title={`${CHART_LABELS[metric]} per day`}
        dates={dates}
        values={series(current.daily)}
        previous={before && series(before.daily)}
        names={[CHART_LABELS[metric]]}
        compare={withBefore}
        days={days}
        range={range}
        formatValue={metric === 'cost' ? money : int}
        formatAxis={metric === 'cost' ? axisMoney : undefined}
        controls={
          <AnalyticsSwitch
            buttons={CHAT_CHART_BUTTONS}
            value={metric}
            onChange={setMetric}
            label="Chart metric"
          />
        }
      />
      <AnalyticsListTable
        tab="chats"
        title="Chats"
        rows={data.rows.current}
        placeholder="Search chats"
        emptyText={`Nothing ${emptyPeriod(range)}.`}
        getHref={getHref}
        onOpen={onOpen}
      />
    </Box>
  );
});

AnalyticsChats.displayName = 'AnalyticsChats';

export default AnalyticsChats;
