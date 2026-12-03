// A note of the side card: an icon and one sentence on a soft ground («Works with Jira… Connect it in your project»,
// «Calls 2 other agents: …»).
import { memo } from 'react';

import { Box, Typography } from '@mui/material';

const ConceptAgentNote = memo(props => {
  const { icon: Icon, children, testId } = props;
  const styles = conceptAgentNoteStyles();

  return (
    <Box
      sx={styles.note}
      data-testid={testId}
    >
      <Icon sx={styles.icon} />
      <Typography
        variant="bodySmall"
        sx={styles.text}
      >
        {children}
      </Typography>
    </Box>
  );
});

ConceptAgentNote.displayName = 'ConceptAgentNote';

/** @type {MuiSx} */
const conceptAgentNoteStyles = () => ({
  note: ({ palette }) => ({
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.5rem',
    padding: '0.5625rem 0.75rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
  }),
  icon: {
    fontSize: '1rem',
    marginTop: '0.0625rem',
  },
  text: ({ palette }) => ({
    color: palette.text.primary,
    '& b': { color: palette.text.secondary, fontWeight: 600 },
  }),
});

export default ConceptAgentNote;
