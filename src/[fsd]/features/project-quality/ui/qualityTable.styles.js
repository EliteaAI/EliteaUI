// The room between a table's bar (search, filters) and its column headers, one on the three tabs
export const TABLE_BAR_SPACE = '1rem';

// The search over a tab's table: 12rem, 1.5rem high, 0.5rem corners, the switch's ground, 12 px text
/** @type {MuiSx} */
export const qualitySearchSx = ({ palette }) => ({
  width: '12rem',
  maxWidth: '100%',
  height: '1.5rem',
  borderBottom: 'none',
  borderRadius: '0.5rem',
  backgroundColor: palette.components.tabGroupButton.background.default,
  '& .MuiInput-root, & .MuiInput-input': { width: '100%', fontSize: '0.75rem' },
});

// The page frame of a list tab: its cards one under another
/** @type {MuiSx} */
export const qualityTabRootSx = { display: 'flex', flexDirection: 'column', gap: '1rem' };

// The footer's pagination as the other Analytics lists
/** @type {MuiSx} */
export const qualityPaginationSx = ({ palette }) => ({
  color: palette.text.secondary,
  '& .MuiTablePagination-selectIcon': { color: palette.text.secondary },
});
