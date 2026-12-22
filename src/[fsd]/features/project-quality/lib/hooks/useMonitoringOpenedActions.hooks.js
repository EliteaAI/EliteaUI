import { createElement, useCallback } from 'react';

import { useNavigate } from 'react-router-dom';

import {
  MONITORING_DISABLED_MESSAGE,
  agentUrl,
  runOneDisabledReason,
} from '@/[fsd]/features/agent-monitoring/lib';
import SparkleIcon from '@/assets/ai-sparkle-icon.svg?react';
import GearIcon from '@/components/Icons/GearIcon';
import LockSimple from '@/components/Icons/LockSimple';
import PlayIcon from '@/components/Icons/PlayIcon';

const ICON_SX = { fontSize: '1rem' };

// The buttons of an opened row: the step for its status (Analyze, Sign in, Settings) and Run now. Managing ones are
// for project admins only, as the row menu.
export const useMonitoringOpenedActions = ({
  canManage,
  isRunning,
  monitoringEnabled,
  onAnalyze,
  onEdit,
  onRunOne,
}) => {
  const navigate = useNavigate();

  return useCallback(
    row => {
      let main = null;
      if (row.status === 'failed' && canManage) {
        let reason = '';
        if (!monitoringEnabled) reason = MONITORING_DISABLED_MESSAGE;
        else if (!row.item_id) reason = 'Available once the agent has a monitoring result.';
        main = {
          id: 'analyze',
          label: 'Analyze',
          icon: createElement(SparkleIcon),
          onClick: () => onAnalyze(row),
          reason,
        };
      } else if (row.reason_code === 'OAUTH_REQUIRED') {
        main = {
          id: 'sign-in',
          label: 'Sign in',
          icon: createElement(LockSimple, { fill: 'currentColor', sx: ICON_SX }),
          onClick: () => navigate(agentUrl(row.application_id)),
        };
      } else if (row.reason_code === 'NO_TRAFFIC' && canManage) {
        main = {
          id: 'settings',
          label: 'Settings',
          icon: createElement(GearIcon, { sx: ICON_SX }),
          onClick: () => onEdit(row.application_id),
        };
      }
      return [
        main && { ...main, main: true },
        canManage && {
          id: 'run-now',
          label: 'Run now',
          icon: createElement(PlayIcon, { fill: 'currentColor', sx: ICON_SX }),
          onClick: () => onRunOne(row.application_id),
          reason: runOneDisabledReason({ state: row.state, isRunning, monitoringEnabled }),
        },
      ].filter(Boolean);
    },
    [canManage, isRunning, monitoringEnabled, navigate, onAnalyze, onEdit, onRunOne],
  );
};
