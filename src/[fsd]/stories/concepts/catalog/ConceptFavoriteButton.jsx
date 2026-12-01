// The bookmark that puts an agent into the viewer's favorites: the team's like of the catalog (useApplicationLike,
// the same POST / DELETE of social/like), drawn as a bookmark without a number (likes become private
// favorites). The catalog keeps its lists in step through AgentHubContext, as AgentHubLike does.
import { memo, useCallback, useRef } from 'react';

import { CircularProgress } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip';
import { useApplicationLike } from '@/[fsd]/entities/like';
import { AgentHubHelpers } from '@/[fsd]/features/agent-hub/lib/helpers';
import { useAgentHubContext } from '@/[fsd]/shared/lib/context';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button';
import { ContentType, ViewMode } from '@/common/constants';
import BookmarkIcon from '@/components/Icons/BookmarkIcon';

import ConceptBookmarkFilledIcon from './ConceptBookmarkFilledIcon';

const ConceptFavoriteButton = memo(props => {
  const { agent, tourId, testId = 'concept-discover-fav' } = props;
  const { updateApplicationInState } = useAgentHubContext();
  const agentRef = useRef(agent);
  agentRef.current = agent;

  const onSuccess = useCallback(
    (applicationId, nextLiked, likesCount) => {
      const likes = AgentHubHelpers.calculateNewLikesCount(
        likesCount,
        nextLiked,
        agentRef.current?.likes || 0,
      );
      updateApplicationInState?.(applicationId, nextLiked, likes);
    },
    [updateApplicationInState],
  );

  const { isLiked, isLoading, onClick } = useApplicationLike({
    data: agent,
    type: ContentType.ApplicationAll,
    viewMode: ViewMode.Public,
    onSuccess,
  });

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
