import { memo, useMemo } from 'react';

import { Link as RouterLink } from 'react-router-dom';

import { Box, CircularProgress, Link, Typography } from '@mui/material';

import { AnalyticsFormatHelpers, AnalyticsRunHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { useAnalyticsRunPage } from '@/[fsd]/features/settings/lib/hooks';
import OpenInNewIcon from '@/assets/open-new-icon.svg?react';

import AnalyticsRunBoxList from './AnalyticsRunBoxList';

const { int, money, percent } = AnalyticsFormatHelpers;

const count = (label, value, extra = {}) => ({ label, value, format: int, ...extra });

const MODEL_COLUMNS = [
  count('Calls', row => row.calls),
  count('Failed', row => row.failed, { isBad: true }),
  { label: 'Spent', value: row => row.cost, format: money },
];
const TOOL_COLUMNS = [count('Calls', row => row.calls), count('Failed', row => row.failed, { isBad: true })];
const AGENT_COLUMNS = [count('Calls', row => row.calls)];

// What happened in one run, unfolded under its row in a card: its duration, calls and failures, the version, the money by
// part in words, the models, tools and agents it called, and «Open run» to the run's own page. It reads the same two
// answers as that page.
const AnalyticsRunBox = memo(props => {
  const { runId, projectId, version, openHref, rootEntity } = props;

  const styles = analyticsRunBoxStyles();

  const queryArgs = useMemo(() => ({ runId, ...rootEntity }), [runId, rootEntity]);
  const { page, isLoading, isMissing } = useAnalyticsRunPage({ projectId, queryArgs });

  const facts = useMemo(() => (page ? AnalyticsRunHelpers.runBoxFacts(page, version) : []), [page, version]);
  const parts = useMemo(() => (page ? AnalyticsRunHelpers.runBoxParts(page.costParts) : []), [page]);

  if (isLoading)
    return (
      <Box sx={styles.state}>
        <CircularProgress size={20} />
      </Box>
    );

  if (!page)
    return (
      <Typography
        variant="bodySmall"
        sx={styles.none}
        data-testid="analytics-run-box-none"
      >
        {isMissing ? 'No usage was recorded for this run.' : 'Failed to load this run.'}
      </Typography>
    );

  return (
    <Box
      sx={styles.root}
      data-testid="analytics-run-box"
    >
      <Box sx={styles.facts}>
        <Box sx={styles.factList}>
          {facts.map(([name, value, isBad]) => (
            <Box
              component="span"
              key={name}
            >
              <Box
                component="span"
                sx={styles.factName}
              >
                {name}
              </Box>
              <Box
                component="span"
                sx={isBad ? styles.error : styles.factValue}
              >
                {value}
              </Box>
            </Box>
          ))}
        </Box>
        {openHref && (
          <Link
            component={RouterLink}
            to={openHref}
            target="_blank"
            rel="noopener noreferrer"
            sx={styles.open}
            data-testid="analytics-run-box-open"
          >
            Open run
            <OpenInNewIcon />
          </Link>
        )}
      </Box>
      {parts.length > 0 && (
        <Box
          sx={styles.factList}
          data-testid="analytics-run-box-parts"
        >
          {parts.map(({ label, value, share }) => (
            <Box
              component="span"
              key={label}
            >
              <Box
                component="span"
                sx={styles.factName}
              >
                {label}
              </Box>
              <Box
                component="span"
                sx={styles.factValue}
              >
                {money(value)}
              </Box>
              <Box
                component="span"
                sx={styles.partShare}
              >
                {percent(share)}
              </Box>
            </Box>
          ))}
        </Box>
      )}
      <Box sx={styles.lists}>
        {/* one model is already in the row, its calls and failures in the facts above: the list only for two and more */}
        <AnalyticsRunBoxList
          title="Models"
          rows={page.models.length > 1 ? page.models : []}
          columns={MODEL_COLUMNS}
        />
        <AnalyticsRunBoxList
          title="Tools"
          rows={page.tools}
          columns={TOOL_COLUMNS}
        />
        <AnalyticsRunBoxList
          title="Agents it called"
          rows={page.subAgents}
          columns={AGENT_COLUMNS}
        />
      </Box>
      {!page.modelCalls && !page.toolCalls && (
        <Typography
          variant="bodySmall"
          sx={styles.none}
        >
          No model or tool calls recorded.
        </Typography>
      )}
    </Box>
  );
});

AnalyticsRunBox.displayName = 'AnalyticsRunBox';

/** @type {MuiSx} */
const analyticsRunBoxStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '1rem', whiteSpace: 'normal' },
  state: { display: 'flex', justifyContent: 'center', padding: '0.5rem' },
  facts: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' },
  factList: { display: 'flex', flexWrap: 'wrap', gap: '0.25rem 1.5rem', fontSize: '0.75rem' },
  factName: ({ palette }) => ({
    color: palette.text.metrics || palette.text.disabled,
    marginRight: '0.375rem',
  }),
  factValue: ({ palette }) => ({ color: palette.text.secondary, fontWeight: 500 }),
  partShare: ({ palette }) => ({
    marginLeft: '0.375rem',
    color: palette.text.metrics || palette.text.disabled,
  }),
  open: ({ palette }) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    flexShrink: 0,
    fontSize: '0.75rem',
    textDecoration: 'none',
    color: palette.primary.main,
    '& svg': { width: '0.875rem', height: '0.875rem', color: palette.icon.default },
  }),
  lists: {
    display: 'grid',
    // a list at least 20 rem wide, so a model's name is read whole beside three number columns
    gridTemplateColumns: 'repeat(auto-fill, minmax(20rem, 1fr))',
    gap: '1rem 2.5rem',
    alignItems: 'start',
    '@container analytics (max-width: 43rem)': { gridTemplateColumns: '1fr' },
  },
  error: ({ palette }) => ({ color: palette.text.errorStrong }),
  none: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
});

export default AnalyticsRunBox;
