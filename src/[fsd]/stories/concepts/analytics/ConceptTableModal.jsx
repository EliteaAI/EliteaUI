// «Show all»: the whole list as a sortable table in the team's dialog
import { memo, useCallback, useMemo, useState } from 'react';

import { Box, TableSortLabel, Typography } from '@mui/material';

import {
  analyticsColumnSx,
  analyticsHeaderCellSx,
  analyticsRowMinWidthSx,
  analyticsTableSortLabelEndSx,
  analyticsTableSortLabelSx,
  analyticsTableStyles,
} from '@/[fsd]/features/settings/ui/analytics/components/analyticsTable.styles';
import { Modal } from '@/[fsd]/shared/ui';

const compare = (a, b) => (typeof a === 'string' ? a.localeCompare(b) : a === b ? 0 : a - b);

const ConceptTableModal = memo(props => {
  const { table, rangeText, onClose } = props;

  const { title, note, rows, columns, hasTotal } = table;
  const styles = conceptTableModalStyles();

  const [sort, setSort] = useState({ key: table.sortBy, order: 'desc' });

  const handleSort = useCallback(
    key =>
      setSort(previous => ({
        key,
        order: previous.key === key && previous.order === 'desc' ? 'asc' : 'desc',
      })),
    [],
  );

  const sorted = useMemo(() => {
    const { value } = columns.find(({ key }) => key === sort.key) ?? columns[0];
    const direction = sort.order === 'desc' ? -1 : 1;
    return [...rows].sort((a, b) => direction * compare(value(a), value(b)));
  }, [rows, columns, sort]);

  // The sums are shown by the column's own render, on a row that holds them
  const totals = useMemo(() => {
    if (!hasTotal) return null;
    const keys = Object.keys(rows[0] ?? {}).filter(key => typeof rows[0][key] === 'number');
    return Object.fromEntries(keys.map(key => [key, rows.reduce((sum, row) => sum + row[key], 0)]));
  }, [rows, hasTotal]);

  const rowMinWidth = analyticsRowMinWidthSx(columns);
  const cellSx = column => [analyticsColumnSx(column), !column.isText && styles.number];

  return (
    <Modal.BaseModal
      open
      onClose={onClose}
      title={`${title} · ${rangeText}`}
      sx={styles.paper}
      dialogSx={styles.content}
      data-testid="concept-table-modal"
      content={
        <>
          {note && (
            <Typography
              variant="bodySmall"
              sx={styles.note}
            >
              {note}
            </Typography>
          )}
          <Box sx={analyticsTableStyles.tableWrapper}>
            <Box sx={[analyticsTableStyles.tableHeader, styles.header, rowMinWidth]}>
              {columns.map(column => (
                <Box
                  key={column.key}
                  sx={[analyticsTableStyles.tableCell, analyticsHeaderCellSx, ...cellSx(column)]}
                >
                  <TableSortLabel
                    active={sort.key === column.key}
                    direction={sort.key === column.key ? sort.order : 'desc'}
                    onClick={() => handleSort(column.key)}
                    sx={column.isText ? analyticsTableSortLabelSx : analyticsTableSortLabelEndSx}
                  >
                    {column.label}
                  </TableSortLabel>
                </Box>
              ))}
            </Box>
            {sorted.map((row, index) => (
              <Box
                key={`${row.key}-${index}`}
                sx={[analyticsTableStyles.tableRow, styles.row, rowMinWidth]}
              >
                {columns.map(column => (
                  <Box
                    key={column.key}
                    sx={[analyticsTableStyles.tableCellValue, ...cellSx(column)]}
                    title={column.isText ? String(column.value(row)) : undefined}
                  >
                    {column.render(row)}
                  </Box>
                ))}
              </Box>
            ))}
            {totals && (
              <Box sx={[analyticsTableStyles.tableRow, styles.row, styles.total, rowMinWidth]}>
                {columns.map((column, i) => (
                  <Box
                    key={column.key}
                    sx={[analyticsTableStyles.tableCellValue, styles.totalCell, ...cellSx(column)]}
                  >
                    {i === 0 ? 'Total' : column.isText ? '' : column.render(totals)}
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        </>
      }
    />
  );
});

ConceptTableModal.displayName = 'ConceptTableModal';

/** @type {MuiSx} */
const conceptTableModalStyles = () => ({
  paper: { width: '64rem', maxWidth: 'calc(100vw - 4rem)' },
  content: { maxHeight: 'calc(100vh - 12rem)', padding: '0.75rem 1.5rem 1.5rem' },
  note: ({ palette }) => ({
    maxWidth: '42rem',
    marginBottom: '0.5rem',
    color: palette.text.metrics || palette.text.disabled,
  }),
  header: { alignItems: 'flex-end' },
  row: { alignItems: 'center' },
  number: { textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
  total: { '&&': { borderBottom: 'none' } },
  totalCell: { fontWeight: 600 },
});

export default ConceptTableModal;
