// What the concept's Agents list says when it is empty, as the team's PrivateAgentsList says it.
import { memo } from 'react';

import { Box } from '@mui/material';

const ConceptEmptyListPlaceHolder = memo(props => {
  const { query } = props;

  if (query) {
    return (
      <Box data-testid="agents-list-empty-state-message">
        Nothing found. <br />
        Create yours now!
      </Box>
    );
  }

  return <Box>You have no agents.</Box>;
});

ConceptEmptyListPlaceHolder.displayName = 'ConceptEmptyListPlaceHolder';

export default ConceptEmptyListPlaceHolder;
