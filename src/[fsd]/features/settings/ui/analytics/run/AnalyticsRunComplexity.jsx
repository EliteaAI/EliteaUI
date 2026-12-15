import { memo, useMemo } from 'react';

import { Box, CircularProgress, Typography, useTheme } from '@mui/material';

import { ComplexityConstants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsFormatHelpers, ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';

import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsSplitBar from '../components/AnalyticsSplitBar';
import AnalyticsTile from '../components/AnalyticsTile';
import { analyticsListStyles } from '../lists/analyticsLists.styles';

const { COMPLEXITY_TOOLTIP, DIMENSIONS, INFO_LINES, LABELS, RUN_UNAVAILABLE } = ComplexityConstants;
const { int } = AnalyticsFormatHelpers;

const cu = value => `${ComplexityHelpers.formatCu(value)} CU`;

// Complexity of a run: its score and level, the calls it counts, and what the score is made of
const AnalyticsRunComplexity = memo(props => {
  const { run, meta, loading, error } = props;

  const { palette } = useTheme();
  const styles = analyticsRunComplexityStyles();
  const listStyles = analyticsListStyles();

  const parts = useMemo(
    () =>
      DIMENSIONS.map(({ label }, index) => ({
        label,
        color: ComplexityHelpers.dimensionColor(palette, index),
      })),
    [palette],
  );
  const values = useMemo(() => DIMENSIONS.map(({ key }) => run?.breakdown?.[key] || 0), [run]);

  if (loading && !run)
    return (
      <Box sx={styles.state}>
        <CircularProgress size={32} />
      </Box>
    );

  // A missing or unreadable score is never shown as zero or replaced by the agent's aggregate
  if (!run)
    return (
      <AnalyticsCard testId="run-complexity-unavailable">
        <Typography variant="bodySmall">
          {error ? 'Failed to load complexity data.' : RUN_UNAVAILABLE}
        </Typography>
      </AnalyticsCard>
    );

  const level = LABELS[run.label];

  return (
    <Box
      sx={listStyles.root}
      data-testid="run-complexity"
    >
      <Box sx={listStyles.tiles}>
        <AnalyticsTile
          label="Complexity"
          tooltip={`${COMPLEXITY_TOOLTIP} ${ComplexityHelpers.dataFreshnessNote(meta)}`}
          value={cu(run.cu_total)}
          testId="run-complexity-cu"
          note={
            <>
              {level && (
                <Box
                  component="span"
                  sx={styles.level}
                  data-testid="run-complexity-label"
                >
                  <Box
                    component="span"
                    sx={styles.dot(palette[level.color].main)}
                  />
                  {level.text}
                </Box>
              )}
              <Box
                component="span"
                data-testid="run-complexity-percentile"
              >
                {run.percentile == null
                  ? 'Percentile unavailable'
                  : `${level ? ' · ' : ''}more complex than ${run.percentile}% of runs`}
              </Box>
            </>
          }
        />
        <AnalyticsTile
          label="Model calls"
          tooltip={`Model calls Complexity counts: embedding and failed calls are left out, those of the agents it called are in. ${INFO_LINES[1].text}.`}
          value={int(run.llm_calls)}
          testId="run-complexity-model-calls"
        />
        <AnalyticsTile
          label="Tool calls"
          tooltip={`Tool calls of this run. ${INFO_LINES[2].text}`}
          value={int(run.tool_calls)}
          testId="run-complexity-tool-calls"
        />
      </Box>
      <AnalyticsCard
        title="Breakdown"
        tooltip={INFO_LINES.map(({ term, text }) => `${term}: ${text}.`).join(' ')}
        testId="run-complexity-breakdown"
      >
        {values.some(value => value > 0) && (
          <AnalyticsSplitBar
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
      </AnalyticsCard>
    </Box>
  );
});

AnalyticsRunComplexity.displayName = 'AnalyticsRunComplexity';

/** @type {MuiSx} */
const analyticsRunComplexityStyles = () => ({
  state: { display: 'flex', justifyContent: 'center', padding: '4rem' },
  level: { display: 'inline-flex', alignItems: 'center', gap: '0.375rem' },
  dot: color => ({
    width: '0.5rem',
    height: '0.5rem',
    borderRadius: '50%',
    flexShrink: 0,
    backgroundColor: color,
  }),
  note: ({ palette }) => ({ marginTop: '0.75rem', color: palette.text.metrics || palette.text.disabled }),
});

export default AnalyticsRunComplexity;
