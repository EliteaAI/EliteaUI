import { memo } from 'react';

import { Box, Tooltip } from '@mui/material';

import { MONITORING_DISABLED_MESSAGE } from '@/[fsd]/features/agent-monitoring/lib';
import BaseBtn, { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import SparkleIcon from '@/assets/ai-sparkle-icon.svg?react';
import PlayIcon from '@/components/Icons/PlayIcon';

// The Monitoring tab's buttons in the page header: Manage agents, Run all, Analyze all
const MonitoringHeaderActions = memo(props => {
  const { monitoringEnabled, runAllReason, analyzeReason, analyzeLabel, onManage, onRunAll, onAnalyzeAll } =
    props;

  return (
    <Box sx={monitoringHeaderActionsStyles.root}>
      <Tooltip
        title={monitoringEnabled ? '' : MONITORING_DISABLED_MESSAGE}
        placement="bottom"
      >
        <Box component="span">
          <BaseBtn
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.primary}
            onClick={onManage}
            disabled={!monitoringEnabled}
            data-testid="quality-monitoring-manage"
          >
            Manage agents
          </BaseBtn>
        </Box>
      </Tooltip>
      <Tooltip
        title={runAllReason || 'Run every monitored agent now'}
        placement="bottom"
      >
        <Box component="span">
          <BaseBtn
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.secondary}
            onClick={onRunAll}
            disabled={Boolean(runAllReason)}
            data-testid="quality-monitoring-run-all"
            startIcon={
              <PlayIcon
                fill="currentColor"
                sx={monitoringHeaderActionsStyles.icon}
              />
            }
          >
            Run all
          </BaseBtn>
        </Box>
      </Tooltip>
      <Tooltip
        title={analyzeReason || 'Analyze with AI'}
        placement="bottom"
      >
        <Box component="span">
          <BaseBtn
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.secondary}
            onClick={onAnalyzeAll}
            disabled={Boolean(analyzeReason)}
            data-testid="quality-monitoring-analyze"
            startIcon={<SparkleIcon />}
          >
            {analyzeLabel}
          </BaseBtn>
        </Box>
      </Tooltip>
    </Box>
  );
});

MonitoringHeaderActions.displayName = 'MonitoringHeaderActions';

/** @type {MuiSx} */
const monitoringHeaderActionsStyles = {
  root: { display: 'flex', gap: '0.75rem' },
  icon: { fontSize: '1rem' },
};

export default MonitoringHeaderActions;
