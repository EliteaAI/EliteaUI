// The concept's Agents · Discover tab: dev's data of the team's AgentsTab (src/[fsd]/features/agent-hub/ui/
// AgentsTab.jsx) — the one list request and its cache (useAgentHubData), the quiet refresh, AgentHubContext for the
// likes — shown by the shared Discover tab (ConceptDiscoverTab) as the agent kind. Swapped in for the concept stories
// only (swaps/AgentsTab.swap.jsx).
import { memo, useMemo } from 'react';

import { AgentHubConstants } from '@/[fsd]/features/agent-hub/lib/constants';
import { useAgentHubData, useCatalogAutoRefresh } from '@/[fsd]/features/agent-hub/lib/hooks';
import { AgentHubContext } from '@/[fsd]/shared/lib/context';
import { useDebounceValue } from '@/[fsd]/shared/lib/hooks';

import ConceptDiscoverTab from './ConceptDiscoverTab';
import { oneListOf } from './discover.helpers';
import { AGENT_KIND } from './discover.kinds.constants';

const SPECIAL_BUCKETS = [AgentHubConstants.TRENDING_CATEGORY, AgentHubConstants.MY_LIKED_CATEGORY];

const ConceptAgentsTab = memo(props => {
  const { query = '', initialAgentId = null, ...rest } = props;
  const debouncedQuery = useDebounceValue(query, 300);

  const {
    applicationsByTag,
    isFetching,
    isInitialLoading,
    isCacheValid,
    lastRefreshedAt,
    updateApplicationInState,
    addToMyLiked,
    removeFromMyLiked,
    refresh,
  } = useAgentHubData(debouncedQuery, []);

  useCatalogAutoRefresh({
    refresh,
    lastRefreshedAt,
    isCacheValid,
    throttleMs: AgentHubConstants.AUTO_REFRESH_THROTTLE_MS,
  });

  const items = useMemo(() => oneListOf(applicationsByTag, SPECIAL_BUCKETS), [applicationsByTag]);

  const contextValue = useMemo(
    () => ({ updateApplicationInState, addToMyLiked, removeFromMyLiked }),
    [updateApplicationInState, addToMyLiked, removeFromMyLiked],
  );

  return (
    <AgentHubContext.Provider value={contextValue}>
      <ConceptDiscoverTab
        {...rest}
        query={query}
        debouncedQuery={debouncedQuery}
        kind={AGENT_KIND}
        items={items}
        isLoading={(isInitialLoading || isFetching) && items.length === 0}
        initialItemId={initialAgentId}
      />
    </AgentHubContext.Provider>
  );
});

ConceptAgentsTab.displayName = 'ConceptAgentsTab';

export default ConceptAgentsTab;
