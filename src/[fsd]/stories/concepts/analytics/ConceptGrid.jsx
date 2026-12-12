import { memo, useCallback, useMemo } from 'react';

import { useNavigate, useSearchParams } from 'react-router-dom';

import {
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

import StyledSearchInput from '@/components/SearchInput';

import ConceptCard from './ConceptCard';
import ConceptEntityName from './ConceptEntityName';
import ConceptSwitch from './ConceptSwitch';
import { listColumns } from './analyticsGrid.helpers';
import { SET_BUTTONS } from './analyticsLists.constants';
import { useListState } from './analyticsLists.state';

const NAMES = {
  agents: 'Name',
  skills: 'Skill',
  tools: 'Tool',
  chats: 'Chat',
  people: 'User',
  worst: 'Name',
};
const SORTS = { agents: 'runs', skills: 'own', tools: 'runs', chats: 'cost', people: 'llm', worst: 'err' };
const ROW_SIZES = [10, 20, 50];

const ConceptGrid = memo(props => {
  const { tab, title, rows, tools = [], placeholder, tooltip, controls, emptyText, fixed = false } = props;
  const [set, setSet] = useListState('columns', 'usage');
  const [search, setSearch] = useListState('search', '');
  const [sort, setSort] = useListState('sort', null);
  const [page, setPage] = useListState('page', 0);
  const [size, setSize] = useListState('size', 20);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const columns = useMemo(() => listColumns(tab, set, tools), [tab, set, tools]);
  const sortKey =
    columns.some(c => c.key === sort?.key) || sort?.key === 'n'
      ? sort.key
      : set === 'usage'
        ? SORTS[tab]
        : columns[0].key;
  const ascending = sort?.key === sortKey && sort.ascending;
  const found = useMemo(() => {
    const column = columns.find(c => c.key === sortKey);
    const getValue = sortKey === 'n' ? row => row.n : column.getValue;
    return rows
      .filter(row => row.n.toLowerCase().includes(search.trim().toLowerCase()))
      .sort((a, b) => {
        const x = getValue(a),
          y = getValue(b);
        const order = typeof x === 'string' ? String(y).localeCompare(x) : (y || 0) - (x || 0);
        return ascending ? -order : order;
      });
  }, [rows, columns, search, sortKey, ascending]);
  const rowsPerPage = fixed ? 10 : size;
  const shownPage = page * rowsPerPage >= found.length ? 0 : page;
  const visible = found.slice(shownPage * rowsPerPage, (shownPage + 1) * rowsPerPage);
  const styles = conceptGridStyles(columns.reduce((total, c) => total + c.width, 180));
  const href = useCallback(
    row => {
      const next = new URLSearchParams(params);
      next.set('tab', row.t || tab);
      next.set('id', row.id);
      return `?${next}`;
    },
    [params, tab],
  );
  const handleSearch = useCallback(
    event => {
      setSearch(event.target.value);
      setPage(0);
    },
    [setSearch, setPage],
  );
  const handleSet = useCallback(value => setSet(value), [setSet]);
  const handleSort = useCallback(
    key => {
      setSort({ key, ascending: key === sortKey ? !ascending : false });
      setPage(0);
    },
    [sortKey, ascending, setSort, setPage],
  );
  const handlePage = useCallback((_, value) => setPage(value), [setPage]);
  const handleSize = useCallback(
    event => {
      setSize(Number(event.target.value));
      setPage(0);
    },
    [setSize, setPage],
  );
  const handleRow = useCallback(
    (event, row) => {
      if (!event.target.closest('a')) navigate(href(row));
    },
    [navigate, href],
  );
  return (
    <ConceptCard
      title={title}
      tooltip={tooltip}
      testId={`concept-grid-${tab}`}
      controls={
        <>
          {/* dev's own Analytics search (AnalyticsAgents.jsx: StyledSearchInput), as high as the switch beside it; the form
              field with an underline stood taller than the switch */}
          {placeholder && (
            <StyledSearchInput
              search={search}
              onChangeSearch={handleSearch}
              placeholder={placeholder}
              sx={styles.search}
            />
          )}
          {controls}
          {/* Each button says on hover what the table will show; the word «Columns» before it was not understood */}
          {tab !== 'tools' && !fixed && (
            <ConceptSwitch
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
                    sortDirection={sortKey === 'n' ? (ascending ? 'asc' : 'desc') : false}
                    sx={styles.nameCell}
                  >
                    <TableSortLabel
                      active={sortKey === 'n'}
                      direction={sortKey === 'n' && ascending ? 'asc' : 'desc'}
                      onClick={() => handleSort('n')}
                    >
                      {NAMES[tab]}
                    </TableSortLabel>
                  </TableCell>
                  {columns.map(column => (
                    <TableCell
                      key={column.key}
                      align={column.isText ? 'left' : 'right'}
                      style={{ width: `${column.width / 16}rem` }}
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
                    key={`${row.t || tab}:${row.id}`}
                    hover
                    onClick={event => handleRow(event, row)}
                    data-entity-id={row.id}
                    sx={styles.row}
                  >
                    <TableCell sx={styles.nameCell}>
                      <ConceptEntityName
                        row={row}
                        tab={row.t || tab}
                        href={href(row)}
                      />
                    </TableCell>
                    {columns.map(column => (
                      <TableCell
                        key={column.key}
                        align={column.isText ? 'left' : 'right'}
                        title={column.isText ? String(column.getValue(row)) : undefined}
                      >
                        {column.render(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          {!fixed && found.length > 10 && (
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
    </ConceptCard>
  );
});
ConceptGrid.displayName = 'ConceptGrid';
/** @type {MuiSx} */
const conceptGridStyles = width => ({
  container: { overflowX: 'auto', marginTop: '0.75rem' },
  table: ({ palette }) => ({
    tableLayout: 'fixed',
    minWidth: `${width / 16}rem`,
    '& .MuiTableCell-root': {
      padding: '0.625rem 0.5rem',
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
  // no width: in a fixed table the name takes what the number columns leave, so long names stay whole as in the prototype
  nameCell: { width: 'auto' },
  row: { cursor: 'pointer' },
  // the switch's own fill and corners, no underline: one control height in the row
  search: ({ palette }) => ({
    width: '12rem',
    maxWidth: '100%',
    height: '1.5rem',
    borderBottom: 'none',
    borderRadius: '0.5rem',
    backgroundColor: palette.components.tabGroupButton.background.default,
    // the input itself carries the 14 px of dev's search: 12 px as the rest of the card
    '& .MuiInput-root, & .MuiInput-input': { width: '100%', fontSize: '0.75rem' },
  }),
  pagination: ({ palette }) => ({
    color: palette.text.secondary,
    borderTop: `0.0625rem solid ${palette.border.lines}`,
    '& .MuiTablePagination-toolbar': { flexWrap: 'wrap', paddingLeft: 0 },
    // the menu arrow in the grey of the other icons, not white
    '& .MuiTablePagination-selectIcon': { color: palette.icon.default, fill: palette.icon.default },
  }),
  empty: ({ palette }) => ({ padding: '1rem 0', color: palette.text.metrics || palette.text.disabled }),
});
export default ConceptGrid;
