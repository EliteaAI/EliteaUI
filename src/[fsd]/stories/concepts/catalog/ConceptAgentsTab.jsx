// The concept's Agents · Discover tab. A copy of src/[fsd]/features/agent-hub/ui/AgentsTab.jsx (the team's AgentsTab)
// with the concept's list. Swapped in for the concept stories only (swaps/AgentsTab.swap.jsx).
// Kept as on dev: the one list request and its cache (useAgentHubData), the server search, the quiet refresh, «New» by
// the platform setting, ?agentId= opening an agent, the catalog tour (its step 5 opens the first agent).
// Replaced: the sections (Trending, categories, Other) by one list of rows with «Sort by:»; the card by a row; the
// modal by a side card (ConceptAgentPanel); the rail by the filter column (ConceptDiscoverFilters); likes by private
// favorites. New: «Popular tasks», «N agents», «Clear all» with two or more conditions.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useLocation, useSearchParams } from 'react-router-dom';

import { Box, Skeleton, Typography } from '@mui/material';

import { AgentHubConstants } from '@/[fsd]/features/agent-hub/lib/constants';
import { useAgentHubData, useCatalogAutoRefresh } from '@/[fsd]/features/agent-hub/lib/hooks';
import { ELITEA_CATALOG_TOUR_ID, ELITEA_CATALOG_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import { AgentHubContext, useInteractiveTour } from '@/[fsd]/shared/lib/context';
import { DEFAULT_NEW_ITEM_DAYS, isNewItem } from '@/[fsd]/shared/lib/helpers';
import { useDebounceValue } from '@/[fsd]/shared/lib/hooks';
import { Button, Category } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button';
import { useGetPlatformSettingsQuery } from '@/api/platformSettings';

import ConceptAgentPanel from './ConceptAgentPanel';
import ConceptAgentRow from './ConceptAgentRow';
import ConceptDiscoverFilters from './ConceptDiscoverFilters';
import ConceptDiscoverSort from './ConceptDiscoverSort';
import ConceptTaskChips from './ConceptTaskChips';
import {
  CATEGORY_ORDER,
  SORT_KEYS,
  WORKS_WITH,
  conditionCount,
  filterAgents,
  plural,
  similarAgents,
  sortAgents,
} from './discover.helpers';

const LOADING_ROWS = 8;
const SPECIAL_BUCKETS = [AgentHubConstants.TRENDING_CATEGORY, AgentHubConstants.MY_LIKED_CATEGORY];

const ConceptAgentsTab = memo(props => {
  const {
    query = '',
    onQueryChange,
    onSelectedCategoriesChange,
    showCategoryRail = true,
    initialSort = SORT_KEYS.used,
    initialAgentId = null,
    initialCategories = [],
    initialWorks = [],
    initialTask = null,
    initialRating = null,
  } = props;
  const debouncedQuery = useDebounceValue(query, 300);
  const { data: platformSettings } = useGetPlatformSettingsQuery();
  const newItemDays = platformSettings?.agent_catalog_new_item_days ?? DEFAULT_NEW_ITEM_DAYS;
  const [sortKey, setSortKey] = useState(initialSort);
  const [task, setTask] = useState(initialTask);
  const [categories, setCategories] = useState(initialCategories);
  const [works, setWorks] = useState(initialWorks);
  const [selectedId, setSelectedId] = useState(initialAgentId);
  const [myRatings, setMyRatings] = useState(initialRating || {});
  const openedByTourRef = useRef(false);
  const tourAutoOpenedRef = useRef(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const tour = useInteractiveTour();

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

  // One list: every agent once, its category the bucket the page sorted it into (the first category tag, else Other)
  const agents = useMemo(() => {
    const seen = new Map();
    Object.entries(applicationsByTag || {}).forEach(([bucket, rows]) => {
      if (SPECIAL_BUCKETS.includes(bucket)) return;
      (rows || []).forEach(row => {
        if (!seen.has(row.id)) seen.set(row.id, { ...row, category: bucket });
      });
    });
    return [...seen.values()];
  }, [applicationsByTag]);

  const byId = useMemo(() => new Map(agents.map(agent => [String(agent.id), agent])), [agents]);
  const selectedAgent = selectedId ? byId.get(String(selectedId)) : null;
  const similar = useMemo(
    () => (selectedAgent ? similarAgents(selectedAgent, agents) : []),
    [selectedAgent, agents],
  );

  // ?agentId= opens that agent (AgentsTab, DH-006), now in the side card
  useEffect(() => {
    const agentId = searchParams.get(AgentHubConstants.AGENT_ID);
    if (!agentId) return;
    const next = new URLSearchParams(searchParams);
    next.delete(AgentHubConstants.AGENT_ID);
    setSelectedId(agentId);
    setSearchParams(next, { replace: true, state: location.state });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const conditions = { task, works, categories };
  const visible = useMemo(
    () => sortAgents(filterAgents(agents, { task, works, categories }), sortKey, myRatings),
    [agents, task, works, categories, sortKey, myRatings],
  );

  // The counts of the column: what each line would show with every other condition kept
  // Every category the list has shown stays in the column, with 0 while a search hides its agents (as the prototype's
  // column keeps all of them); the search itself runs on the server, so the agents here are already searched
  const seenCategories = useRef(new Set());
  const categoryCounts = useMemo(() => {
    const base = filterAgents(agents, conditions, { skipCategories: true });
    agents.forEach(agent => seenCategories.current.add(agent.category));
    const present = seenCategories.current;
    const names = [
      ...CATEGORY_ORDER.filter(name => present.has(name)),
      ...[...present].filter(name => !CATEGORY_ORDER.includes(name)).sort(),
    ];
    return {
      all: base.length,
      list: names.map(name => ({ name, count: base.filter(agent => agent.category === name).length })),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agents, task, works]);

  const worksCounts = useMemo(() => {
    const base = filterAgents(agents, { task, categories, works: [] });
    return WORKS_WITH.map(name => ({
      name,
      count: base.filter(agent => agent.works_with?.includes(name)).length,
    }));
  }, [agents, task, categories]);

  // The same for the tasks: the chips stay while a search narrows the list (the prototype shows them on Discover always)
  const seenTasks = useRef(new Set());
  const tasks = useMemo(() => {
    agents.forEach(agent => (agent.tasks || []).forEach(name => seenTasks.current.add(name)));
    return [...seenTasks.current];
  }, [agents]);

  const filterCount = categories.length + works.length;
  useEffect(() => {
    onSelectedCategoriesChange?.(filterCount);
  }, [filterCount, onSelectedCategoriesChange]);

  const canClearAll = conditionCount({ query, ...conditions }) >= 2;

  const onToggleCategory = useCallback(name => {
    setCategories(current =>
      name === null ? [] : current.includes(name) ? current.filter(c => c !== name) : [...current, name],
    );
  }, []);
  const onToggleWork = useCallback(name => {
    setWorks(current => (current.includes(name) ? current.filter(w => w !== name) : [...current, name]));
  }, []);
  const onToggleTask = useCallback(name => setTask(current => (current === name ? null : name)), []);
  const onClearAll = useCallback(() => {
    onQueryChange?.('');
    setTask(null);
    setCategories([]);
    setWorks([]);
  }, [onQueryChange]);

  const listRef = useRef(null);
  const onSort = useCallback(value => {
    setSortKey(value);
    if (listRef.current) listRef.current.scrollTop = 0;
  }, []);

  const onSelect = useCallback(agent => setSelectedId(agent.id), []);
  const onClose = useCallback(() => {
    openedByTourRef.current = false;
    setSelectedId(null);
  }, []);
  const onRate = useCallback(
    (agentId, value) => setMyRatings(current => ({ ...current, [agentId]: value })),
    [],
  );

  // The tour's step «using-catalog-entities» opens the first agent and closes it after (AgentsTab, DH-010)
  const isStartingConversationStep =
    tour?.tourId === ELITEA_CATALOG_TOUR_ID && tour?.currentStep?.id === 'using-catalog-entities';
  const firstAgent = visible[0];
  useEffect(() => {
    if (isStartingConversationStep) {
      if (!tourAutoOpenedRef.current && !selectedId && firstAgent) {
        tourAutoOpenedRef.current = true;
        openedByTourRef.current = true;
        setSelectedId(firstAgent.id);
      }
      return;
    }
    tourAutoOpenedRef.current = false;
    if (openedByTourRef.current) {
      openedByTourRef.current = false;
      setSelectedId(null);
    }
  }, [firstAgent, isStartingConversationStep, selectedId]);

  const contextValue = useMemo(
    () => ({ updateApplicationInState, addToMyLiked, removeFromMyLiked }),
    [updateApplicationInState, addToMyLiked, removeFromMyLiked],
  );

  const isLoading = (isInitialLoading || isFetching) && agents.length === 0;
  const styles = conceptAgentsTabStyles();

  return (
    <AgentHubContext.Provider value={contextValue}>
      <Box
        data-tour={ELITEA_CATALOG_TOUR_TARGET_IDS.workspace}
        sx={styles.workspace}
        data-testid="concept-discover"
      >
        <Box sx={[styles.listColumn, selectedAgent && styles.listColumnBesideCard]}>
          {tasks.length > 0 && (
            <ConceptTaskChips
              tasks={tasks}
              selected={task}
              onToggle={onToggleTask}
            />
          )}
          <Box sx={styles.listHead}>
            <Box sx={styles.count}>
              <Typography
                variant="bodyMedium"
                sx={styles.countText}
                data-testid="concept-discover-count"
              >
                <b>{visible.length}</b> {plural(visible.length, 'agent').replace(/^\d+ /, '')}
                {task ? ` for “${task}”` : ''}
              </Typography>
              {canClearAll && (
                <Button.BaseBtn
                  variant={BUTTON_VARIANTS.auxiliary}
                  onClick={onClearAll}
                  data-testid="concept-discover-clear-all"
                >
                  <Typography variant="labelSmall">Clear all</Typography>
                </Button.BaseBtn>
              )}
            </Box>
            <ConceptDiscoverSort
              value={sortKey}
              onChange={onSort}
            />
          </Box>
          <Box
            ref={listRef}
            sx={styles.list}
            data-testid="concept-discover-list"
          >
            {isLoading &&
              Array.from({ length: LOADING_ROWS }).map((_, index) => (
                <Skeleton
                  key={index}
                  animation="wave"
                  variant="rectangular"
                  sx={styles.loadingRow}
                />
              ))}
            {!isLoading && visible.length === 0 && (
              <Category.NoResultsMessage
                title="No agents found"
                description="Try adjusting your search terms"
              />
            )}
            {!isLoading &&
              visible.map((agent, index) => (
                <ConceptAgentRow
                  key={agent.id}
                  agent={agent}
                  query={debouncedQuery}
                  isNew={isNewItem(agent.created_at, newItemDays)}
                  isSelected={String(agent.id) === String(selectedId)}
                  showCategory={!categories.length}
                  sortKey={sortKey}
                  myRating={myRatings[agent.id]}
                  isFirst={index === 0}
                  onSelect={onSelect}
                />
              ))}
          </Box>
        </Box>
        {showCategoryRail && !selectedAgent && (
          <ConceptDiscoverFilters
            categories={categoryCounts.list}
            allCount={categoryCounts.all}
            selectedCategories={categories}
            onToggleCategory={onToggleCategory}
            works={worksCounts}
            selectedWorks={works}
            onToggleWork={onToggleWork}
          />
        )}
        {selectedAgent && (
          <ConceptAgentPanel
            key={selectedAgent.id}
            agent={selectedAgent}
            similar={similar}
            myRating={myRatings[selectedAgent.id]}
            onRate={onRate}
            onSelect={onSelect}
            onClose={onClose}
          />
        )}
      </Box>
    </AgentHubContext.Provider>
  );
});

ConceptAgentsTab.displayName = 'ConceptAgentsTab';

/** @type {MuiSx} */
const conceptAgentsTabStyles = () => ({
  // no ground of its own: the page's ground (the story frame, as root.jsx on dev) shows through, as on Yours and Team
  workspace: {
    display: 'flex',
    height: '100%',
    boxSizing: 'border-box',
  },
  // As the concept's Yours and Team page: the list starts level with the filter column's first title and ends 16 px
  // before its check boxes (here 0.5rem plus the column's own 0.5rem left padding)
  listColumn: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    padding: '0 0.5rem 0 1.5rem',
  },
  // the side card has no padding of its own: the list keeps 1.5rem before it
  listColumnBesideCard: {
    paddingRight: '1.5rem',
  },
  listHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
    minHeight: '2rem',
  },
  count: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  countText: ({ palette }) => ({
    color: palette.text.primary,
    '& b': { color: palette.text.secondary, fontWeight: 600 },
  }),
  list: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    paddingBottom: '1.5rem',
  },
  loadingRow: {
    height: '5.75rem',
    flexShrink: 0,
    borderRadius: '0.75rem',
  },
});

export default ConceptAgentsTab;
