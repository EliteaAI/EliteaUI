// The sort of the Discover list, at the list's right edge with no label: the team's «Filter by:» of
// the public lists (SectionPublicFilter.jsx, a SingleSelect) without its label, with the prototype's orders: five for
// agents (SORT_OPTIONS; Most used = runs, then projects), three for skills (SKILL_SORT_OPTIONS). Top rated puts items
// with fewer than three ratings after the rated ones.
import { memo } from 'react';

import { Box, useTheme } from '@mui/material';

import { SingleSelect } from '@/[fsd]/shared/ui/select';

import { SORT_OPTIONS } from './discover.helpers';

const ConceptDiscoverSort = memo(props => {
  const { value, options = SORT_OPTIONS, onChange } = props;
  const theme = useTheme();
  const styles = conceptDiscoverSortStyles();

  return (
    <Box sx={styles.root}>
      <Box sx={styles.select}>
        <SingleSelect
          onValueChange={onChange}
          value={value}
          options={options}
          customSelectedColor={`${theme.palette.text.secondary} !important`}
          customSelectedFontSize="0.875rem"
          sx={styles.selectControl}
          customMenuProps={MENU_AT_RIGHT_EDGE}
          data-testid="concept-discover-sort"
        />
      </Box>
    </Box>
  );
});

ConceptDiscoverSort.displayName = 'ConceptDiscoverSort';

// the control stands at the list's right edge: its menu opens under it, flush with that edge
const MENU_AT_RIGHT_EDGE = {
  anchorOrigin: { vertical: 'bottom', horizontal: 'right' },
  transformOrigin: { vertical: 'top', horizontal: 'right' },
};

// The values of SectionPublicFilter: the select's top margin puts its value on the label's baseline
/** @type {MuiSx} */
const conceptDiscoverSortStyles = () => ({
  root: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginLeft: 'auto',
    flexShrink: 0,
  },
  select: {
    width: 'fit-content',
  },
  selectControl: {
    margin: '0.3125rem 0 0 0 !important',
  },
});

export default ConceptDiscoverSort;
