// One of the side card's «Similar agents»: icon, name, one
// line of description, category and runs; a click opens that agent in the same card.
import { memo, useCallback } from 'react';

import { Box, Typography } from '@mui/material';

import { EntityIcon } from '@/[fsd]/shared/ui/icon';
import { ChatParticipantType, PUBLIC_PROJECT_ID } from '@/common/constants';

import { plural, runsOf } from './discover.helpers';

const ConceptSimilarAgent = memo(props => {
  const { agent, onSelect } = props;
  const styles = conceptSimilarAgentStyles();
  const runs = runsOf(agent);
  const onClick = useCallback(() => onSelect(agent), [agent, onSelect]);

  return (
    <Box
      role="button"
      tabIndex={0}
      sx={styles.item}
      onClick={onClick}
      onKeyDown={event => event.key === 'Enter' && onClick()}
      data-testid="concept-discover-similar"
    >
      <EntityIcon
        icon={agent.icon_meta}
        entityType={ChatParticipantType.Applications}
        projectId={PUBLIC_PROJECT_ID}
        editable={false}
      />
      <Box sx={styles.text}>
        <Typography
          variant="labelMedium"
          sx={styles.name}
        >
          {agent.name}
        </Typography>
        <Typography
          variant="bodySmall"
          sx={styles.line}
        >
          {agent.description}
        </Typography>
        <Typography
          variant="bodySmall"
          sx={styles.line}
        >
          {agent.category} · {runs ? `Run in ${plural(runs, 'chat')}` : 'Not run yet'}
        </Typography>
      </Box>
    </Box>
  );
});

ConceptSimilarAgent.displayName = 'ConceptSimilarAgent';

/** @type {MuiSx} */
const conceptSimilarAgentStyles = () => ({
  item: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.625rem 0.75rem',
    borderRadius: '0.625rem',
    border: `0.0625rem solid ${palette.border.lines}`,
    cursor: 'pointer',
    '&:hover': { borderColor: palette.border.hover },
  }),
  text: {
    flex: 1,
    minWidth: 0,
  },
  name: ({ palette }) => ({
    display: 'block',
    color: palette.text.secondary,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }),
  line: ({ palette }) => ({
    display: 'block',
    color: palette.text.primary,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }),
});

export default ConceptSimilarAgent;
