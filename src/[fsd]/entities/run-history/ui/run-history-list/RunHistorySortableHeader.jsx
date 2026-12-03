import { memo } from 'react';

import { Box } from '@mui/material';

import RunHistorySortableHeaderCell from './RunHistorySortableHeaderCell';

const RunHistorySortableHeader = memo(props => {
  const { headerItems, sortConfig, onSort, gridTemplateColumns } = props;

  const styles = runHistorySortableHeaderStyles(gridTemplateColumns);

  return (
    <Box
      data-testid="run-history-header"
      sx={styles.header}
    >
      {headerItems.map((headerItem, index) => {
        const isSortable = headerItem.sortable !== false;

        return (
          <RunHistorySortableHeaderCell
            key={`header-${index}`}
            label={headerItem.label}
            isSortable={isSortable}
            isSorted={isSortable && sortConfig.type === headerItem.type}
            direction={sortConfig.direction}
            onSort={() => onSort(headerItem.type)}
          />
        );
      })}
    </Box>
  );
});

RunHistorySortableHeader.displayName = 'RunHistorySortableHeader';

/** @type {MuiSx} */
const runHistorySortableHeaderStyles = gridTemplateColumns => ({
  header: ({ palette }) => ({
    position: 'sticky',
    top: 0,
    zIndex: 1,
    display: 'grid',
    gridTemplateColumns: gridTemplateColumns || '1fr 1fr',
    alignItems: 'center',
    width: '100%',
    backgroundColor: palette.background.surface.interactive.default,
    border: '0.0625rem solid ' + palette.border.lines,
    // 1 px border + 15 px padding = the 16 px row padding, so header and value columns start at the same x
    padding: '0 0.9375rem',
    boxSizing: 'border-box',
    borderRadius: '0.5rem',
    marginBottom: '.5rem',

    div: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'flex-start',
      gap: '0.5rem',
      cursor: 'pointer',
      margin: '.375rem 0rem',
      padding: '0 1rem',
      // Lets the label shrink and show its ellipsis
      minWidth: 0,
      overflow: 'hidden',
      borderRight: '.0625rem solid ' + palette.divider,

      span: {
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
      },
      '& > div': {
        display: 'block',
        flex: '1 1 0',
        minWidth: 0,
        maxWidth: '100%',
      },

      ':last-of-type': { borderRight: 'none' },
    },
  }),
});

export default RunHistorySortableHeader;
