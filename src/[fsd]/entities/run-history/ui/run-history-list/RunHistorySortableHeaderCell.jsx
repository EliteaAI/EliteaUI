import { memo } from 'react';

import { Box, Tooltip, Typography } from '@mui/material';

import { useCheckViewScrollHorizontally } from '@/[fsd]/shared/lib/hooks';
import SortArrows from '@/assets/sort_arrows.svg?react';

const SORT_ARIA_SUFFIX = { asc: ', sorted ascending', desc: ', sorted descending' };
const SORTED_HEADER_TOOLTIP = 'Sorted among loaded runs';

// One tooltip per header cell: the full label when it is cut, and the sort note when the column is sorted.
// `describeChild` keeps the cell's own accessible name and gives the tooltip as its description.
const RunHistorySortableHeaderCell = memo(props => {
  const { label, isSortable = true, isSorted = false, direction = 'asc', onSort } = props;

  const { isScrollable, viewRef } = useCheckViewScrollHorizontally();
  const styles = runHistorySortableHeaderCellStyles(isSorted, direction === 'desc');

  const tooltipLines = [isScrollable ? label : null, isSorted ? SORTED_HEADER_TOOLTIP : null].filter(Boolean);

  const handleKeyDown = event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;

    event.preventDefault();
    onSort();
  };

  return (
    <Tooltip
      describeChild
      placement="top"
      title={
        tooltipLines.length ? (
          <>
            {tooltipLines.map(line => (
              <Box key={line}>{line}</Box>
            ))}
          </>
        ) : (
          ''
        )
      }
    >
      <Box
        {...(isSortable && {
          role: 'button',
          tabIndex: 0,
          'aria-label': `Sort by ${label}${isSorted ? (SORT_ARIA_SUFFIX[direction] ?? '') : ''}`,
          onKeyDown: handleKeyDown,
        })}
        onClick={isSortable ? onSort : undefined}
        sx={[styles.cell, !isSortable && styles.plain]}
      >
        {isSortable && <SortArrows />}
        <Typography
          ref={viewRef}
          component="div"
          variant="labelMedium"
          color="text.secondary"
          sx={styles.label}
        >
          {label}
        </Typography>
      </Box>
    </Tooltip>
  );
});

RunHistorySortableHeaderCell.displayName = 'RunHistorySortableHeaderCell';

/** @type {MuiSx} */
const runHistorySortableHeaderCellStyles = (isSorted, isDescending) => ({
  cell: {
    opacity: isSorted ? 1 : 0.7,

    '&:focus-visible': ({ palette }) => ({
      outline: `0.125rem solid ${palette.primary.main}`,
      outlineOffset: '-0.125rem',
      borderRadius: '0.25rem',
    }),

    '& svg': {
      transform: isSorted && isDescending ? 'rotate(180deg)' : 'rotate(0deg)',
      transition: 'transform 0.2s ease',
    },
  },
  // No sort, so no pointer cursor
  plain: {
    // '&&' beats the header's `div` rule, which sets the pointer on every cell
    '&&': { cursor: 'default' },
  },
  label: {
    minWidth: 0,
    flex: '1 1 auto',
    width: '100%',
    // The cell's own gap separates the label from the sort arrow
    marginRight: 0,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
});

export default RunHistorySortableHeaderCell;
