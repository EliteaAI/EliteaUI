// The concept's card of an agent or a skill in a project list (Yours and Team): one component for both, so the two
// lists stay identical. It is the team's EntityCard with three changes, made through a patched copy of the card that
// only this file imports (CONCEPT_PATCHES in .storybook/main.js):
// - the description under the name in its details slot (cardDetails), three lines, the same height either way;
// - Published leaves the top right corner for the author row, right after the photos, where dev puts Forked; the
//   Forked icon leaves the card (the item's page shows where it was forked from);
// - the top right corner takes what the list hands in topRight (a skill: the agents that use it).
import { memo } from 'react';

import { Box } from '@mui/material';

import EntityCard from '@/[fsd]/widgets/entity-card/ui/EntityCard';

import ConceptCardDescription from './ConceptCardDescription';

const ConceptEntityCard = memo(props => {
  const { data, viewMode, type, topRight } = props;
  const styles = conceptEntityCardStyles();
  return (
    <Box sx={styles.card}>
      <EntityCard
        {...props}
        conceptTopRight={topRight}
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

ConceptEntityCard.displayName = 'ConceptEntityCard';

/** @type {MuiSx} */
const conceptEntityCardStyles = () => ({
  // EntityCard with details is display:block, so its card's side margin (1.375rem) applies and put the icon 42px from
  // the cell's edge; dev's card (inline) has it at 20px. The cell's own width and padding stay the team's.
  card: {
    width: '100%',
    height: '100%',
    '& .MuiCard-root': { marginLeft: 0, marginRight: 0 },
  },
});

export default ConceptEntityCard;
