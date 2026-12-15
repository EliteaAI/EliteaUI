/** @type {MuiSx} */
export const analyticsListStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 },
  tiles: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: '1rem',
    '@container analytics (max-width: 43rem)': { gridTemplateColumns: '1fr' },
  },
  // As high as the switch beside it, in the card's 12 px
  roleSelect: ({ palette }) => ({
    height: '1.5rem',
    fontSize: '0.75rem',
    '& .MuiSelect-select': { paddingTop: 0, paddingBottom: 0 },
    '& .MuiSelect-icon': { color: palette.icon.default, fill: palette.icon.default },
  }),
});

// The table of a card (a list, a Breakdown, the responses of a chat): fixed columns, a quiet header, pages
export const analyticsTableStyles = (width, padding = '0.625rem 0.5rem') => ({
  container: { overflowX: 'auto', marginTop: '0.75rem' },
  // A header cell of the width its column asks for, in pixels
  columnWidth: columnWidth => (columnWidth ? { width: `${columnWidth / 16}rem` } : undefined),
  table: ({ palette }) => ({
    tableLayout: 'fixed',
    minWidth: `${width / 16}rem`,
    '& .MuiTableCell-root': {
      padding,
      fontSize: '0.75rem',
      color: palette.text.secondary,
      borderColor: palette.border.lines,
      fontVariantNumeric: 'tabular-nums',
    },
    '& .MuiTableHead-root .MuiTableCell-root': {
      color: palette.text.metrics || palette.text.disabled,
      whiteSpace: 'nowrap',
      fontWeight: 500,
    },
    '& .MuiTableSortLabel-root': { flexDirection: 'inherit' },
    '& .MuiTableSortLabel-icon': { width: '0.875rem', margin: 0 },
  }),
  // A row that unfolds under itself (a run in a card), and the unfolded part
  openable: { cursor: 'pointer' },
  box: ({ palette }) => ({
    backgroundColor: palette.background.surface?.secondary || 'transparent',
    padding: '0.75rem 1rem',
  }),
  pagination: ({ palette }) => ({
    color: palette.text.secondary,
    borderTop: `0.0625rem solid ${palette.border.lines}`,
    '& .MuiTablePagination-toolbar': { flexWrap: 'wrap', paddingLeft: 0 },
    '& .MuiTablePagination-selectIcon': { color: palette.icon.default, fill: palette.icon.default },
  }),
  empty: ({ palette }) => ({
    display: 'block',
    padding: '1rem 0',
    color: palette.text.metrics || palette.text.disabled,
  }),
});
