// The bookmark that puts an agent or a skill into the viewer's favorites: the team's like of the catalog (the same
// POST / DELETE of social/like), drawn as a bookmark without a number (likes become private favorites). What a click
// does comes from the kind (discover.favorites.js): useAgentFavorite as AgentHubLike, useSkillFavorite as SkillHubLike.
import { memo } from 'react';

import { CircularProgress } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button';
import BookmarkIcon from '@/components/Icons/BookmarkIcon';

import ConceptBookmarkFilledIcon from './ConceptBookmarkFilledIcon';
import { useAgentFavorite } from './discover.favorites';

const ConceptFavoriteButton = memo(props => {
  const { item, useFavorite = useAgentFavorite, tourId, testId = 'concept-discover-fav' } = props;
  const { isLiked, isLoading, onClick } = useFavorite(item);

  const styles = conceptFavoriteButtonStyles(isLiked);

  return (
    <StyledTooltip
      title={isLiked ? 'Remove from favorites' : 'Add to favorites'}
      placement="top"
    >
      <Button.BaseBtn
        variant={BUTTON_VARIANTS.tertiary}
        aria-label="Favorite"
        aria-pressed={isLiked}
        disabled={isLoading}
        onClick={onClick}
        data-tour={tourId}
        data-testid={testId}
        sx={styles.button}
        startIcon={
          isLoading ? (
            <CircularProgress size={14} />
          ) : isLiked ? (
            <ConceptBookmarkFilledIcon />
          ) : (
            <BookmarkIcon />
          )
        }
      />
    </StyledTooltip>
  );
});

ConceptFavoriteButton.displayName = 'ConceptFavoriteButton';

/** @type {MuiSx} */
const conceptFavoriteButtonStyles = isLiked => ({
  // BaseBtn paints its icon with --btn-icon-fill (shared/ui/button/BaseBtn.jsx); a favorite keeps the accent
  button: ({ palette }) => ({
    flexShrink: 0,
    ...(isLiked && {
      '--btn-icon-fill': palette.icon.accent,
      '&:hover, &:focus-visible': { '--btn-icon-fill': palette.icon.accent },
    }),
  }),
});

export default ConceptFavoriteButton;
