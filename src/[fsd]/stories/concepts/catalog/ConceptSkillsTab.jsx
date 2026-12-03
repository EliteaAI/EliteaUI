// The concept's Skills · Discover tab: dev's data of the team's SkillsTab (src/[fsd]/features/skill-hub/ui/
// SkillsTab.jsx) — the one list request and its cache (useSkillHubData), the quiet refresh, SkillHubContext for the
// likes — shown by the shared Discover tab (ConceptDiscoverTab) as the skill kind, the same list, filter column and
// side card as the agents. Swapped in for the concept stories only (swaps/SkillsTab.swap.jsx).
import { memo, useMemo } from 'react';

import { SkillHubConstants } from '@/[fsd]/features/skill-hub/lib/constants';
import { useCatalogAutoRefresh, useSkillHubData } from '@/[fsd]/features/skill-hub/lib/hooks';
import { SkillHubContext } from '@/[fsd]/shared/lib/context';
import { useDebounceValue } from '@/[fsd]/shared/lib/hooks';

import ConceptDiscoverTab from './ConceptDiscoverTab';
import { oneListOf } from './discover.helpers';
import { SKILL_KIND } from './discover.kinds.constants';

const SPECIAL_BUCKETS = [SkillHubConstants.TRENDING_CATEGORY, SkillHubConstants.MY_LIKED_CATEGORY];
const NO_TAGS = [];

const ConceptSkillsTab = memo(props => {
  const { query = '', initialSkillId = null, ...rest } = props;
  const debouncedQuery = useDebounceValue(query, 300);

  const {
    skillsByTag,
    isFetching,
    isInitialLoading,
    isCacheValid,
    lastRefreshedAt,
    updateSkillInState,
    addToMyLiked,
    removeFromMyLiked,
    refresh,
  } = useSkillHubData(debouncedQuery, NO_TAGS);

  useCatalogAutoRefresh({
    refresh,
    lastRefreshedAt,
    isCacheValid,
    throttleMs: SkillHubConstants.AUTO_REFRESH_THROTTLE_MS,
  });

  const items = useMemo(() => oneListOf(skillsByTag, SPECIAL_BUCKETS), [skillsByTag]);

  const contextValue = useMemo(
    () => ({ updateSkillInState, addToMyLiked, removeFromMyLiked }),
    [updateSkillInState, addToMyLiked, removeFromMyLiked],
  );

  return (
    <SkillHubContext.Provider value={contextValue}>
      <ConceptDiscoverTab
        {...rest}
        query={query}
        debouncedQuery={debouncedQuery}
        kind={SKILL_KIND}
        items={items}
        isLoading={(isInitialLoading || isFetching) && items.length === 0}
        initialItemId={initialSkillId}
      />
    </SkillHubContext.Provider>
  );
});

ConceptSkillsTab.displayName = 'ConceptSkillsTab';

export default ConceptSkillsTab;
