import { memo, useCallback, useMemo, useState } from 'react';

import { Box } from '@mui/material';

import {
  GridTableBody,
  GridTableContainer,
  GridTableHeader,
  GridTableRow,
  useResponsiveColumns,
} from '@/[fsd]/entities/grid-table';
import { useGetComponentWidth } from '@/[fsd]/shared/lib/hooks';

import MonitoringCell from './MonitoringCell';
import MonitoringNameCell from './MonitoringNameCell';
import MonitoringRowActions from './MonitoringRowActions';

const ROW_HEIGHT = '3.5rem';
// Lower-priority columns give way first on narrow screens; the page sits beside the Settings drawer,
// so Trigger (Manual / Scheduled) outlasts Version
const COLUMNS = [
  { field: 'name', label: 'Agent', width: 'minmax(10rem, 1.4fr)' },
  { field: 'version', label: 'Version', width: 'minmax(6rem, 0.8fr)', hideBelow: 1250 },
  { field: 'owner', label: 'Owner', width: '5rem', hideBelow: 1300 },
  { field: 'status', label: 'Status', width: '8.5rem' },
  { field: 'score', label: 'Score', width: '9.5rem' },
  { field: 'coverage', label: 'Coverage', width: '5.5rem', hideBelow: 1200 },
  { field: 'sample', label: 'Dataset / Sample', width: 'minmax(7rem, 0.9fr)', hideBelow: 1400 },
  { field: 'reason', label: 'Reason', width: 'minmax(7rem, 1fr)' },
  { field: 'mode', label: 'Mode', width: '8.5rem' },
  { field: 'trigger', label: 'Trigger', width: '6rem', hideBelow: 1050 },
  { field: 'finished', label: 'Finished', width: '8rem', hideBelow: 1000 },
  { field: 'run', label: 'Run', width: '4rem' },
  { field: 'actions', label: '' },
];

const MonitoringTable = memo(props => {
  const {
    rows,
    isLoading,
    emptyMessage,
    toolbar,
    canManage,
    isRunning,
    monitoringEnabled,
    onRunNow,
    onEdit,
    onRemove,
    onAnalyze,
  } = props;
  const { componentRef, componentWidth } = useGetComponentWidth();
  const containerProps = useMemo(() => ({ ref: componentRef }), [componentRef]);
  const [hoveredRowId, setHoveredRowId] = useState(null);
  const styles = monitoringTableStyles();

  const { visibleColumns, gridTemplateColumns, dataColumns } = useResponsiveColumns({
    columns: COLUMNS,
    containerWidth: componentWidth,
    showCheckbox: false,
    actionsColumnWidth: '3.5rem',
  });
  const renderCell = useCallback(
    (column, _value, row) => (
      <MonitoringCell
        field={column.field}
        row={row}
      />
    ),
    [],
  );
  const actionsProps = useMemo(
    () => ({ canManage, isRunning, monitoringEnabled, onRunNow, onEdit, onRemove, onAnalyze }),
    [canManage, isRunning, monitoringEnabled, onRunNow, onEdit, onRemove, onAnalyze],
  );
  const handleMouseEnter = useCallback(row => setHoveredRowId(row.application_id), []);
  const handleMouseLeave = useCallback(() => setHoveredRowId(null), []);

  return (
    <GridTableContainer
      isLoading={isLoading}
      isEmpty={!rows.length}
      emptyMessage={emptyMessage}
      containerProps={containerProps}
      toolbar={toolbar}
      toolbarSx={styles.toolbar}
    >
      <Box
        sx={styles.scrollBox}
        data-testid="monitoring-table"
      >
        <GridTableHeader
          columns={visibleColumns}
          gridTemplateColumns={gridTemplateColumns}
          showCheckbox={false}
          columnTestIdPrefix="monitoring"
        />
        <GridTableBody minHeight={0}>
          {rows.map(row => (
            <GridTableRow
              key={row.application_id}
              row={row}
              idField="application_id"
              nameField="agent_name"
              showCheckbox={false}
              gridTemplateColumns={gridTemplateColumns}
              columns={dataColumns}
              renderCell={renderCell}
              rowHeight={ROW_HEIGHT}
              isHovered={hoveredRowId === row.application_id}
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
              NameCellComponent={MonitoringNameCell}
              ActionsComponent={MonitoringRowActions}
              actionsProps={actionsProps}
              data-testid={`monitoring-row-${row.application_id}`}
            />
          ))}
        </GridTableBody>
      </Box>
    </GridTableContainer>
  );
});

MonitoringTable.displayName = 'MonitoringTable';

/** @type {MuiSx} */
const monitoringTableStyles = () => ({
  toolbar: { flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-end' },
  scrollBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflow: 'auto',
  },
});

export default MonitoringTable;
