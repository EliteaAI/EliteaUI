import { memo, useCallback, useMemo } from 'react';

import SparkIcon from '@mui/icons-material/AutoAwesomeOutlined';

import DotMenu from '@/components/DotMenu';
import AgentIcon from '@/components/Icons/ApplicationsIcon';
import DeleteIcon from '@/components/Icons/DeleteIcon';
import EditIcon from '@/components/Icons/EditIcon';
import OpenEyeIcon from '@/components/Icons/OpenEyeIcon';
import PlayIcon from '@/components/Icons/PlayIcon';

import {
  MONITORING_DISABLED_MESSAGE,
  evaluateUrl,
  runOneDisabledReason,
  runUrl,
} from '../lib/helpers/agentMonitoring.helpers';

const ICON_SX = { fontSize: '1rem' };
// The icon-only menu button needs a name for screen readers
const MENU_BUTTON_PROPS = { 'aria-label': 'Agent actions' };

// Opening the agent or its run is for everyone who sees the row; Run now, Edit and Remove are for
// project admins only, the same rule the server applies (require_project_settings_admin).
const MonitoringRowActions = memo(props => {
  const {
    row,
    canManage,
    isRunning,
    monitoringEnabled = true,
    onRunNow,
    onEdit,
    onRemove,
    onAnalyze,
  } = props;
  const runReason = runOneDisabledReason({ state: row.state, isRunning, monitoringEnabled });
  let analyzeReason = '';
  if (!monitoringEnabled) analyzeReason = MONITORING_DISABLED_MESSAGE;
  // Without a scored result or a Not Evaluated reason the analysis has nothing to read
  else if (!row.item_id) analyzeReason = 'Available once the agent has a monitoring result.';
  const applicationId = row.application_id;

  const handleRunNow = useCallback(() => onRunNow(applicationId), [onRunNow, applicationId]);
  const handleEdit = useCallback(() => onEdit(applicationId), [onEdit, applicationId]);
  const handleAnalyze = useCallback(() => onAnalyze?.(row), [onAnalyze, row]);
  const handleRemove = useCallback(() => onRemove(applicationId), [onRemove, applicationId]);

  const styles = monitoringRowActionsStyles();

  const items = useMemo(
    () =>
      [
        canManage && {
          key: 'monitoring-action-run-now',
          label: 'Run now',
          icon: (
            <PlayIcon
              fill="currentColor"
              sx={ICON_SX}
            />
          ),
          disabled: Boolean(runReason),
          tooltip: runReason || undefined,
          onClick: handleRunNow,
        },
        canManage &&
          onAnalyze && {
            key: 'monitoring-action-analyze',
            label: 'Analyze with AI',
            icon: <SparkIcon sx={ICON_SX} />,
            disabled: Boolean(analyzeReason),
            tooltip: analyzeReason || undefined,
            onClick: handleAnalyze,
          },
        {
          key: 'monitoring-action-open-agent',
          label: 'Open agent',
          icon: <AgentIcon sx={ICON_SX} />,
          to: evaluateUrl(applicationId),
          target: '_blank',
        },
        row.eval_run_id && {
          key: 'monitoring-action-open-run',
          label: 'Open run',
          icon: (
            <OpenEyeIcon
              fill="currentColor"
              sx={ICON_SX}
            />
          ),
          to: runUrl(applicationId, row.eval_run_id),
          target: '_blank',
        },
        canManage && {
          key: 'monitoring-action-edit',
          label: 'Edit settings',
          icon: (
            <EditIcon
              fill="currentColor"
              sx={ICON_SX}
            />
          ),
          // Settings can still be changed while monitoring is off: nothing runs until it is on
          onClick: handleEdit,
        },
        canManage && {
          key: 'monitoring-action-remove',
          label: 'Remove from monitoring',
          icon: (
            <DeleteIcon
              fill="currentColor"
              sx={ICON_SX}
            />
          ),
          slotProps: styles.removeSlotProps,
          alertTitle: 'Remove from monitoring',
          confirmText: `Stop monitoring "${row.agent_name}"? Its past results and runs are kept.`,
          confirmButtonTitle: 'Remove',
          // Nothing is deleted, so a plain confirmation is enough: no typing the name
          shouldRequestInputName: false,
          onConfirm: handleRemove,
        },
      ].filter(Boolean),
    [
      canManage,
      runReason,
      analyzeReason,
      row.eval_run_id,
      row.agent_name,
      applicationId,
      handleRunNow,
      handleEdit,
      onAnalyze,
      handleAnalyze,
      handleRemove,
      styles.removeSlotProps,
    ],
  );

  return (
    <DotMenu
      id={`monitoring-row-menu-${applicationId}`}
      slotProps={styles.slotProps}
      anchorButtonProps={{ ...MENU_BUTTON_PROPS, 'data-testid': `monitoring-row-menu-${applicationId}` }}
    >
      {items}
    </DotMenu>
  );
});

MonitoringRowActions.displayName = 'MonitoringRowActions';

const ICON_SLOT = { sx: ({ palette }) => ({ color: palette.icon.default }) };

/** @type {MuiSx} */
const monitoringRowActionsStyles = () => ({
  slotProps: { ListItemIcon: ICON_SLOT },
  removeSlotProps: {
    ListItemIcon: { sx: ({ palette }) => ({ color: palette.icon.error }) },
    ListItemText: {
      slotProps: {
        primary: { variant: 'labelMedium', sx: ({ palette }) => ({ color: palette.text.error }) },
      },
    },
  },
});

export default MonitoringRowActions;
