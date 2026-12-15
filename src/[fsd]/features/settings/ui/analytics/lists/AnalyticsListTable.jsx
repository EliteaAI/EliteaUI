import { memo, useCallback, useMemo, useState } from 'react';

import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  Typography,
} from '@mui/material';

import { AnalyticsFormatHelpers, AnalyticsListsHelpers } from '@/[fsd]/features/settings/lib/helpers';
import StyledSearchInput from '@/components/SearchInput';

import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsSwitch from '../components/AnalyticsSwitch';
import AnalyticsEntityName from './AnalyticsEntityName';
import AnalyticsFailedCell from './AnalyticsFailedCell';
import { analyticsTableStyles } from './analyticsLists.styles';

const { NAME_LABELS, SORT_BY_DEFAULT, SLOW_MS, listColumns } = AnalyticsListsHelpers;
const { int } = AnalyticsFormatHelpers;

const SET_BUTTONS = [
  { label: 'Usage', value: 'usage', hint: 'Runs, failures, time and users' },
  { label: 'Spent', value: 'cost', hint: 'Spent, split into input, output, cache read and cache write' },
  { label: 'Tokens', value: 'tokens', hint: 'Tokens, split into input, output, cache read and cache write' },
];
const ROW_SIZES = [10, 20, 50];
const DEFAULT_SIZE = 20;
const NAME_WIDTH = 180;
const FIXED_SIZE = 10;
const NO_TOOLS = [];

const compareValues = (a, b) => (typeof a === 'string' ? String(b).localeCompare(a) : (b || 0) - (a || 0));

// The table of a list tab: name search, what the columns show (usage, spent, tokens), sort, pages
const AnalyticsListTable = memo(props => {
  const {
    tab,
    title,
    tooltip,
    rows,
    tools = NO_TOOLS,
    placeholder,
    emptyText,
    controls,
    fixed = false,
    cut,
    getKind,
    getHref,
    onOpen,
  } = props;

  const [set, setSet] = useState('usage');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState(null);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(DEFAULT_SIZE);

  const columns = useMemo(() => listColumns(tab, set, tools), [tab, set, tools]);
  const defaultKey = set === 'usage' ? SORT_BY_DEFAULT[tab] : columns[0].key;
  const sortKey =
    sort && (sort.key === 'name' || columns.some(({ key }) => key === sort.key)) ? sort.key : defaultKey;
  const ascending = Boolean(sort && sort.key === sortKey && sort.ascending);

  const found = useMemo(() => {
    const getValue = sortKey === 'name' ? row => row.name : columns.find(({ key }) => key === sortKey).value;
    const needle = search.trim().toLowerCase();
    return rows
      .filter(row => row.name.toLowerCase().includes(needle))
      .sort((a, b) => (ascending ? -1 : 1) * compareValues(getValue(a), getValue(b)));
  }, [rows, columns, search, sortKey, ascending]);

  const rowsPerPage = fixed ? FIXED_SIZE : size;
  const shownPage = page * rowsPerPage >= found.length ? 0 : page;
  const visible = useMemo(
    () => found.slice(shownPage * rowsPerPage, (shownPage + 1) * rowsPerPage),
    [found, shownPage, rowsPerPage],
  );

  const tableWidth = useMemo(
    () => columns.reduce((total, { width }) => total + width, NAME_WIDTH),
    [columns],
  );
  const styles = useMemo(
    () => ({ ...analyticsTableStyles(tableWidth), ...analyticsListTableStyles() }),
    [tableWidth],
  );

  const handleSearch = useCallback(event => {
    setSearch(event.target.value);
    setPage(0);
  }, []);
  const handleSet = useCallback(value => setSet(value), []);
  const handleSort = useCallback(
    key => {
      setSort({ key, ascending: key === sortKey ? !ascending : false });
      setPage(0);
    },
    [sortKey, ascending],
  );
  const handlePage = useCallback((_, value) => setPage(value), []);
  const handleSize = useCallback(event => {
    setSize(Number(event.target.value));
    setPage(0);
  }, []);
  // A click on the name's own link or chat link does what that link does
  const handleRow = useCallback(
    (event, row) => {
      if (!event.target.closest('a')) onOpen(row);
    },
    [onOpen],
  );

  const renderCell = useCallback(
    (column, row) => {
      if (column.cell === 'failed')
        return (
          <AnalyticsFailedCell
            failed={column.value(row)}
            of={row[column.of]}
          />
        );
      if (column.cell === 'time' && row.ms > SLOW_MS)
        return (
          <Box
            component="span"
            sx={styles.slow}
          >
            {column.format(row)}
          </Box>
        );
      return column.format(row);
    },
    [styles],
  );

  return (
    <AnalyticsCard
      title={title}
      tooltip={tooltip}
      subtitle={
        cut?.truncated
          ? `The first ${int(rows.length)} of ${int(cut.total)} rows. Narrow the range to see the rest.`
          : undefined
      }
      testId={`analytics-list-${tab}`}
      controls={
        <>
          {placeholder && (
            <StyledSearchInput
              search={search}
              onChangeSearch={handleSearch}
              placeholder={placeholder}
              sx={styles.search}
              testId={`analytics-list-${tab}-search`}
            />
          )}
          {controls}
          {tab !== 'tools' && !fixed && (
            <AnalyticsSwitch
              buttons={SET_BUTTONS}
              value={set}
              onChange={handleSet}
              label={`${title}: what the table shows`}
            />
          )}
        </>
      }
    >
      {!found.length ? (
        <Typography
          variant="bodySmall"
          sx={styles.empty}
        >
          {search ? `Nothing matches “${search}”.` : emptyText}
        </Typography>
      ) : (
        <>
          <TableContainer sx={styles.container}>
            <Table
              size="small"
              aria-label={title}
              sx={styles.table}
            >
              <TableHead>
                <TableRow>
                  <TableCell
                    sortDirection={sortKey === 'name' ? (ascending ? 'asc' : 'desc') : false}
                    sx={styles.nameCell}
                  >
                    <TableSortLabel
                      active={sortKey === 'name'}
                      direction={sortKey === 'name' && ascending ? 'asc' : 'desc'}
                      onClick={() => handleSort('name')}
                    >
                      {NAME_LABELS[tab]}
                    </TableSortLabel>
                  </TableCell>
                  {columns.map(column => (
                    <TableCell
                      key={column.key}
                      align={column.isText ? 'left' : 'right'}
                      sx={styles.columnWidth(column.width)}
                      sortDirection={sortKey === column.key ? (ascending ? 'asc' : 'desc') : false}
                    >
                      <TableSortLabel
                        active={sortKey === column.key}
                        direction={sortKey === column.key && ascending ? 'asc' : 'desc'}
                        onClick={() => handleSort(column.key)}
                      >
                        {column.label}
                      </TableSortLabel>
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map(row => (
                  <TableRow
                    key={`${row.tab ?? tab}:${row.key}`}
                    hover
                    onClick={event => handleRow(event, row)}
                    data-entity-id={row.id}
                    data-testid={`analytics-list-${tab}-row`}
                    sx={styles.row}
                  >
                    <TableCell sx={styles.nameCell}>
                      <AnalyticsEntityName
                        row={row}
                        tab={row.tab ?? tab}
                        kind={getKind?.(row)}
                        href={getHref(row)}
                      />
                    </TableCell>
                    {columns.map(column => (
                      <TableCell
                        key={column.key}
                        align={column.isText ? 'left' : 'right'}
                        title={column.isText ? String(column.value(row)) : undefined}
                      >
                        {renderCell(column, row)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          {!fixed && found.length > ROW_SIZES[0] && (
            <TablePagination
              component="div"
              count={found.length}
              page={shownPage}
              onPageChange={handlePage}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={handleSize}
              rowsPerPageOptions={ROW_SIZES}
              sx={styles.pagination}
            />
          )}
        </>
      )}
    </AnalyticsCard>
  );
});

AnalyticsListTable.displayName = 'AnalyticsListTable';

/** @type {MuiSx} */
const analyticsListTableStyles = () => ({
  nameCell: { width: 'auto' },
  row: { cursor: 'pointer' },
  slow: ({ palette }) => ({ color: palette.warning.main }),
  search: ({ palette }) => ({
    width: '12rem',
    maxWidth: '100%',
    height: '1.5rem',
    borderBottom: 'none',
    borderRadius: '0.5rem',
    backgroundColor: palette.components.tabGroupButton.background.default,
    '& .MuiInput-root, & .MuiInput-input': { width: '100%', fontSize: '0.75rem' },
  }),
});

export default AnalyticsListTable;
