import { memo } from 'react';

import { Box, Chip } from '@mui/material';

import { AppLink } from '@/[fsd]/shared/ui';

import { citationLabel, citationUrl } from '../../lib/helpers/analyzeMonitoring.helpers';

// The turns an item cites, each opening its run (private-chat text is redacted there as usual)
const AnalyzeCitations = memo(props => {
  const { applicationId, refs = [] } = props;

  const styles = analyzeCitationsStyles();

  if (!refs.length) return null;

  return (
    <Box sx={styles.root}>
      {refs.map(ref => (
        <Chip
          key={`${ref.run_id}-${ref.case_id}`}
          component={AppLink}
          to={citationUrl(applicationId, ref)}
          clickable
          size="small"
          variant="outlined"
          label={citationLabel(ref)}
          data-testid="analyze-citation"
          data-run-id={ref.run_id}
          data-case-id={ref.case_id}
        />
      ))}
    </Box>
  );
});

AnalyzeCitations.displayName = 'AnalyzeCitations';

/** @type {MuiSx} */
const analyzeCitationsStyles = () => ({
  root: { display: 'flex', flexWrap: 'wrap', gap: '0.375rem' },
});

export default AnalyzeCitations;
