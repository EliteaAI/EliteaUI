// The card behind a row of Agents & Pipelines, Chats, Skills, Tools and Users (the prototype's level 2): the way back to the
// list, three tiles, the chart per day, one Breakdown table at a time, tokens and cost by part, and the runs, each of which
// unfolds into its run box. Today's dev has such cards for agents, chats, skills and users (AnalyticsAgentDetailed.jsx and
// siblings); the tool card is new.
import { memo, useCallback } from 'react';

import { Link, useSearchParams } from 'react-router-dom';

import { Box, Chip, Link as MuiLink, Tooltip, Typography } from '@mui/material';

import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import DownloadIcon from '@/assets/download.svg?react';
import LockIcon from '@/assets/lock-icon.svg?react';
import OpenInNewIcon from '@/assets/open-new-icon.svg?react';
import ArrowBackIcon from '@/components/Icons/ArrowBackIcon';

import ConceptCard from './ConceptCard';
import ConceptCutTable from './ConceptCutTable';
import ConceptListChart from './ConceptListChart';
import ConceptRunBox from './ConceptRunBox';
import ConceptSwitch from './ConceptSwitch';
import PartsTable from './PartsTable';
import Tiles from './Tiles';
import { axisMoney, int } from './analytics.helpers';
import { CHAT_MEASURES, DEV, EXPORT_NAMES, LIST_TITLES, USER_MEASURES } from './analyticsCards.constants';
import { cardData, chartOf, cutsOf, findEntity, runColumns, runsOf } from './analyticsCards.helpers';
import { compact, emptyPeriod, listStyles, spend } from './analyticsLists.helpers';
import { useListState } from './analyticsLists.state';

const PRIVATE_CHAT = 'Private chat: its name and messages are visible only to its members';

// Export of the card as dev's «Export … to Excel» on the agent card (AnalyticsAgentDetailed.jsx:327-344); a CSV here
const exportCard = (name, sections) => {
  const quote = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const lines = sections.flatMap(([title, columns, rows]) => [
    [title],
    columns.map(column => column.label),
    ...rows.map(row => columns.map(column => (column.getText ? column.getText(row) : column.getValue(row)))),
    [],
  ]);
  const blob = new Blob([lines.map(line => line.map(quote).join(',')).join('\n')], { type: 'text/csv' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `Analytics_${name.replace(/[^\w-]+/g, '-')}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
};

const ConceptEntityCard = memo(props => {
  const { tab, id, current, previous, compare, days, range } = props;
  const [params, setParams] = useSearchParams();
  const [cut, setCut] = useListState('cut', null);
  const [chatMeasure, setChatMeasure] = useListState('chat-measure', 'resp');
  const [userMeasure, setUserMeasure] = useListState('user-measure', '0');
  const styles = conceptEntityCardStyles();
  const listStyle = listStyles();
  const { row, card, before, cards } = cardData(tab, id, days);
  const known = row || findEntity(tab, id);
  const openRun = params.get('run');

  const back = new URLSearchParams(params);
  ['id', 'run', 'page'].forEach(key => back.delete(key));
  const toggleRun = useCallback(
    run =>
      setParams(
        previousParams => {
          const next = new URLSearchParams(previousParams);
          if (next.get('run') === run[0]) next.delete('run');
          else next.set('run', run[0]);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const header = (chips, right) => (
    <Box sx={styles.crumb}>
      <MuiLink
        component={Link}
        to={`?${back}`}
        sx={styles.back}
      >
        {/* dev's back arrow of an evaluation suite (SuiteDetailPanel): the grey icon, not the «←» glyph */}
        <ArrowBackIcon />
        {LIST_TITLES[tab]}
      </MuiLink>
      <Typography
        component="span"
        sx={styles.slash}
      >
        /
      </Typography>
      <Typography
        variant="headingSmall"
        component="h2"
        title={known?.n}
        sx={styles.name}
      >
        {known ? known.n : 'Not found'}
      </Typography>
      {chips}
      <Box sx={styles.spacer} />
      {right}
    </Box>
  );

  if (!row)
    return (
      <Box sx={listStyle.root}>
        {header()}
        <ConceptCard>
          <Typography variant="bodySmall">
            {known
              ? `No activity of ${known.n} ${emptyPeriod(days, range)}.`
              : 'There is nothing at this address.'}
          </Typography>
        </ConceptCard>
      </Box>
    );

  const deleted = row.del && (
    <Chip
      label="Deleted"
      size="small"
      sx={styles.chip}
    />
  );
  // Only the arrow beside the type chip, the words on hover, as «↗» beside a chat's name in the lists
  const outward = (href, label) => (
    <Tooltip
      title={`${label} in a new tab`}
      placement="top"
    >
      <MuiLink
        href={href}
        target="_blank"
        rel="noopener"
        aria-label={`${label} in a new tab`}
        sx={styles.outward}
      >
        {/* dev's «open in a new tab» icon beside a dataset name (AttachedDatasetCard), not the «↗» glyph */}
        <OpenInNewIcon />
      </MuiLink>
    </Tooltip>
  );
  const chips =
    {
      agents: row.kind ? (
        <Chip
          label={row.kind === 'pipeline' ? 'Pipeline' : 'Agent'}
          size="small"
          sx={styles.chip}
        />
      ) : (
        deleted
      ),
      chats: (
        <>
          {row.pv && (
            <Tooltip title={PRIVATE_CHAT}>
              <Box
                component="span"
                role="img"
                aria-label={PRIVATE_CHAT}
                sx={styles.lock}
              >
                <LockIcon />
              </Box>
            </Tooltip>
          )}
          {row.own && <Typography sx={styles.owner}>{row.own}</Typography>}
          {deleted}
        </>
      ),
    }[tab] ?? deleted;
  const link = {
    agents:
      !row.del &&
      outward(
        `${DEV}/${row.kind === 'pipeline' ? 'pipelines' : 'agents'}/all/${id}?viewMode=owner`,
        row.kind === 'pipeline' ? 'Open pipeline' : 'Open agent',
      ),
    chats: row.open && outward(`${DEV}/chat/${row.open}`, 'Open chat'),
  }[tab];

  const cuts = cutsOf(tab, { row, card, current, cards }).filter(item => item[2]?.length);
  const [cutKey, cutLabel, cutRows, cutColumns, cutHint] =
    cuts.find(item => item[0] === cut) || cuts[0] || [];
  const measure = tab === 'chats' ? chatMeasure : userMeasure;
  const chart = chartOf(tab, { card, compare, measure });
  const runs = runsOf(tab, { row, card });
  const columns = runColumns(tab);

  const handleExport = () =>
    exportCard(known.n, [
      ...cuts.map(([, label, rows, cols]) => [label, cols, rows]),
      ...(runs.length ? [[tab === 'chats' ? 'Responses' : 'Runs', columns, runs]] : []),
    ]);
  const chartSwitch =
    tab === 'chats' ? (
      <ConceptSwitch
        buttons={CHAT_MEASURES}
        value={chatMeasure}
        onChange={setChatMeasure}
        label="Chart measure"
      />
    ) : tab === 'people' ? (
      <ConceptSwitch
        buttons={USER_MEASURES}
        value={userMeasure}
        onChange={setUserMeasure}
        label="Chart measure"
      />
    ) : null;

  return (
    <Box
      sx={listStyle.root}
      data-testid={`concept-card-${tab}`}
    >
      {/* «Open agent ↗» beside its type chip, so Export stands alone on the right; Export is the page header's button
          (BaseBtn secondary), the same look in both places */}
      {header(
        <>
          {chips}
          {link}
        </>,
        <Tooltip
          title={`Export ${EXPORT_NAMES[tab]} to Excel`}
          placement="top"
        >
          <Box component="span">
            <BaseBtn
              variant={BUTTON_VARIANTS.secondary}
              color="secondary"
              onClick={handleExport}
              aria-label={`Export ${EXPORT_NAMES[tab]} to Excel`}
              startIcon={
                <Box
                  component={DownloadIcon}
                  sx={styles.icon}
                />
              }
            />
          </Box>
        </Tooltip>,
      )}
      <Box sx={listStyle.tiles}>
        <Tiles
          tab={tab}
          row={row}
          card={card}
          before={before}
          current={current}
          previous={previous}
          compare={compare}
          days={days}
        />
      </Box>
      {chart?.empty
        ? days > 1 && (
            <ConceptCard
              title={chart.title}
              controls={chartSwitch}
            >
              <Typography variant="bodySmall">{`None ${emptyPeriod(days, range)}.`}</Typography>
            </ConceptCard>
          )
        : chart && (
            <ConceptListChart
              title={chart.title}
              dates={current.dates}
              values={chart.values}
              previous={chart.previous}
              names={chart.names}
              colors={chart.colors}
              compare={compare && Boolean(chart.previous)}
              days={days}
              range={range}
              controls={chartSwitch}
              formatValue={chart.money ? spend : tab === 'chats' && measure === 'tok' ? compact : int}
              formatAxis={chart.money ? axisMoney : undefined}
            />
          )}
      {cutKey && (
        <ConceptCard
          title={cuts.length > 1 ? 'Breakdown' : cutLabel}
          tooltip={cutHint || undefined}
          testId="concept-card-breakdown"
          controls={
            cuts.length > 1 && (
              <ConceptSwitch
                buttons={cuts.map(([value, label]) => ({ value, label }))}
                value={cutKey}
                onChange={setCut}
                label="Breakdown"
              />
            )
          }
        >
          <ConceptCutTable
            key={`${id}:${cutKey}`}
            rows={cutRows}
            columns={cutColumns}
            days={days}
            label={cutLabel}
          />
        </ConceptCard>
      )}
      {!(tab === 'chats' && row.del) && <PartsTable row={row} />}
      {runs.length > 0 && (
        <ConceptCard
          title={tab === 'chats' ? 'Responses' : 'Runs'}
          testId="concept-card-runs"
        >
          <ConceptCutTable
            key={id}
            rows={runs}
            columns={columns}
            days={days}
            defaultSort="at"
            label={tab === 'chats' ? 'Responses' : 'Runs'}
            open={{
              id: openRun,
              is: run => Boolean(openRun) && run[0] === openRun,
              can: run => Boolean(run[0]),
              toggle: toggleRun,
              render: run => (
                <ConceptRunBox
                  tab={tab}
                  id={id}
                  run={run}
                  row={row}
                />
              ),
            }}
          />
        </ConceptCard>
      )}
    </Box>
  );
});
ConceptEntityCard.displayName = 'ConceptEntityCard';

/** @type {MuiSx} */
const conceptEntityCardStyles = () => ({
  icon: { fontSize: '1rem' },
  crumb: { display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, minHeight: '2rem' },
  back: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    flexShrink: 0,
    fontSize: '0.875rem',
    textDecoration: 'none',
  },
  slash: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
  name: ({ palette }) => ({
    color: palette.text.secondary,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
  chip: ({ palette }) => ({
    height: '1.25rem',
    fontSize: '0.6875rem',
    borderRadius: '0.25rem',
    color: palette.text.metrics || palette.text.disabled,
    backgroundColor: palette.background.surface?.interactive?.active,
  }),
  lock: ({ palette }) => ({
    display: 'inline-flex',
    color: palette.icon.default,
    '& svg': { width: '1rem', height: '1rem' },
  }),
  owner: ({ palette }) => ({ fontSize: '0.75rem', color: palette.text.metrics || palette.text.disabled }),
  spacer: { flex: 1 },
  outward: ({ palette }) => ({
    display: 'inline-flex',
    flexShrink: 0,
    color: palette.icon.default,
    '& svg': { width: '1rem', height: '1rem' },
  }),
});

export default ConceptEntityCard;
