// The description in the concept's card of an agent or a skill (ConceptEntityCard), in EntityCard's details slot: three
// lines with an ellipsis, «No description.» when there is none, the same height either way. A click opens the item, as
// the name does.
import { memo, useCallback } from 'react';

import { useNavigate } from 'react-router-dom';

import { Box, Typography } from '@mui/material';

import { useCardLink, useDataViewMode } from '@/[fsd]/shared/lib/hooks';
import HighlightQuery from '@/components/HighlightQuery';

const EMPTY_DESCRIPTION = 'No description.';

const ConceptCardDescription = memo(props => {
  const { data, type, viewMode: pageViewMode } = props;
  const { id, name = '', description } = data;
  const viewMode = useDataViewMode(pageViewMode, data);
  const cardLink = useCardLink({ viewMode, id, type, name });
  const navigate = useNavigate();
  const styles = conceptCardDescriptionStyles();

  const onClick = useCallback(() => {
    if (!cardLink.to.pathname) return;
    navigate(cardLink.to, { replace: cardLink.replace, state: cardLink.state });
  }, [cardLink, navigate]);

  return (
    <Box
      sx={styles.wrapper}
      onClick={onClick}
      data-testid="entity-card-description"
    >
      <Typography
        variant="bodySmall"
        component="div"
        sx={styles.text}
      >
        <HighlightQuery
          color="text.primary"
          text={description || EMPTY_DESCRIPTION}
          variant="bodySmall"
        />
      </Typography>
    </Box>
  );
});

ConceptCardDescription.displayName = 'ConceptCardDescription';

/** @type {MuiSx} */
const conceptCardDescriptionStyles = () => ({
  // width 0 + min-width 100%: the text takes the card's width and never widens it. With 1-3 cards the grid cell is as
  // wide as its content (useCardLayout), and a long description stretched the first card under the filter panel
  wrapper: {
    cursor: 'pointer',
    height: '3.5rem',
    width: 0,
    minWidth: '100%',
  },
  text: {
    overflow: 'hidden',
    display: '-webkit-box',
    WebkitLineClamp: 3,
    WebkitBoxOrient: 'vertical',
    wordBreak: 'break-word',
  },
});

export default ConceptCardDescription;
