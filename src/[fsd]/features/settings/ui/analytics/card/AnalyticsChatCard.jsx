import { memo, useCallback, useMemo, useRef, useState } from 'react';

import { Alert, Box, CircularProgress, Snackbar, Tooltip, Typography } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import {
  AnalyticCommonHelpers,
  AnalyticsChatCardHelpers,
  AnalyticsExportHelpers,
  AnalyticsFormatHelpers,
  AnalyticsPeriodHelpers,
} from '@/[fsd]/features/settings/lib/helpers';
import { useAnalyticsChatCard } from '@/[fsd]/features/settings/lib/hooks';
import { useSelectedProjectName } from '@/[fsd]/shared/lib/hooks';
import { exportToExcel } from '@/[fsd]/shared/lib/utils';
import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import DownloadIcon from '@/assets/download.svg?react';

import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsEntityHeader from '../components/AnalyticsEntityHeader';
import AnalyticsNewTabLink from '../components/AnalyticsNewTabLink';
import AnalyticsPrivateChatIcon from '../components/AnalyticsPrivateChatIcon';
import AnalyticsSwitch from '../components/AnalyticsSwitch';
import DeletedChip from '../components/DeletedChip';
import AnalyticsListChart from '../lists/AnalyticsListChart';
import AnalyticsListState from '../lists/AnalyticsListState';
import AnalyticsMetric from '../lists/AnalyticsMetric';
import { analyticsListStyles } from '../lists/analyticsLists.styles';
import AnalyticsCardTable from './AnalyticsCardTable';
import AnalyticsPartsTable from './AnalyticsPartsTable';

const { LIST_TIPS } = AnalyticsV2Constants;
const { CHAT_MEASURES, chatChart, chatCuts, chatOwnerName, chatSheet, responseColumns, whenText } =
  AnalyticsChatCardHelpers;
const { axisMoney, int, money } = AnalyticsFormatHelpers;
const { emptyPeriod } = AnalyticsPeriodHelpers;

// The card behind a row of Chats: three tiles, a chart per day, the Breakdown (participants, models, users, tools),
// tokens and cost by part, and the responses.
const AnalyticsChatCard = memo(props => {
  const { projectId, range, compare, days, conversationUuid, backHref, getHref, isPersonalProject } = props;

  const styles = analyticsChatCardStyles();
  const listStyles = analyticsListStyles();
  const projectName = useSelectedProjectName();

  const [measure, setMeasure] = useState('responses');
  const [cut, setCut] = useState(null);
  const [unit, setUnit] = useState('cost');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);

  const { card, before, responses, responsesTruncated, responsesTotal, isNotFound, isError } =
    useAnalyticsChatCard({ projectId, range, conversationUuid, withPrevious: compare });

  // The name stays on screen while another range loads, and on a range where the chat has no response
  const lastName = useRef('');
  if (card) lastName.current = card.name;

  const cuts = useMemo(() => (card ? chatCuts(card) : []), [card]);
  const columns = useMemo(() => responseColumns(), []);
  const chart = useMemo(
    () => card && chatChart({ card, before: compare ? before : null, range, measure }),
    [card, before, compare, range, measure],
  );

  const handleExport = useCallback(async () => {
    setExporting(true);
    setExportError(false);
    try {
      const dateFrom = AnalyticCommonHelpers.toValidISOString(range.from);
      const dateTo = AnalyticCommonHelpers.toValidISOString(range.to);
      await exportToExcel(
        AnalyticsExportHelpers.buildChatAnalyticsExportFileName({
          projectName,
          chatName: card.name,
          dateFrom,
          dateTo,
        }),
        [chatSheet({ card, responses: responses ?? [], projectName, range })],
      );
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }, [card, responses, projectName, range]);
  const handleCloseExportError = useCallback(() => setExportError(false), []);

  const header = (chips, actions) => (
    <AnalyticsEntityHeader
      backLabel="Chats"
      backHref={backHref}
      name={card?.name || lastName.current || 'Chat'}
      chips={chips}
      actions={actions}
      testId="analytics-card-chats-header"
    />
  );

  if (isError) return <AnalyticsListState isError />;
  if (!card && isNotFound)
    return (
      <Box sx={listStyles.root}>
        {header()}
        <AnalyticsCard testId="analytics-card-chats-empty">
          <Typography variant="bodySmall">{`No responses in this chat ${emptyPeriod(range)}.`}</Typography>
        </AnalyticsCard>
      </Box>
    );
  if (!card || !responses) return <AnalyticsListState />;

  const cutKey = cuts.some(([key]) => key === cut) ? cut : cuts[0]?.[0];
  const [, cutLabel, cutRows, cutColumns] = cuts.find(([key]) => key === cutKey) ?? [];
  const owner = isPersonalProject ? '' : chatOwnerName(card);
  const withBefore = compare && Boolean(before);
  const firstLast = card.first
    ? ` First ${whenText(card.first)}, last ${whenText(card.last)}.`
    : ` Last ${whenText(card.last)}.`;

  const chips = (
    <>
      {card.isPrivate && <AnalyticsPrivateChatIcon />}
      {owner && (
        <Typography
          component="span"
          sx={styles.owner}
        >
          {owner}
        </Typography>
      )}
      {card.deleted && <DeletedChip testId="analytics-card-deleted" />}
      {card.chatId && (
        <AnalyticsNewTabLink
          to={`/chat/${card.chatId}`}
          label="Open chat in a new tab"
        />
      )}
    </>
  );

  return (
    <Box
      sx={listStyles.root}
      data-testid="analytics-card-chats"
    >
      {header(
        chips,
        <Tooltip
          title={exporting ? 'Preparing export…' : 'Export Chat to Excel'}
          placement="top"
        >
          <Box component="span">
            <BaseBtn
              variant={BUTTON_VARIANTS.secondary}
              color="secondary"
              onClick={handleExport}
              disabled={exporting}
              aria-label="Export Chat to Excel"
              data-testid="analytics-card-export-button"
              startIcon={exporting ? <CircularProgress size="1rem" /> : <DownloadIcon />}
            />
          </Box>
        </Tooltip>,
      )}
      <Box sx={listStyles.tiles}>
        <AnalyticsMetric
          label="Responses"
          tooltip={`AI replies in this chat; regenerating or continuing a reply counts as one more.${firstLast}`}
          current={card.responses}
          previous={before?.responses}
          compare={withBefore}
          days={days}
          testId="analytics-tile-responses"
        />
        <AnalyticsMetric
          mode="failure"
          label="Failed responses"
          tooltip={LIST_TIPS.chatFailed}
          current={[card.failed, card.responses]}
          previous={before ? [before.failed, before.responses] : [0, 0]}
          compare={withBefore}
          days={days}
          testId="analytics-tile-failed"
        />
        <AnalyticsMetric
          mode="spend"
          tooltip={LIST_TIPS.chatSpent}
          current={[card.cost, card.tokens]}
          previous={before ? [before.cost, before.tokens] : [0, 0]}
          compare={withBefore}
          days={days}
          unit={unit}
          onUnitChange={setUnit}
          testId="analytics-tile-spent"
        />
      </Box>
      {chart && (
        <AnalyticsListChart
          title={`${chart.label} per day`}
          dates={chart.dates}
          values={chart.values}
          previous={chart.previous}
          names={[chart.label]}
          compare={withBefore && Boolean(chart.previous)}
          days={days}
          range={range}
          formatValue={measure === 'cost' ? money : int}
          formatAxis={measure === 'cost' ? axisMoney : undefined}
          controls={
            <AnalyticsSwitch
              buttons={CHAT_MEASURES}
              value={measure}
              onChange={setMeasure}
              label="Chart measure"
            />
          }
        />
      )}
      {cutKey && (
        <AnalyticsCard
          title={cuts.length > 1 ? 'Breakdown' : cutLabel}
          testId="analytics-card-breakdown"
          controls={
            cuts.length > 1 && (
              <AnalyticsSwitch
                buttons={cuts.map(([value, label]) => ({ value, label }))}
                value={cutKey}
                onChange={setCut}
                label="Breakdown"
              />
            )
          }
        >
          <AnalyticsCardTable
            key={cutKey}
            rows={cutRows}
            columns={cutColumns}
            label={cutLabel}
            getHref={getHref}
          />
        </AnalyticsCard>
      )}
      {!card.deleted && <AnalyticsPartsTable row={card} />}
      {responses.length > 0 && (
        <AnalyticsCard
          title="Responses"
          subtitle={
            responsesTruncated
              ? `The newest ${int(responses.length)} of ${int(responsesTotal)} responses.`
              : undefined
          }
          testId="analytics-card-responses"
        >
          <AnalyticsCardTable
            rows={responses}
            columns={columns}
            label="Responses"
            defaultSort="started"
            isPaged
            testId="analytics-card-responses-table"
          />
        </AnalyticsCard>
      )}
      <Snackbar
        open={exportError}
        autoHideDuration={8000}
        onClose={handleCloseExportError}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert
          onClose={handleCloseExportError}
          severity="error"
          variant="filled"
        >
          Unable to export the chat. Please try again.
        </Alert>
      </Snackbar>
    </Box>
  );
});

AnalyticsChatCard.displayName = 'AnalyticsChatCard';

/** @type {MuiSx} */
const analyticsChatCardStyles = () => ({
  owner: ({ palette }) => ({ fontSize: '0.75rem', color: palette.text.metrics || palette.text.disabled }),
});

export default AnalyticsChatCard;
