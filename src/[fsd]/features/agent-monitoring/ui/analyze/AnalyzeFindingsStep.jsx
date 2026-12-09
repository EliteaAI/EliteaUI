import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import {
  IMPACT_LABELS,
  coverageLine,
  evidenceVersionLine,
} from '../../lib/helpers/analyzeMonitoring.helpers';
import AnalyzeCitations from './AnalyzeCitations';

// The diagnosis, what it was based on, and the findings ranked by impact
const AnalyzeFindingsStep = memo(props => {
  const { proposal } = props;
  const findings = proposal?.findings ?? [];

  const styles = analyzeFindingsStepStyles();

  return (
    <Box
      sx={styles.root}
      data-testid="analyze-findings-step"
    >
      {proposal?.diagnosis && (
        <Typography
          variant="bodyMedium"
          data-testid="analyze-diagnosis"
        >
          {proposal.diagnosis}
        </Typography>
      )}
      <Typography
        variant="bodySmall"
        color="text.secondary"
        data-testid="analyze-coverage"
      >
        {[evidenceVersionLine(proposal), coverageLine(proposal?.coverage)].filter(Boolean).join(' ')}
      </Typography>
      {findings.map((finding, index) => (
        <Box
          key={`${finding.title}-${index}`}
          sx={styles.card}
          data-testid="analyze-finding"
          data-impact={finding.impact}
        >
          <Box sx={styles.header}>
            <Typography variant="labelMedium">{finding.title}</Typography>
            <Typography
              variant="bodySmall"
              sx={styles.impact(finding.impact)}
            >
              {IMPACT_LABELS[finding.impact] ?? finding.impact}
            </Typography>
          </Box>
          <Typography
            variant="bodySmall"
            color="text.secondary"
          >
            {finding.rationale}
          </Typography>
          <AnalyzeCitations
            applicationId={proposal.application_id}
            refs={finding.cited_turns}
          />
        </Box>
      ))}
      {!findings.length && (
        <Typography
          variant="bodySmall"
          color="text.secondary"
          data-testid="analyze-no-findings"
        >
          No finding is backed by these results.
        </Typography>
      )}
    </Box>
  );
});

AnalyzeFindingsStep.displayName = 'AnalyzeFindingsStep';

/** @type {MuiSx} */
const analyzeFindingsStepStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '0.75rem' },
  card: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    padding: '0.75rem 1rem',
    borderRadius: '0.5rem',
    border: `0.0625rem solid ${palette.border.lines}`,
  }),
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' },
  impact:
    impact =>
    ({ palette }) => ({
      color:
        impact === 'high'
          ? palette.error.main
          : impact === 'medium'
            ? palette.warning.main
            : palette.text.secondary,
      whiteSpace: 'nowrap',
    }),
});

export default AnalyzeFindingsStep;
