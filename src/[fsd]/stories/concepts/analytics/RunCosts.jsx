import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { EVENT_TYPE_COLORS } from '@/[fsd]/shared/config/theme';

import ConceptCard from './ConceptCard';
import ConceptSplitBar from './ConceptSplitBar';
import ConceptTile from './ConceptTile';
import RunCardLink from './RunCardLink';
import RunPageRunList from './RunPageRunList';
import { PARTS } from './analytics.constants';
import { int } from './analytics.helpers';
import { findEntity } from './analyticsCards.helpers';
import { HINT, SPENT_BUTTONS } from './analyticsLists.constants';
import { compact, listStyles, spend } from './analyticsLists.helpers';
import { useListState } from './analyticsLists.state';

const LIST_COLORS = {
  model: EVENT_TYPE_COLORS.llm,
  agent: EVENT_TYPE_COLORS.agent,
  skill: EVENT_TYPE_COLORS.skill,
};
const RunCosts = memo(props => {
  const { run } = props;
  const [unit, setUnit] = useListState('run-unit', 'cost', true);
  const styles = runCostsStyles();
  const tokens = unit === 'tok';
  const format = tokens ? compact : spend;
  const total = tokens ? run.tok : run.cost;
  const failedModelCalls = run.hl.llm?.[1] || 0;
  const scored = run.cx ? run.cx[6] : run.llm - run.emb - failedModelCalls;
  const callsHint = `Model calls of this run, those of the agents it called included.${run.emb ? ` ${int(run.emb)} of them are embedding calls (search in indexes). Complexity leaves out embedding and failed calls, so it counts ${int(scored)}.` : ''}`;
  const hasParts = tokens ? run.tp?.some(v => v > 0) : run.cp?.some(v => v > 0);
  // the parts in the order of the money bar, so Spent and Tokens keep each part in its place
  const order = [0, 1, 2, 3].sort((a, b) => (run.cp ? run.cp[b] - run.cp[a] : 0) || a - b);
  return (
    <>
      <Box sx={listStyles().tiles}>
        <ConceptTile
          label={tokens ? 'Tokens' : 'Spent'}
          tooltip={
            tokens
              ? 'Tokens of the model calls of this run, as the model providers report them.'
              : "Estimated USD cost of the model calls of this run, those of the agents it called included. Costs are calculated from the platform's local model-price table and may differ from provider invoices."
          }
          buttons={SPENT_BUTTONS}
          selected={unit}
          onSelect={setUnit}
          value={format(total)}
        />
        <ConceptTile
          label="Model calls"
          tooltip={callsHint}
          value={int(run.llm)}
        />
        <ConceptTile
          label="Per model call"
          tooltip={`${tokens ? 'Tokens' : 'Spent'} divided by the model calls of this run.`}
          value={run.llm ? format(total / run.llm) : '—'}
        />
      </Box>
      {hasParts && (
        <ConceptCard
          title="By part"
          tooltip={HINT.parts}
        >
          {tokens ? (
            <Box sx={styles.tokenParts}>
              {order.map(i => (
                <Box key={PARTS[i].label}>
                  <Typography
                    variant="bodySmall"
                    sx={styles.partLabel}
                  >
                    <Box
                      component="i"
                      sx={styles.dot}
                      style={{ background: PARTS[i].color }}
                    />
                    {`${PARTS[i].label} tokens`}
                  </Typography>
                  <Typography sx={styles.partValue}>{compact(run.tp[i])}</Typography>
                </Box>
              ))}
            </Box>
          ) : (
            <ConceptSplitBar
              values={run.cp}
              formatValue={spend}
            />
          )}
        </ConceptCard>
      )}
      <Box sx={styles.lists}>
        <RunPageRunList
          title="By model"
          rows={run.mod.map(model => ({ name: model[0], value: model[tokens ? 4 : 2] }))}
          color={LIST_COLORS.model}
          format={format}
        />
        <RunPageRunList
          title="By agent"
          tooltip="The agent of this run and the agents it called. Each row is the model calls that agent made."
          rows={run.ag.map(agent => {
            const name = findEntity('agents', agent[0])?.n || agent[1];
            return {
              name,
              value: agent[tokens ? 4 : 3],
              content: (
                <RunCardLink
                  tab="agents"
                  id={agent[0]}
                >
                  {name}
                </RunCardLink>
              ),
            };
          })}
          color={LIST_COLORS.agent}
          format={format}
        />
        <RunPageRunList
          title="By skill"
          rows={run.sk.map(skill => ({ name: skill[0], value: skill[tokens ? 2 : 1] }))}
          color={LIST_COLORS.skill}
          format={format}
        />
      </Box>
    </>
  );
});
RunCosts.displayName = 'RunCosts';

/** @type {MuiSx} */
const runCostsStyles = () => ({
  lists: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '1rem',
    '@container analytics (max-width: 43rem)': { gridTemplateColumns: '1fr' },
  },
  tokenParts: { display: 'flex', flexWrap: 'wrap', gap: '1.5rem', marginTop: '0.875rem' },
  partLabel: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
  partValue: ({ palette }) => ({ color: palette.text.secondary, fontWeight: 600 }),
  dot: {
    display: 'inline-block',
    width: '0.5rem',
    height: '0.5rem',
    borderRadius: '50%',
    marginRight: '0.375rem',
  },
});

export default RunCosts;
