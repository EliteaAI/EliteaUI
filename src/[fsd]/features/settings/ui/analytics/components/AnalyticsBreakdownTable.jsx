import { Fragment, memo, useCallback, useMemo } from 'react';

import { Box, CircularProgress, TableSortLabel, Typography } from '@mui/material';

import { InfoTooltip } from '@/[fsd]/shared/ui/tooltip';

import {
  analyticsColumnSx,
  analyticsHeaderCellSx,
  analyticsRowMinWidthSx,
  analyticsTableSortLabelSx,
  analyticsTableStyles as styles,
} from './analyticsTable.styles';

const NO_ROWS = [];

const rowKey = (row, index) => row.key ?? index;

const columnSortKey = column => column.sortKey ?? column.key;

// A click or key press on a control inside a row (a link, a menu, a button) belongs to that control, not to the row
const INTERACTIVE_SELECTOR = 'a, button, input, textarea, select, [role="button"], [role="menuitem"]';

const AnalyticsBreakdownTable = memo(props => {
  const {
    title,
    tooltip,
    subtitle,
    columns,
    rows = NO_ROWS,
    emptyText = 'No data',
    testId,
    sortBy,
    sortOrder,
    onSort,
    loading = false,
    footer,
    fullHeight = false,
    titleAction,
    // A row that can open below into more: `renderExpanded(row)` draws what opens, `onRowClick(row)` toggles it,
    // `canOpenRow(row)` says which rows open at all. The row is then a button for the keyboard too.
    renderExpanded,
    onRowClick,
    canOpenRow,
    isRowOpen,
    // The 12 px look of the list tables of the Project Quality page: headers as written, values 12 px
    dense = false,
  } = props;

  const tableStyles = analyticsBreakdownTableStyles();
  const rowMinWidth = useMemo(() => analyticsRowMinWidthSx(columns), [columns]);

  const handleRowClick = useCallback(
    (row, event) => {
      // React events bubble through portals: a click on a menu or dialog that a cell opened is not in the row's own
      // DOM, so it is not a click on the row
      if (!event.currentTarget.contains(event.target)) return;
      // the row is itself a button: only a control inside it keeps its own click
      const control = event.target.closest?.(INTERACTIVE_SELECTOR);
      if (control && control !== event.currentTarget) return;
      onRowClick(row, event);
    },
    [onRowClick],
  );
  const handleRowKeyDown = useCallback(
    (row, event) => {
      if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault();
      onRowClick(row, event);
    },
    [onRowClick],
  );

  return (
    <Box
      sx={styles.chartCard}
      data-testid={testId}
    >
      <Box sx={tableStyles.titleRow}>
        <Typography
          variant="labelMedium"
          sx={[styles.chartTitle, tableStyles.titleText]}
        >
          {title}
        </Typography>
        {tooltip && (
          <InfoTooltip
            infoTooltip={{
              title: tooltip,
              icon: { width: 12, height: 12 },
            }}
          />
        )}
        {titleAction && <Box sx={tableStyles.titleAction}>{titleAction}</Box>}
      </Box>
      {subtitle && (
        <Box sx={styles.subtitleRow}>
          <Typography
            variant="bodySmall"
            sx={styles.chartSubtitle}
          >
            {subtitle}
          </Typography>
        </Box>
      )}
      <Box sx={styles.tableWrapper}>
        <Box sx={[styles.tableHeader, tableStyles.headerGutter, rowMinWidth]}>
          {columns.map(column =>
            onSort && column.sortable !== false ? (
              <Box
                key={column.key}
                sx={[
                  styles.tableCell,
                  analyticsHeaderCellSx,
                  dense && tableStyles.denseHeader,
                  analyticsColumnSx(column),
                ]}
              >
                <TableSortLabel
                  active={sortBy === columnSortKey(column)}
                  direction={sortBy === columnSortKey(column) ? sortOrder : 'desc'}
                  onClick={() => onSort(columnSortKey(column))}
                  sx={analyticsTableSortLabelSx}
                  data-testid={testId ? `${testId}-sort-${column.key}` : undefined}
                >
                  {column.label}
                </TableSortLabel>
              </Box>
            ) : (
              <Typography
                key={column.key}
                sx={[
                  styles.tableCell,
                  analyticsHeaderCellSx,
                  dense && tableStyles.denseHeader,
                  analyticsColumnSx(column),
                ]}
              >
                {column.label}
              </Typography>
            ),
          )}
        </Box>
        <Box sx={[tableStyles.scrollList, fullHeight && tableStyles.fullHeightList, rowMinWidth]}>
          {loading && (
            <Box
              sx={tableStyles.loadingState}
              data-testid={testId ? `${testId}-loading` : undefined}
            >
              <CircularProgress size={24} />
            </Box>
          )}
          {!loading &&
            rows.map((row, index) => {
              const opens = Boolean(onRowClick) && (canOpenRow ? canOpenRow(row) : true);
              const open = opens && Boolean(isRowOpen?.(row));
              return (
                <Fragment key={rowKey(row, index)}>
                  <Box
                    sx={[styles.tableRow, opens && tableStyles.openableRow, open && tableStyles.openRow]}
                    data-testid={testId ? `${testId}-row` : undefined}
                    {...(opens && {
                      role: 'button',
                      tabIndex: 0,
                      'aria-expanded': open,
                      onClick: event => handleRowClick(row, event),
                      onKeyDown: event => handleRowKeyDown(row, event),
                    })}
                  >
                    {columns.map(column => (
                      <Box
                        key={column.key}
                        sx={[
                          styles.tableCellValue,
                          dense && tableStyles.denseValue,
                          analyticsColumnSx(column),
                        ]}
                      >
                        {column.render ? column.render(row) : row[column.key]}
                      </Box>
                    ))}
                  </Box>
                  {open && renderExpanded?.(row)}
                </Fragment>
              );
            })}
          {!loading && !rows.length && (
            <Typography
              variant="bodySmall"
              sx={tableStyles.emptyText}
              data-testid={testId ? `${testId}-empty` : undefined}
            >
              {emptyText}
            </Typography>
          )}
        </Box>
      </Box>
      {footer}
    </Box>
  );
});

AnalyticsBreakdownTable.displayName = 'AnalyticsBreakdownTable';

/** @type {MuiSx} */
const analyticsBreakdownTableStyles = () => ({
  titleRow: { display: 'flex', alignItems: 'center', gap: '0.25rem', marginBottom: '0.25rem' },
  titleText: { marginBottom: 0 },
  titleAction: { marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.75rem' },
  // Both header and list reserve the same scrollbar gutter, so a vertical scrollbar in the list
  // does not narrow the body columns relative to the header (non-overlay scrollbars)
  headerGutter: { overflowY: 'hidden', scrollbarGutter: 'stable' },
  scrollList: { maxHeight: '18.75rem', overflowY: 'auto', overflowX: 'hidden', scrollbarGutter: 'stable' },
  denseHeader: { fontSize: '0.75rem', fontWeight: 500, textTransform: 'none' },
  denseValue: { fontSize: '0.75rem' },
  // a row that opens: the pointer, and a ground while the keyboard is on it
  openableRow: ({ palette }) => ({
    cursor: 'pointer',
    '&:focus-visible': { outline: 'none', backgroundColor: palette.background.interactiveItem.rowHover },
  }),
  // the open row stays lit as the selected one while its band is below it
  openRow: ({ palette }) => ({ backgroundColor: palette.background.interactiveItem.active }),
  // A paginated table shows its whole page and lets the page itself scroll
  fullHeightList: { maxHeight: 'none' },
  emptyText: ({ palette }) => ({
    color: palette.text.metrics || palette.text.disabled,
    padding: '0.5rem 0.75rem',
  }),
  loadingState: { display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '2rem' },
});

export default AnalyticsBreakdownTable;
