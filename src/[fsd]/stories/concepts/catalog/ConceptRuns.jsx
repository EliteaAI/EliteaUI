// How often the agent is run: the play icon in a ring and «326», «Run in 326 chats» in the tooltip, «Not run yet» at
// zero. The number is dev's own (meta.adoption.conversation_count of the list row).
import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip';

import ConceptRunsIcon from './ConceptRunsIcon';
import { plural } from './discover.helpers';

const ConceptRuns = memo(props => {
  const { runs = 0 } = props;
  const styles = conceptRunsStyles(Boolean(runs));

  return (
    <StyledTooltip
      title={runs ? `Run in ${plural(runs, 'chat')}` : 'Not run yet'}
      placement="top"
    >
      <Box
        sx={styles.root}
        data-testid="concept-discover-runs"
      >
        <ConceptRunsIcon sx={styles.icon} />
        <Typography
          variant="labelSmall"
          sx={styles.value}
        >
          {runs}
        </Typography>
      </Box>
    </StyledTooltip>
  );
});

ConceptRuns.displayName = 'ConceptRuns';

/** @type {MuiSx} */
const conceptRunsStyles = hasRuns => ({
  root: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
  },
  icon: {
    fontSize: '0.875rem',
  },
  value: ({ palette }) => ({
    color: hasRuns ? palette.text.secondary : palette.text.primary,
  }),
});

export default ConceptRuns;
