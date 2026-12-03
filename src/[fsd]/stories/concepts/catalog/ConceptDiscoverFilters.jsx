// The Discover filter column, in place of the team's CategoryRail (src/[fsd]/shared/ui/category/CategoryRail.jsx):
// Categories with «All» and the number of agents or skills in each, several at once (as useGroupedCategories, OR);
// for agents Works with, services every picked one must match (AND); skills have no Works with. No Featured group: Trending is a sort now, My Liked is «Favorites first»,
// New is «Newest». Open when Discover opens; the funnel of the search field hides it.
import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { ELITEA_CATALOG_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';

import ConceptFilterRow from './ConceptFilterRow';
import { panelTitleStyle } from './panelStyles';

const slug = value =>
  String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');

const ConceptDiscoverFilters = memo(props => {
  const { categories, allCount, selectedCategories, onToggleCategory, works, selectedWorks, onToggleWork } =
    props;
  const styles = conceptDiscoverFiltersStyles();

  return (
    <Box
      sx={styles.column}
      data-testid="concept-discover-filters"
      data-tour={ELITEA_CATALOG_TOUR_TARGET_IDS.searchAndCategoryFilters}
      data-category-filter-controls
    >
      <Box sx={styles.group}>
        <Typography
          component="div"
          variant="subtitle"
          sx={[panelTitleStyle, styles.title]}
        >
          Categories
        </Typography>
        <ConceptFilterRow
          label="All"
          count={allCount}
          checked={!selectedCategories.length}
          onToggle={() => onToggleCategory(null)}
          testId="concept-discover-category-all"
        />
        {categories.map(({ name, count }) => (
          <ConceptFilterRow
            key={name}
            label={name}
            count={count}
            checked={selectedCategories.includes(name)}
            onToggle={() => onToggleCategory(name)}
            testId={`concept-discover-category-${slug(name)}`}
          />
        ))}
      </Box>
      {works && (
        <Box sx={styles.group}>
          <Typography
            component="div"
            variant="subtitle"
            sx={[panelTitleStyle, styles.title]}
          >
            Works with
          </Typography>
          {works.map(({ name, count }) => (
            <ConceptFilterRow
              key={name}
              label={name}
              count={count}
              checked={selectedWorks.includes(name)}
              onToggle={() => onToggleWork(name)}
              testId={`concept-discover-works-${slug(name)}`}
            />
          ))}
        </Box>
      )}
    </Box>
  );
});

ConceptDiscoverFilters.displayName = 'ConceptDiscoverFilters';

/** @type {MuiSx} */
const conceptDiscoverFiltersStyles = () => ({
  // The rail's width (CategoryRail, 16rem) and its padding, on the page's ground as the concept's Yours panel
  column: {
    width: '16rem',
    flexShrink: 0,
    boxSizing: 'content-box',
    padding: '0 1.5rem 1.5rem 0.5rem',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  group: {
    display: 'flex',
    flexDirection: 'column',
  },
  title: {
    marginBottom: '0.5rem',
    paddingLeft: '0.25rem',
  },
});

export default ConceptDiscoverFilters;
