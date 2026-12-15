// The page of one run, opened by «Open run» in a card's run box. The frame is dev's RunAnalyticsView.jsx (breadcrumbs,
// Refresh and Export, the run's info line, its tabs); inside are the prototype's tabs (run.js): Costs with Spent / Tokens in
// its first tile and no Tokens tab, Tools only when the run called a tool, Health as on the Health tab, Complexity only for
// agent and pipeline runs, in the look of the other tabs.
import { memo, useCallback } from 'react';

import { Link, useSearchParams } from 'react-router-dom';

import { Box, Link as MuiLink, Tooltip, Typography } from '@mui/material';

import { DrawerPage } from '@/[fsd]/features/settings/ui/drawer-page';
import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import { BaseTab, BaseTabs } from '@/[fsd]/shared/ui/tabs';
import DownloadIcon from '@/assets/download.svg?react';
import RefreshIcon from '@/assets/refresh-icon.svg?react';

import ConceptCard from './ConceptCard';
import ConceptRunComplexity from './ConceptRunComplexity';
import RunCosts from './RunCosts';
import RunHealth from './RunHealth';
import RunTools from './RunTools';
import { PARTS } from './analytics.constants';
import { findEntity, runDetails, whenText } from './analyticsCards.helpers';
import { duration, listStyles } from './analyticsLists.helpers';
import { CALL_TYPES } from './analyticsRun.constants';
import data from './tabs.sample.json';

const RUN_TABS = [
  { value: 'costs', label: 'Costs' },
  { value: 'tools', label: 'Tools' },
  { value: 'health', label: 'Health' },
  { value: 'complexity', label: 'Complexity' },
];

const durationLong = ms => {
  if (!ms || ms < 60000) return duration(ms);
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
};

// The run's row of a card in any period: its user, version and status
const cardRow = (tab, id, uuid) => {
  for (const key of ['d1', 'd7', 'd30', 'd90']) {
    const row = data[key].cards[tab]?.[id]?.runs?.find(run => run[0] === uuid);
    if (row) return row;
  }
  return null;
};

// The prototype's run arrays in the shape the team's RunComplexityTab reads from the API (ConceptRunComplexity reads the same)
const complexityOf = run =>
  run.cx && {
    cu_total: run.cx[0],
    label: run.cx[1],
    percentile: run.cx[2],
    breakdown: { context: run.cx[3], reasoning: run.cx[4], tools: run.cx[5] },
    llm_calls: run.cx[6],
    tool_calls: run.cx[7],
    peak_input_tokens: run.cx[8],
  };

const exportRun = (name, run, row) => {
  const user = row?.[3] || findEntity('people', run.u)?.n || '';
  const lines = [
    ['Run'],
    ['Name', name],
    ['Started', whenText(run.at)],
    ['Duration', durationLong(run.ms)],
    ['Version', row?.[4] || run.ver],
    ['User', user],
    ['Spent USD', run.cost],
    ['Tokens', run.tok],
    ['Model calls', run.llm],
    ['Embedding calls', run.emb],
    ['Tool calls', run.tool],
    ['Failed calls', run.err],
    [],
    ['By part'],
    ['Part', 'Tokens', 'Spent USD'],
    ...PARTS.map((part, i) => [part.label, run.tp?.[i], run.cp?.[i]]),
    [],
    ['By model'],
    ['Model', 'Calls', 'Spent USD', 'Failed', 'Tokens'],
    ...run.mod,
    [],
    ['By agent'],
    ['Agent', 'Model calls', 'Spent USD', 'Tokens'],
    ...run.ag.map(agent => [findEntity('agents', agent[0])?.n || agent[1], agent[2], agent[3], agent[4]]),
    [],
    ['Tools'],
    ['Tool', 'Calls', 'Failed', 'Avg time ms'],
    ...run.tools.map(tool => tool.slice(1)),
    [],
    ['Failed calls'],
    ['Time', 'Event type', 'Model / Tool', 'Latency ms'],
    ...run.fails.map(fail => [fail[0], CALL_TYPES[fail[1]], fail[2], fail[3]]),
    ...(run.cx
      ? [
          [],
          ['Complexity'],
          [
            'CU',
            'Label',
            'Percentile',
            'Context',
            'Reasoning',
            'Tools',
            'LLM calls',
            'Tool calls',
            'Peak prompt tokens',
          ],
          run.cx,
        ]
      : []),
  ];
  const quote = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const blob = new Blob([lines.map(line => line.map(quote).join(',')).join('\n')], { type: 'text/csv' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `Analytics_run_${name.replace(/[^\w-]+/g, '-')}_${(run.at || '').slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
};

const ConceptRunAnalytics = memo(props => {
  const { tab, id, uuid, days } = props;
  const [params, setParams] = useSearchParams();
  const styles = conceptRunAnalyticsStyles();
  const run = runDetails(uuid);
  const row = cardRow(tab, id, uuid);
  const entity = findEntity(tab, id);
  const name = entity?.n || run?.root?.[2] || id;
  const kind = tab === 'agents' ? (entity?.kind === 'pipeline' ? 'Pipelines' : 'Agents') : 'Skills';
  const tabs = RUN_TABS.filter(
    item => (item.value !== 'tools' || run?.tool > 0) && (item.value !== 'complexity' || tab === 'agents'),
  );
  const active = tabs.some(item => item.value === params.get('rtab')) ? params.get('rtab') : 'costs';
  // a run tab switches in place, without a step in the browser's history, as dev (setSearchParams replace)
  const handleTab = useCallback(
    (_, value) =>
      setParams(
        previous => {
          const next = new URLSearchParams(previous);
          next.set('rtab', value);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );
  const list = new URLSearchParams(params);
  ['id', 'run', 'page', 'rtab'].forEach(key => list.delete(key));
  const card = new URLSearchParams(list);
  card.set('id', id);
  const user = row?.[3] || findEntity('people', run?.u)?.n || '';
  const version = row?.[4] || run?.ver;
  const info = run
    ? [
        `Started ${whenText(run.at)}`,
        run.ms ? durationLong(run.ms) : '',
        version ? `Version ${version}` : '',
        user,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  return (
    <DrawerPage data-testid="concept-run-analytics">
      <Box sx={styles.header}>
        {/* breadcrumbs as dev: «Agents / Test Architect / Run History / Analytics» (RunAnalyticsContainer.jsx) */}
        <Box
          component="nav"
          aria-label="Breadcrumbs"
          sx={styles.crumbs}
        >
          <MuiLink
            component={Link}
            to={`?${list}`}
          >
            {kind}
          </MuiLink>
          <span>/</span>
          <MuiLink
            component={Link}
            to={`?${card}`}
          >
            {name}
          </MuiLink>
          <span>/</span>
          <span>Run History</span>
          <span>/</span>
          <Typography
            component="b"
            variant="headingSmall"
            color="text.secondary"
          >
            Analytics
          </Typography>
        </Box>
        <Tooltip
          title="Refresh data"
          placement="top"
        >
          <Box
            component="span"
            sx={styles.refresh}
          >
            <BaseBtn
              variant={BUTTON_VARIANTS.secondary}
              color="secondary"
              aria-label="Refresh data"
              startIcon={
                <Box
                  component={RefreshIcon}
                  sx={styles.icon}
                />
              }
            />
          </Box>
        </Tooltip>
        <Tooltip
          title="Export to Excel"
          placement="top"
        >
          <Box component="span">
            <BaseBtn
              variant={BUTTON_VARIANTS.secondary}
              color="secondary"
              aria-label="Export to Excel"
              disabled={!run}
              onClick={() => exportRun(name, run, row)}
              startIcon={
                <Box
                  component={DownloadIcon}
                  sx={styles.icon}
                />
              }
            />
          </Box>
        </Tooltip>
      </Box>
      <Box
        sx={styles.info}
        data-testid="concept-run-info"
      >
        <Typography
          variant="bodySmall"
          sx={styles.infoText}
        >
          {info}
        </Typography>
      </Box>
      <Box sx={styles.tabSection}>
        {run && (
          <Box sx={styles.tabs}>
            <BaseTabs
              value={active}
              onChange={handleTab}
            >
              {tabs.map(item => (
                <BaseTab
                  key={item.value}
                  value={item.value}
                  label={item.label}
                  data-testid={`concept-run-tab-${item.value}`}
                />
              ))}
            </BaseTabs>
          </Box>
        )}
        <Box sx={styles.content}>
          <Box sx={listStyles().root}>
            {!run && (
              <ConceptCard>
                <Typography variant="bodySmall">There is no record of this run.</Typography>
              </ConceptCard>
            )}
            {run && active === 'costs' && <RunCosts run={run} />}
            {run && active === 'tools' && (
              <RunTools
                run={run}
                days={days}
              />
            )}
            {run && active === 'health' && (
              <RunHealth
                run={run}
                row={row}
                days={days}
              />
            )}
            {run && active === 'complexity' && (
              <ConceptRunComplexity
                run={complexityOf(run)}
                meta={{ as_of: data.cxmeta?.as_of, thresholds_computed_at: data.cxmeta?.cal }}
              />
            )}
          </Box>
        </Box>
      </Box>
    </DrawerPage>
  );
});
ConceptRunAnalytics.displayName = 'ConceptRunAnalytics';

/** @type {MuiSx} */
const conceptRunAnalyticsStyles = () => ({
  header: {
    height: '3.8rem',
    minHeight: '3.8rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0 1.5rem',
    boxSizing: 'border-box',
  },
  crumbs: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    minWidth: 0,
    fontSize: '0.875rem',
    color: palette.text.metrics || palette.text.disabled,
    '& a': { textDecoration: 'none', whiteSpace: 'nowrap' },
  }),
  refresh: { marginLeft: 'auto' },
  icon: { fontSize: '1rem' },
  info: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    minHeight: '3.75rem',
    padding: '1rem 1.5rem',
    boxSizing: 'border-box',
    borderTop: `0.0625rem solid ${palette.border.default}`,
    backgroundColor: palette.background.default.tertiary,
  }),
  infoText: ({ palette }) => ({ color: palette.text.secondary, fontWeight: 500 }),
  tabSection: { display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' },
  tabs: ({ palette }) => ({
    padding: '0 1.5rem',
    borderBottom: `0.0625rem solid ${palette.border.default}`,
    backgroundColor: palette.background.default.tertiary,
  }),
  content: {
    flex: 1,
    overflow: 'auto',
    padding: '1.5rem',
    containerType: 'inline-size',
    containerName: 'analytics',
  },
});

export default ConceptRunAnalytics;
