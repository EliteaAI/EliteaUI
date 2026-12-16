import { useCallback } from 'react';

import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import { getChatParticipantUniqueId } from '@/[fsd]/features/chat/participants/lib/helpers';
import { useLazyGetPublicSkillDetailsQuery } from '@/[fsd]/features/skill-hub/api';
import { SKILL_RUN_START_ERROR, SKILL_START_MODE } from '@/[fsd]/features/skill/lib/constants';
import {
  buildSkillChatConversation,
  buildSkillRunParticipant,
  findSkillParticipant,
  skillStartMode,
} from '@/[fsd]/features/skill/lib/helpers';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { TAG_TYPE_FOLDERS, useConversationCreateMutation } from '@/api';
import { eliteaApi } from '@/api/eliteaApi';
import { PUBLIC_PROJECT_ID } from '@/common/constants';
import { buildErrorMessage } from '@/common/utils';
import useLocalActiveParticipant from '@/hooks/chat/useLocalActiveParticipant';
import RouteDefinitions from '@/routes';

export const useRunCatalogSkill = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const projectId = useSelectedProjectId();
  const { toastError, toastInfo } = useToast();
  const { setLocalActiveParticipant } = useLocalActiveParticipant();
  const [fetchSkillDetails, { isFetching: isLoadingSkill }] = useLazyGetPublicSkillDetailsQuery();
  const [createConversation, { isLoading: isCreatingChat }] = useConversationCreateMutation();

  const runCatalogSkill = useCallback(
    async ({ skill, versionName }) => {
      const details = await fetchSkillDetails({ skillId: skill.id, versionName }, true);
      const versionDetails = details.data?.version_details;
      if (!versionDetails) {
        toastError(buildErrorMessage(details.error) || SKILL_RUN_START_ERROR);
        return false;
      }
      const startMode = skillStartMode(versionDetails);
      if (startMode === SKILL_START_MODE.assistantOnly) {
        toastInfo(
          `${skill.name} is used by assistants and can't be run from Discover. Add it to an agent instead.`,
        );
        return false;
      }
      const participant = buildSkillRunParticipant({
        skillId: skill.id,
        skillName: skill.name,
        projectId: PUBLIC_PROJECT_ID,
        versionId: versionDetails.id,
        iconMeta: skill.icon_meta,
      });
      const result = await createConversation(
        buildSkillChatConversation({ projectId, skillName: skill.name, participant }),
      );
      if (!result.data) {
        toastError(buildErrorMessage(result.error) || SKILL_RUN_START_ERROR);
        return false;
      }
      dispatch(eliteaApi.util.invalidateTags([TAG_TYPE_FOLDERS]));
      const skillParticipant = findSkillParticipant(result.data);
      if (startMode === SKILL_START_MODE.direct && skillParticipant)
        setLocalActiveParticipant(result.data.id, getChatParticipantUniqueId(skillParticipant));
      if (startMode === SKILL_START_MODE.byName)
        toastInfo(`Type ~${skill.name} in your message to start this skill.`);
      navigate(`${RouteDefinitions.Chat}/${result.data.id}`);
      return true;
    },
    [
      createConversation,
      dispatch,
      fetchSkillDetails,
      navigate,
      projectId,
      setLocalActiveParticipant,
      toastError,
      toastInfo,
    ],
  );

  return { runCatalogSkill, isStartingRun: isLoadingSkill || isCreatingChat };
};
