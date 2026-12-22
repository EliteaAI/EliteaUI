import { memo } from 'react';

import { Box } from '@mui/material';

import { MonitoringRowActions } from '@/[fsd]/features/agent-monitoring/ui';

// The row menu. The table cell clips what lies outside it, so the button stays inside the cell: every row already keeps
// two lines of height (see MonitoringAgentCell), so the button does not make the row taller
const MonitoringRowMenu = memo(props => {
  const { row, canManage, isRunning, monitoringEnabled, onRunNow, onEdit, onRemove, onAnalyze } = props;

  return (
    <Box sx={monitoringRowMenuStyles.root}>
      <MonitoringRowActions
        row={row}
        canManage={canManage}
        isRunning={isRunning}
        monitoringEnabled={monitoringEnabled}
        onRunNow={onRunNow}
        onEdit={onEdit}
        onRemove={onRemove}
        onAnalyze={onAnalyze}
      />
    </Box>
  );
});

MonitoringRowMenu.displayName = 'MonitoringRowMenu';

/** @type {MuiSx} */
const monitoringRowMenuStyles = { root: { display: 'flex', alignItems: 'center', minHeight: '2.125rem' } };

export default MonitoringRowMenu;
