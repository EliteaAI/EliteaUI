// The concept's agent card: the team's EntityCard as is, with the agent's description under the name in its details
// slot (cardDetails). Two lines with an ellipsis; an agent without a description says so and keeps the same height, so
// every card in the grid is one size. The description opens the agent, as the name above it does.
import { memo } from 'react';

import { Box } from '@mui/material';

import { EntityCard } from '@/[fsd]/widgets/entity-card';

import ConceptCardDescription from './ConceptCardDescription';

const ConceptAgentCard = memo(props => {
  const { data, viewMode, type } = props;
  const styles = conceptAgentCardStyles();
  return (
    <Box sx={styles.card}>
      <EntityCard
        {...props}
        cardDetails={
          <ConceptCardDescription
            data={data}
            type={type}
            viewMode={viewMode}
          />
        }
      />
    </Box>
  );
});

ConceptAgentCard.displayName = 'ConceptAgentCard';

/** @type {MuiSx} */
const conceptAgentCardStyles = () => ({
  // EntityCard with details is display:block, so its card's side margin (1.375rem) applies and put the icon 42px from
  // the cell's edge; dev's card (inline) has it at 20px. The cell's own width and padding stay the team's.
  card: {
    width: '100%',
    height: '100%',
    '& .MuiCard-root': { marginLeft: 0, marginRight: 0 },
  },
});

export default ConceptAgentCard;
