// What the bookmark of the Discover row and side card does for each kind: the team's like of the catalog, the same
// requests and the same keeping of the catalog's lists in step, only drawn as a bookmark (ConceptFavoriteButton).
// Agents: useApplicationLike and AgentHubContext, as AgentHubLike. Skills: the skill like and unlike mutations and
// SkillHubContext, as SkillHubLike (src/[fsd]/features/skill-hub/ui/SkillHubLike.jsx).
import { useCallback, useRef } from 'react';

import { useApplicationLike } from '@/[fsd]/entities/like';
import { AgentHubHelpers } from '@/[fsd]/features/agent-hub/lib/helpers';
import { useLikeSkillMutation, useUnlikeSkillMutation } from '@/[fsd]/features/skill-hub/api';
import { SkillHubHelpers } from '@/[fsd]/features/skill-hub/lib/helpers';
import { useAgentHubContext, useSkillHubContext } from '@/[fsd]/shared/lib/context';
import { ContentType, ViewMode } from '@/common/constants';

export const useAgentFavorite = agent => {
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
  return { isLiked, isLoading, onClick };
};

// SkillHubLike › handleLikeClick: the optimistic update first, reverted when the request fails
export const useSkillFavorite = skill => {
  const { updateSkillInState, addToMyLiked, removeFromMyLiked } = useSkillHubContext();
  const [likeSkill, { isLoading: isLiking }] = useLikeSkillMutation();
  const [unlikeSkill, { isLoading: isUnliking }] = useUnlikeSkillMutation();
  const skillRef = useRef(skill);
  skillRef.current = skill;

  const id = skill?.id;
  const isLiked = !!skill?.is_liked;
  const isLoading = isLiking || isUnliking;

  const applyOptimisticUpdate = useCallback(
    nextLiked => {
      const current = skillRef.current;
      const currentLikes = current?.likes ?? current?.likes_count ?? 0;
      const likes = SkillHubHelpers.calculateNewLikesCount(0, nextLiked, currentLikes);
      updateSkillInState?.(id, { is_liked: nextLiked, likes, likes_count: likes });
      if (nextLiked) addToMyLiked?.({ ...current, is_liked: true, likes, likes_count: likes });
      else removeFromMyLiked?.(id);
    },
    [id, updateSkillInState, addToMyLiked, removeFromMyLiked],
  );

  const onClick = useCallback(
    async event => {
      event?.stopPropagation();
      event?.preventDefault();
      if (!id || isLoading) return;
      const nextLiked = !isLiked;
      applyOptimisticUpdate(nextLiked);
      try {
        if (nextLiked) await likeSkill(id).unwrap();
        else await unlikeSkill(id).unwrap();
      } catch {
        applyOptimisticUpdate(isLiked);
      }
    },
    [id, isLoading, isLiked, applyOptimisticUpdate, likeSkill, unlikeSkill],
  );

  return { isLiked, isLoading, onClick };
};
