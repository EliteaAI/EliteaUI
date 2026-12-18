import { memo } from 'react';

import { Alert, Box } from '@mui/material';

const PipelineDraftWarnings = memo(props => {
  const { draftData } = props;

  const warnings = draftData?.validation_result?.warnings ?? [];
  if (warnings.length === 0) return null;

  const styles = pipelineDraftWarningsStyles();

  return (
    <Alert
      severity="warning"
      sx={styles.banner}
    >
      {warnings.map((w, i) => (
        <Box
          key={i}
          component="span"
          sx={styles.item}
        >
          {w.node_id ? `[${w.node_id}] ` : ''}
          {w.message}
        </Box>
      ))}
    </Alert>
  );
});

PipelineDraftWarnings.displayName = 'PipelineDraftWarnings';

/** @type {MuiSx} */
const pipelineDraftWarningsStyles = () => ({
  banner: {
    mx: '1.5rem',
    mt: '0.5rem',
    flexShrink: 0,
  },
  item: {
    display: 'block',
    fontSize: '0.8125rem',
  },
});

export default PipelineDraftWarnings;
