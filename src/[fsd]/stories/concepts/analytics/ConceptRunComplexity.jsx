// The run page's Complexity tab in the look of its Costs, Tools and Health tabs: tiles, then a card with the parts bar
// Data, words and colours are the team's RunComplexityTab's.
import { memo } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import { ComplexityConstants } from '@/[fsd]/features/settings/lib/constants';
import { ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';

import ConceptCard from './ConceptCard';
import ConceptSplitBar from './ConceptSplitBar';
import ConceptTile from './ConceptTile';
import { int } from './analytics.helpers';
import { listStyles } from './analyticsLists.helpers';

const { COMPLEXITY_TOOLTIP, DIMENSIONS, INFO_LINES, LABELS, RUN_UNAVAILABLE } = ComplexityConstants;

const cu = value => `${ComplexityHelpers.formatCu(value)} CU`;

const ConceptRunComplexity = memo(props => {
  const { run, meta } = props;
  const { palette } = useTheme();
  const styles = conceptRunComplexityStyles();

  if (!run)
    return (
      <ConceptCard>
        <Typography variant="bodySmall">{RUN_UNAVAILABLE}</Typography>
      </ConceptCard>
    );

  const level = LABELS[run.label];
  const parts = DIMENSIONS.map(({ label }, index) => ({
    label,
    color: ComplexityHelpers.dimensionColor(palette, index),
  }));
  const values = DIMENSIONS.map(({ key }) => run.breakdown?.[key] || 0);

  return (
    <>
      <Box sx={listStyles().tiles}>
        <ConceptTile
          label="Complexity"
          // the data freshness in the ⓘ, not a line under the tab: such texts live in hints here
          tooltip={`${COMPLEXITY_TOOLTIP} ${ComplexityHelpers.dataFreshnessNote(meta)}`}
          value={cu(run.cu_total)}
          note={
            <>
              {level && (
                <Box
                  component="span"
                  sx={styles.level}
                >
                  <Box
                    component="i"
                    sx={styles.dot}
                    style={{ background: palette[level.color].main }}
                  />
                  {level.text}
                </Box>
              )}
              {run.percentile == null
                ? 'Percentile unavailable'
                : `${level ? ' · ' : ''}more complex than ${run.percentile}% of runs`}
            </>
          }
        />
        <ConceptTile
          label="Model calls"
          tooltip={`Model calls Complexity counts: embedding and failed calls are left out, those of the agents it called are in. ${INFO_LINES[1].text}.`}
          value={int(run.llm_calls)}
        />
        <ConceptTile
          label="Tool calls"
          tooltip={`Tool calls of this run. ${INFO_LINES[2].text}`}
          value={int(run.tool_calls)}
        />
      </Box>
      <ConceptCard
        title="Breakdown"
        tooltip={INFO_LINES.map(({ term, text }) => `${term}: ${text}.`).join(' ')}
      >
        {values.some(value => value > 0) && (
          <ConceptSplitBar
            values={values}
            parts={parts}
            formatValue={cu}
          />
        )}
        <Typography
          variant="bodySmall"
          sx={styles.note}
        >
          {`Peak prompt ${int(run.peak_input_tokens || 0)} tokens.`}
        </Typography>
      </ConceptCard>
    </>
  );
});
ConceptRunComplexity.displayName = 'ConceptRunComplexity';

/** @type {MuiSx} */
const conceptRunComplexityStyles = () => ({
  level: { display: 'inline-flex', alignItems: 'center', gap: '0.375rem' },
  dot: { width: '0.5rem', height: '0.5rem', borderRadius: '50%', flexShrink: 0 },
  note: ({ palette }) => ({ marginTop: '0.75rem', color: palette.text.metrics || palette.text.disabled }),
});

export default ConceptRunComplexity;
