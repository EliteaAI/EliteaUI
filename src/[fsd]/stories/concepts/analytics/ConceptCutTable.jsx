// A table inside a card: a Breakdown cut or the runs. Sorted by a header, ten rows a page as the prototype's cards; a run row
// unfolds into its run box under it.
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

import CellValue from './CellValue';

// cuts: ten rows a page; runs: twenty, with 10 / 20 / 50 as dev's TablePagination
const PAGE_SIZE = 10;
const RUN_SIZES = [10, 20, 50];

const ConceptCutTable = memo(props => {
  const { rows, columns, days, defaultSort, defaultAscending = false, label, open } = props;
  const styles = conceptCutTableStyles();
  const firstNumber = columns.find(c => !c.isText)?.key;
  const [sort, setSort] = useState({ key: defaultSort || firstNumber, ascending: defaultAscending });
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(open ? 20 : PAGE_SIZE);
  const sorted = useMemo(() => {
    const column = columns.find(c => c.key === sort.key) || columns[0];
    return [...rows].sort((a, b) => {
      const x = column.getValue(a),
        y = column.getValue(b);
      const order = typeof x === 'string' ? String(y).localeCompare(x) : (y || 0) - (x || 0);
      return sort.ascending ? -order : order;
    });
  }, [rows, columns, sort]);
  // the page that holds the open run, so a run opened by its address is on screen
  const openIndex = open?.id ? sorted.findIndex(row => open.is(row)) : -1;
  const shownPage = openIndex >= 0 && page === 0 ? Math.floor(openIndex / size) : page;
  const visible = sorted.slice(shownPage * size, (shownPage + 1) * size);
  const handleSort = useCallback(
    key => {
      setSort(previous => ({ key, ascending: previous.key === key ? !previous.ascending : false }));
      setPage(0);
    },
    [setSort],
  );
  const handlePage = useCallback((_, value) => setPage(value), []);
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
            {visible.map((row, index) => {
              const isOpen = Boolean(open?.is(row));
              const canOpen = Boolean(open?.can(row));
              return (
                <Fragment key={`${row[0]}:${index}`}>
                  <TableRow
                    hover={canOpen}
                    selected={isOpen}
                    onClick={canOpen ? event => !event.target.closest('a') && open.toggle(row) : undefined}
                    aria-expanded={canOpen ? isOpen : undefined}
                    sx={canOpen ? styles.openable : undefined}
                  >
                    {columns.map(column => (
                      <TableCell
                        key={column.key}
                        align={column.isText ? 'left' : 'right'}
                        title={column.isText ? String(column.getValue(row) || '') : undefined}
                      >
                        <CellValue
                          column={column}
                          row={row}
                          days={days}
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
      {sorted.length > (open ? RUN_SIZES[0] : PAGE_SIZE) && (
        <TablePagination
          component="div"
          count={sorted.length}
          page={shownPage}
          onPageChange={handlePage}
          rowsPerPage={size}
          onRowsPerPageChange={handleSize}
          rowsPerPageOptions={open ? RUN_SIZES : [PAGE_SIZE]}
          sx={styles.pagination}
        />
      )}
    </>
  );
});
ConceptCutTable.displayName = 'ConceptCutTable';

/** @type {MuiSx} */
const conceptCutTableStyles = () => ({
  container: { overflowX: 'auto', marginTop: '0.75rem' },
  table: ({ palette }) => ({
    tableLayout: 'fixed',
    minWidth: '36rem',
    '& .MuiTableCell-root': {
      padding: '0.5rem',
      fontSize: '0.75rem',
      color: palette.text.secondary,
      borderColor: palette.border.lines,
      fontVariantNumeric: 'tabular-nums',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
    '& .MuiTableHead-root .MuiTableCell-root': {
      color: palette.text.metrics || palette.text.disabled,
      fontWeight: 500,
    },
    '& .MuiTableSortLabel-root': { flexDirection: 'inherit' },
    '& .MuiTableSortLabel-icon': { width: '0.875rem', margin: 0 },
  }),
  openable: { cursor: 'pointer' },
  box: ({ palette }) => ({
    backgroundColor: palette.background.surface?.secondary || 'transparent',
    padding: '0.75rem 1rem',
  }),
  pagination: ({ palette }) => ({
    color: palette.text.secondary,
    '& .MuiTablePagination-selectIcon': { color: palette.icon.default, fill: palette.icon.default },
  }),
});

export default ConceptCutTable;
