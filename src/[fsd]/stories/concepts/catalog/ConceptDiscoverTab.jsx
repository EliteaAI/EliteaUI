// The concept's Discover tab, for agents and skills: one list of rows with the sort at its right edge, «Popular tasks»
// over it, «N agents» / «N skills» and «Clear all» with two or more conditions, the filter column, the side card.
// The kind brings what differs: the noun, the icon, the sort orders, «Works with» (agents only),
// the row's numbers and date line, the bookmark's requests, the side card. The data comes from the kind's tab
// (ConceptAgentsTab, ConceptSkillsTab), which keeps dev's one list request, its cache and the quiet refresh.
// Kept as on dev: the server search, «New» by the platform setting, ?agentId= / ?skillId= opening an item, the catalog
// tour (its step 5 opens the first item).
// Replaced: the sections (Trending, categories, Other) by one list of rows with the sort; the card by a row; the
// modal by a side card; the rail by the filter column (ConceptDiscoverFilters); likes by private favorites.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useLocation, useSearchParams } from 'react-router-dom';

import { Box, Skeleton, Typography } from '@mui/material';

import { ELITEA_CATALOG_TOUR_ID, ELITEA_CATALOG_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import { useInteractiveTour } from '@/[fsd]/shared/lib/context';
import { DEFAULT_NEW_ITEM_DAYS, isNewItem } from '@/[fsd]/shared/lib/helpers';
import { Button, Category } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button';
import { useGetPlatformSettingsQuery } from '@/api/platformSettings';

import ConceptDiscoverFilters from './ConceptDiscoverFilters';
import ConceptDiscoverRow from './ConceptDiscoverRow';
import ConceptDiscoverSort from './ConceptDiscoverSort';
import ConceptTaskChips from './ConceptTaskChips';
import {
  CATEGORY_ORDER,
  WORKS_WITH,
  conditionCount,
  filterItems,
  plural,
  similarItems,
  sortItems,
} from './discover.helpers';

const LOADING_ROWS = 8;

const ConceptDiscoverTab = memo(props => {
  const {
    kind,
    items,
    isLoading,
    debouncedQuery,
    query = '',
    onQueryChange,
    onSelectedCategoriesChange,
    showCategoryRail = true,
    initialSort = kind.defaultSort,
    initialItemId = null,
    initialCategories = [],
    initialWorks = [],
    initialTask = null,
    initialRating = null,
  } = props;
  const { data: platformSettings } = useGetPlatformSettingsQuery();
  const newItemDays = platformSettings?.[kind.newItemDaysSetting] ?? DEFAULT_NEW_ITEM_DAYS;
  const [sortKey, setSortKey] = useState(initialSort);
  const [task, setTask] = useState(initialTask);
  const [categories, setCategories] = useState(initialCategories);
  const [works, setWorks] = useState(initialWorks);
  const [selectedId, setSelectedId] = useState(initialItemId);
  const [myRatings, setMyRatings] = useState(initialRating || {});
  const openedByTourRef = useRef(false);
  const tourAutoOpenedRef = useRef(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const tour = useInteractiveTour();

  const byId = useMemo(() => new Map(items.map(item => [String(item.id), item])), [items]);
  const selectedItem = selectedId ? byId.get(String(selectedId)) : null;
  const similar = useMemo(
    () => (selectedItem ? similarItems(selectedItem, items) : []),
    [selectedItem, items],
  );

  // ?agentId= / ?skillId= opens that item in the side card
  useEffect(() => {
    const itemId = searchParams.get(kind.idParam);
    if (!itemId) return;
    const next = new URLSearchParams(searchParams);
    next.delete(kind.idParam);
    setSelectedId(itemId);
    setSearchParams(next, { replace: true, state: location.state });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Consume item links on search changes.
  }, [searchParams]);

  const conditions = { task, works, categories };
  const visible = useMemo(
    () => sortItems(filterItems(items, { task, works, categories }), sortKey, myRatings, kind.noun),
    [items, task, works, categories, sortKey, myRatings, kind.noun],
  );

  // The counts of the column: what each line would show with every other condition kept
  // Every category the list has shown stays in the column, with 0 while a search hides its items (as the prototype's
  // column keeps all of them); the search itself runs on the server, so the items here are already searched
  const seenCategories = useRef(new Set());
  const categoryCounts = useMemo(() => {
    const base = filterItems(items, conditions, { skipCategories: true });
    items.forEach(item => seenCategories.current.add(item.category));
    const present = seenCategories.current;
    const names = [
      ...CATEGORY_ORDER.filter(name => present.has(name)),
      ...[...present].filter(name => !CATEGORY_ORDER.includes(name)).sort(),
    ];
    return {
      all: base.length,
      list: names.map(name => ({ name, count: base.filter(item => item.category === name).length })),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Category counts ignore the selected categories.
  }, [items, task, works]);

  // «Works with» applies only to agents because skills have no services.
  const worksCounts = useMemo(() => {
    if (!kind.hasWorksWith) return null;
    const base = filterItems(items, { task, categories, works: [] });
    return WORKS_WITH.map(name => ({
      name,
      count: base.filter(item => item.works_with?.includes(name)).length,
    }));
  }, [items, task, categories, kind.hasWorksWith]);

  // The same for the tasks: the chips stay while a search narrows the list (the prototype shows them on Discover always)
  const seenTasks = useRef(new Set());
  const tasks = useMemo(() => {
    items.forEach(item => (item.tasks || []).forEach(name => seenTasks.current.add(name)));
    return [...seenTasks.current];
  }, [items]);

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

  const onSelect = useCallback(item => setSelectedId(item.id), []);
  const onClose = useCallback(() => {
    openedByTourRef.current = false;
    setSelectedId(null);
  }, []);
  const onRate = useCallback(
    (agentId, value) => setMyRatings(current => ({ ...current, [agentId]: value })),
    [],
  );

  // The tour's step «using-catalog-entities» opens the first item and closes it after (AgentsTab, DH-010)
  const isStartingConversationStep =
    tour?.tourId === ELITEA_CATALOG_TOUR_ID && tour?.currentStep?.id === 'using-catalog-entities';
  const firstItem = visible[0];
  useEffect(() => {
    if (isStartingConversationStep) {
      if (!tourAutoOpenedRef.current && !selectedId && firstItem) {
        tourAutoOpenedRef.current = true;
        openedByTourRef.current = true;
        setSelectedId(firstItem.id);
      }
      return;
    }
    tourAutoOpenedRef.current = false;
    if (openedByTourRef.current) {
      openedByTourRef.current = false;
      setSelectedId(null);
    }
  }, [firstItem, isStartingConversationStep, selectedId]);

  const styles = conceptDiscoverTabStyles();
  const Panel = kind.Panel;

  return (
    <Box
      data-tour={ELITEA_CATALOG_TOUR_TARGET_IDS.workspace}
      sx={styles.workspace}
      data-testid="concept-discover"
    >
      <Box sx={[styles.listColumn, selectedItem && styles.listColumnBesideCard]}>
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
              <b>{visible.length}</b> {plural(visible.length, kind.noun).replace(/^\d+ /, '')}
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
            options={kind.sortOptions}
            onChange={onSort}
          />
        </Box>
        <Box
          ref={listRef}
          sx={[styles.list, selectedItem && styles.listBesideCard]}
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
              title={`No ${kind.noun}s found`}
              description="Try adjusting your search terms"
            />
          )}
          {!isLoading &&
            visible.map((item, index) => (
              <ConceptDiscoverRow
                key={item.id}
                kind={kind}
                item={item}
                query={debouncedQuery}
                isNew={isNewItem(item.created_at, newItemDays)}
                isSelected={String(item.id) === String(selectedId)}
                showCategory={!categories.length}
                sortKey={sortKey}
                myRating={myRatings[item.id]}
                isFirst={index === 0}
                onSelect={onSelect}
              />
            ))}
        </Box>
      </Box>
      {showCategoryRail && !selectedItem && (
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
      {selectedItem && (
        <Panel
          key={selectedItem.id}
          item={selectedItem}
          similar={similar}
          myRating={myRatings[selectedItem.id]}
          onRate={onRate}
          onSelect={onSelect}
          onClose={onClose}
        />
      )}
    </Box>
  );
});

ConceptDiscoverTab.displayName = 'ConceptDiscoverTab';

/** @type {MuiSx} */
const conceptDiscoverTabStyles = () => ({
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
    // the scroll area reaches into the gaps around the list, so it does not cut the glow of a hovered or open row
    margin: '-0.75rem -0.5rem 0 -1rem',
    padding: '0.75rem 0.5rem 1.5rem 1rem',
  },
  listBesideCard: {
    marginRight: '-1rem',
    paddingRight: '1rem',
  },
  loadingRow: {
    height: '5.75rem',
    flexShrink: 0,
    borderRadius: '0.75rem',
  },
});

export default ConceptDiscoverTab;
