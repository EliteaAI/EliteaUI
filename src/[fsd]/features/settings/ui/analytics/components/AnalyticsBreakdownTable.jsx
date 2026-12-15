import { memo, useMemo } from 'react';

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
  } = props;

  const tableStyles = analyticsBreakdownTableStyles();
  const rowMinWidth = useMemo(() => analyticsRowMinWidthSx(columns), [columns]);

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
                sx={[styles.tableCell, analyticsHeaderCellSx, analyticsColumnSx(column)]}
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
                sx={[styles.tableCell, analyticsHeaderCellSx, analyticsColumnSx(column)]}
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
            rows.map((row, index) => (
              <Box
                key={rowKey(row, index)}
                sx={styles.tableRow}
                data-testid={testId ? `${testId}-row` : undefined}
              >
                {columns.map(column => (
                  <Box
                    key={column.key}
                    sx={[styles.tableCellValue, analyticsColumnSx(column)]}
                  >
                    {column.render ? column.render(row) : row[column.key]}
                  </Box>
                ))}
              </Box>
            ))}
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
  // A paginated table shows its whole page and lets the page itself scroll
  fullHeightList: { maxHeight: 'none' },
  emptyText: ({ palette }) => ({
    color: palette.text.metrics || palette.text.disabled,
    padding: '0.5rem 0.75rem',
  }),
  loadingState: { display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '2rem' },
});

export default AnalyticsBreakdownTable;
