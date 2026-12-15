// What happened in one run, unfolded under its row in a card (the prototype's runBox): duration, calls, failures, version, the
// money by part in words, the models, tools and agents it called, and «Open run» to the run's own page.
import { memo } from 'react';

import { Link, useSearchParams } from 'react-router-dom';

import { Box, Link as MuiLink, Typography } from '@mui/material';

import OpenInNewIcon from '@/assets/open-new-icon.svg?react';

import RunBoxRunList from './RunBoxRunList';
import { PARTS } from './analytics.constants';
import { int, percent, share } from './analytics.helpers';
import { findEntity, runDetails, runUrl } from './analyticsCards.helpers';
import { duration, spend as money } from './analyticsLists.helpers';

const num = (label, value, format = int, bad = false) => ({
  label,
  value,
  bad,
  show: row => (value(row) > 0 ? format(value(row)) : '—'),
});
const named = (rows, name) => rows.map(row => ({ ...row, name: name(row) }));

const ConceptRunBox = memo(props => {
  const { tab, id, run, row } = props;
  const [params] = useSearchParams();
  const styles = conceptRunBoxStyles();
  const details = runDetails(run[0]);
  const devUrl = runUrl(tab, id, run, row);
  // Each fact with its name in grey: «1.5 s  3 model calls  4 failed» read as a row of loose numbers
  const facts = [
    details?.ms ? ['Duration', duration(details.ms)] : null,
    details ? ['Model calls', int(details.llm)] : null,
    details?.tool ? ['Tool calls', int(details.tool)] : null,
    details?.err > 0 ? ['Failed calls', int(details.err), true] : null,
    run[4] ? ['Version', run[4]] : null,
  ].filter(Boolean);
  const partsTotal = (details?.cp || []).reduce((a, b) => a + b, 0);
  const parts = PARTS.map((part, i) => ({ label: part.label, value: details?.cp?.[i] || 0 }))
    .filter(({ value }) => value > 0)
    .sort((a, b) => b.value - a.value);
  const page = new URLSearchParams(params);
  page.set('run', run[0]);
  page.set('page', 'run');
  return (
    <Box
      sx={styles.root}
      data-testid="concept-run-box"
    >
      <Box sx={styles.facts}>
        <Box sx={styles.factList}>
          {facts.map(([name, value, bad]) => (
            <span key={name}>
              <Box
                component="span"
                sx={styles.factName}
              >
                {name}
              </Box>
              <Box
                component="span"
                sx={bad ? styles.error : styles.factValue}
              >
                {value}
              </Box>
            </span>
          ))}
        </Box>
        {details && run[0] ? (
          <MuiLink
            component={Link}
            to={`?${page}`}
            sx={styles.open}
          >
            Open run
            <OpenInNewIcon />
          </MuiLink>
        ) : (
          devUrl && (
            <MuiLink
              href={devUrl}
              target="_blank"
              rel="noopener"
              sx={styles.open}
            >
              Open run
              <OpenInNewIcon />
            </MuiLink>
          )
        )}
      </Box>
      {/* the money by part as words in the facts' look, largest first: the bar made the box hard to read */}
      {parts.length > 0 && (
        <Box
          sx={styles.factList}
          data-testid="concept-run-parts"
        >
          {parts.map(({ label, value }) => (
            <span key={label}>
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
                {percent(share(value, partsTotal))}
              </Box>
            </span>
          ))}
        </Box>
      )}
      <Box sx={styles.lists}>
        {details ? (
          <>
            {/* one model is already in the row, its calls and failures in the facts above: the table only for two and more */}
            <RunBoxRunList
              title="Models"
              rows={details.mod.length > 1 ? named(details.mod, model => model[0]) : []}
              columns={[
                num('Calls', item => item[1]),
                num('Failed', item => item[3], int, true),
                num('Spent', item => item[2], money),
              ]}
            />
            <RunBoxRunList
              title="Tools"
              rows={named(details.tools, tool => tool[1])}
              columns={[num('Calls', item => item[2]), num('Failed', item => item[3], int, true)]}
            />
            <RunBoxRunList
              title="Agents it called"
              rows={named(details.sub || [], agent => findEntity('agents', agent[0])?.n || agent[1])}
              columns={[num('Calls', item => item[2])]}
            />
          </>
        ) : (
          <RunBoxRunList
            title="Models"
            rows={run[5].length > 1 ? run[5].map(model => ({ name: model })) : []}
            columns={[]}
          />
        )}
      </Box>
      {details && !details.llm && !details.tool && (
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
ConceptRunBox.displayName = 'ConceptRunBox';

/** @type {MuiSx} */
const conceptRunBoxStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '1rem', whiteSpace: 'normal' },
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
    // dev's open-in-new icon, grey as in the lists
    '& svg': { width: '0.875rem', height: '0.875rem', color: palette.icon.default },
  }),
  lists: {
    display: 'grid',
    // a list at least 20rem wide, so a model's name is read whole beside three number columns
    gridTemplateColumns: 'repeat(auto-fill, minmax(20rem, 1fr))',
    gap: '1rem 2.5rem',
    alignItems: 'start',
    '@container analytics (max-width: 43rem)': { gridTemplateColumns: '1fr' },
  },
  error: ({ palette }) => ({ color: palette.text.errorStrong }),
  none: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
});

export default ConceptRunBox;
