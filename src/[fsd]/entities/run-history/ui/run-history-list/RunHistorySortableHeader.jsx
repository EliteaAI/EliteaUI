import { memo, useCallback } from 'react';

import { Box, Tooltip } from '@mui/material';

import { Text } from '@/[fsd]/shared/ui';
import SortArrows from '@/assets/sort_arrows.svg?react';

const SORT_ARIA_SUFFIX = { asc: ', sorted ascending', desc: ', sorted descending' };
const SORTED_HEADER_TOOLTIP = 'Sorted among loaded runs';

const RunHistorySortableHeader = memo(props => {
  const { headerItems, sortConfig, onSort, gridTemplateColumns } = props;

  const styles = runHistorySortableHeaderStyles(gridTemplateColumns);

  const handleKeyDown = useCallback(
    (event, type) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;

      event.preventDefault();
      onSort(type);
    },
    [onSort],
  );

  return (
    <Box
      data-testid="run-history-header"
      sx={styles.header}
    >
      {headerItems.map((headerItem, index) => {
        const isSortable = headerItem.sortable !== false;
        const isActive = sortConfig.type === headerItem.type;

        return (
          <Tooltip
            key={`header-${index}`}
            title={isSortable && isActive ? SORTED_HEADER_TOOLTIP : ''}
            placement="top"
          >
            <Box
              {...(isSortable && {
                role: 'button',
                tabIndex: 0,
                'aria-label': `Sort by ${headerItem.label}${isActive ? (SORT_ARIA_SUFFIX[sortConfig.direction] ?? '') : ''}`,
                onKeyDown: event => handleKeyDown(event, headerItem.type),
              })}
              onClick={isSortable ? () => onSort(headerItem.type) : undefined}
              sx={[
                styles.sortableHeader(isActive, sortConfig.direction === 'desc'),
                !isSortable && styles.plainHeader,
              ]}
            >
              {isSortable && <SortArrows />}
              <Text.EllipsisTypography
                variant="labelMedium"
                color="text.secondary"
                sx={styles.label}
              >
                {headerItem.label}
              </Text.EllipsisTypography>
            </Box>
          </Tooltip>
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
  label: {
    minWidth: 0,
    flex: '1 1 auto',
  },
  sortableHeader: (isActive, isDescending) => ({
    opacity: isActive ? 1 : 0.7,

    '&:focus-visible': ({ palette }) => ({
      outline: `0.125rem solid ${palette.primary.main}`,
      outlineOffset: '-0.125rem',
      borderRadius: '0.25rem',
    }),

    '& svg': {
      transform: isActive && isDescending ? 'rotate(180deg)' : 'rotate(0deg)',
      transition: 'transform 0.2s ease',
    },
  }),
  // No sort, so no pointer cursor
  plainHeader: {
    // '&&' beats the header's `div` rule, which sets the pointer on every cell
    '&&': { cursor: 'default' },
  },
});

export default RunHistorySortableHeader;
