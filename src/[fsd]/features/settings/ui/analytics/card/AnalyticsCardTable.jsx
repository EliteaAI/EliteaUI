import { Fragment, memo, useCallback, useMemo, useState } from 'react';

import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
} from '@mui/material';

import { analyticsTableStyles } from '../lists/analyticsLists.styles';
import AnalyticsCardCell from './AnalyticsCardCell';

// A Breakdown table has ten rows a page; the responses 10, 20 or 50
const CUT_SIZE = 10;
const RUN_SIZES = [10, 20, 50];
const DEFAULT_RUN_SIZE = 20;

const compareValues = (a, b) => (typeof a === 'string' ? String(b).localeCompare(a) : (b || 0) - (a || 0));

// A table inside a card, sorted by a header. The first number column leads unless `defaultSort` says otherwise.
// `open` unfolds a row under itself: `{ id, isOpen(row), canOpen(row), onToggle(row), render(row) }`.
const AnalyticsCardTable = memo(props => {
  const {
    rows,
    columns,
    label,
    defaultSort,
    isAscending = false,
    isPaged = false,
    getHref,
    testId,
    open,
  } = props;

  const [sort, setSort] = useState({
    key: defaultSort ?? columns.find(({ isText }) => !isText)?.key,
    ascending: isAscending,
  });
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(isPaged ? DEFAULT_RUN_SIZE : CUT_SIZE);

  const tableWidth = useMemo(
    () => columns.reduce((total, { width }) => total + (width || 180), 0),
    [columns],
  );
  const styles = useMemo(() => analyticsTableStyles(tableWidth, '0.5rem'), [tableWidth]);

  const sorted = useMemo(() => {
    const column = columns.find(({ key }) => key === sort.key) ?? columns[0];
    return [...rows].sort(
      (a, b) => (sort.ascending ? -1 : 1) * compareValues(column.value(a), column.value(b)),
    );
  }, [rows, columns, sort]);

  // The page that holds the open row, so a row opened by its address is on screen
  const shownPage = useMemo(() => {
    const openIndex = open?.id ? sorted.findIndex(row => open.isOpen(row)) : -1;
    if (openIndex >= 0 && page === 0) return Math.floor(openIndex / size);
    return page * size >= sorted.length ? 0 : page;
  }, [open, sorted, page, size]);
  const visible = useMemo(
    () => sorted.slice(shownPage * size, (shownPage + 1) * size),
    [sorted, shownPage, size],
  );

  const handleSort = useCallback(key => {
    setSort(previous => ({ key, ascending: previous.key === key ? !previous.ascending : false }));
    setPage(0);
  }, []);
  const handlePage = useCallback((_, value) => setPage(value), []);
  const handleRowClick = useCallback(
    (event, row) => {
      if (!event.target.closest('a')) open.onToggle(row);
    },
    [open],
  );
  const handleSize = useCallback(event => {
    setSize(Number(event.target.value));
    setPage(0);
  }, []);

  return (
    <>
      <TableContainer sx={styles.container}>
        <Table
          size="small"
          aria-label={label}
          sx={styles.table}
          data-testid={testId}
        >
          <TableHead>
            <TableRow>
              {columns.map(column => (
                <TableCell
                  key={column.key}
                  align={column.isText ? 'left' : 'right'}
                  style={column.width ? { width: `${column.width / 16}rem` } : undefined}
                  sortDirection={sort.key === column.key ? (sort.ascending ? 'asc' : 'desc') : false}
                >
                  <TableSortLabel
                    active={sort.key === column.key}
                    direction={sort.key === column.key && sort.ascending ? 'asc' : 'desc'}
                    onClick={() => handleSort(column.key)}
                  >
                    {column.label}
                  </TableSortLabel>
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {visible.map(row => {
              const isOpen = Boolean(open?.isOpen(row));
              const canOpen = Boolean(open?.canOpen(row));
              return (
                <Fragment key={row.key}>
                  <TableRow
                    hover={canOpen}
                    selected={isOpen}
                    onClick={canOpen ? event => handleRowClick(event, row) : undefined}
                    aria-expanded={canOpen ? isOpen : undefined}
                    sx={canOpen ? styles.openable : undefined}
                    data-testid={canOpen ? 'analytics-card-run-row' : undefined}
                  >
                    {columns.map(column => (
                      <TableCell
                        key={column.key}
                        align={column.isText ? 'left' : 'right'}
                        title={column.isText ? String(column.value(row) || '') : undefined}
                      >
                        <AnalyticsCardCell
                          column={column}
                          row={row}
                          getHref={getHref}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                  {isOpen && (
                    <TableRow>
                      <TableCell
                        colSpan={columns.length}
                        sx={styles.box}
                      >
                        {open.render(row)}
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      {sorted.length > (isPaged ? RUN_SIZES[0] : CUT_SIZE) && (
        <TablePagination
          component="div"
          count={sorted.length}
          page={shownPage}
          onPageChange={handlePage}
          rowsPerPage={size}
          onRowsPerPageChange={handleSize}
          rowsPerPageOptions={isPaged ? RUN_SIZES : [CUT_SIZE]}
          sx={styles.pagination}
        />
      )}
    </>
  );
});

AnalyticsCardTable.displayName = 'AnalyticsCardTable';

export default AnalyticsCardTable;
