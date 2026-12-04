import { useCallback } from 'react';

import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { SKILL_RUN_SEARCH_PARAMS } from '@/[fsd]/features/skill/lib/constants';
import { NavigationHelpers } from '@/[fsd]/shared/lib/helpers';
import { SearchParams, SkillsTabs } from '@/common/constants';
import RouteDefinitions from '@/routes';

const SKILL_EVENT_LABEL = 'Chat';

/** What a skill's run can do from the list and from its own page: label it, restore it. */
export const useSkillRunActions = ({ skillId, isCatalogSkill }) => {
  const { tab = SkillsTabs[0] } = useParams();
  const navigate = useNavigate();
  const { search } = useLocation();

  const decorateRow = useCallback(row => ({ ...row, event_label: SKILL_EVENT_LABEL }), []);

  const openInChat = useCallback(
    conversationId => navigate(`${RouteDefinitions.Chat}/${conversationId}`),
    [navigate],
  );

  const restoreIntoRunPanel = useCallback(
    conversationId => {
      const returnParams = new URLSearchParams(search);
      returnParams.delete(SKILL_RUN_SEARCH_PARAMS.run);
      returnParams.delete(SearchParams.HistoryRunId);
      const query = returnParams.toString();
      navigate(
        `${NavigationHelpers.buildRoute(RouteDefinitions.SkillsDetail, { tab, skillId })}${query ? `?${query}` : ''}`,
        { state: { restoredConversationID: conversationId } },
      );
    },
    [navigate, search, skillId, tab],
  );

  const restoreConversation = useCallback(
    (conversationId, isChatRun) =>
      isCatalogSkill || isChatRun ? openInChat(conversationId) : restoreIntoRunPanel(conversationId),
    [isCatalogSkill, openInChat, restoreIntoRunPanel],
  );

  return { decorateRow, restoreConversation };
};
