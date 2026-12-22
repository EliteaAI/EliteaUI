import MonitoringAgentCell from './MonitoringAgentCell';
import MonitoringFinishedCell from './MonitoringFinishedCell';
import MonitoringModeCell from './MonitoringModeCell';
import MonitoringResultCell from './MonitoringResultCell';
import MonitoringRowMenu from './MonitoringRowMenu';
import MonitoringStateCell from './MonitoringStateCell';

// The Monitoring table's columns: agent, status, score, mode, finished and the row menu
export const buildMonitoringColumns = ({ canOpenRow, isRowOpen, onToggleRow, menu }) => [
  {
    key: 'agent',
    label: 'Agent',
    flex: 2.4,
    render: row => (
      <MonitoringAgentCell
        row={row}
        canOpen={canOpenRow(row)}
        isOpen={isRowOpen(row)}
        onToggle={onToggleRow}
      />
    ),
  },
  { key: 'status', label: 'Status', flex: 1.6, render: row => <MonitoringStateCell row={row} /> },
  { key: 'score', label: 'Score', flex: 1.6, render: row => <MonitoringResultCell row={row} /> },
  { key: 'mode', label: 'Mode', flex: 1.1, render: row => <MonitoringModeCell row={row} /> },
  { key: 'finished', label: 'Finished', flex: 1.2, render: row => <MonitoringFinishedCell row={row} /> },
  {
    key: 'actions',
    label: '',
    flex: 0.4,
    render: row => (
      <MonitoringRowMenu
        row={row}
        {...menu}
      />
    ),
  },
];
