import { memo } from 'react';

import { Box, Typography } from '@mui/material';

// The "Version created" text, and why evaluating it did not start when the server refused
const AnalyzeForkCreated = memo(props => {
  const { versionName, refusal } = props;

  const styles = analyzeForkCreatedStyles();

  return (
    <Box sx={styles.root}>
      <Typography variant="bodyMedium">
        {`"${versionName}" is a draft with the accepted edits; the agent keeps its default version. Evaluate it now (a live run) to compare, then make it the default to monitor it.`}
      </Typography>
      {refusal && (
        <Typography
          variant="bodySmall"
          color="error"
          data-testid="analyze-evaluate-refusal"
        >
          {refusal}
        </Typography>
      )}
    </Box>
  );
});

AnalyzeForkCreated.displayName = 'AnalyzeForkCreated';

/** @type {MuiSx} */
const analyzeForkCreatedStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '0.75rem' },
});

export default AnalyzeForkCreated;
