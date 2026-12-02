import { useCallback } from 'react';

import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { NavigationConstants } from '@/[fsd]/shared/lib/constants';
import { NavigationHelpers } from '@/[fsd]/shared/lib/helpers';

const DEFAULT_TAB = 'all';

/** Opens the agent or pipeline editor with the run's conversation restored into it. */
export const useRunRestore = ({ detailRoute }) => {
  const { tab, agentId } = useParams();
  const navigate = useNavigate();
  const { search } = useLocation();

  return useCallback(
    id => {
      const { VERSION_SEARCH_PARAM } = NavigationConstants;
      const params = new URLSearchParams(search);
      const version = params.get(VERSION_SEARCH_PARAM);
      params.delete(VERSION_SEARCH_PARAM);

      const query = params.toString();

      navigate(
        NavigationHelpers.buildRoute(version ? `${detailRoute}/:version` : detailRoute, {
          tab: tab ?? DEFAULT_TAB,
          agentId,
          version,
        }) + (query ? `?${query}` : ''),
        { state: { restoredConversationID: id } },
      );
    },
    [navigate, tab, agentId, detailRoute, search],
  );
};
