import { memo } from 'react';

import { Box, Link, Typography } from '@mui/material';

// The API module only: the agent-monitoring barrel imports settings, so the barrel would be a cycle
import { useAgentMonitoringViewQuery } from '@/[fsd]/features/agent-monitoring/api/agentMonitoringApi';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { AppLink } from '@/[fsd]/shared/ui';
import { PERMISSIONS } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';
import RouteDefinitions from '@/routes';

// Next to the chat history consent: how many agents the project monitors, and a way to the page
const MonitoredAgentsSummary = memo(() => {
  const projectId = useSelectedProjectId();
  const { checkPermission } = useCheckPermission();
  const canRead = checkPermission(PERMISSIONS.monitoring.read);
  // limit 1: only the tiles are read, which count every monitored agent
  const { currentData } = useAgentMonitoringViewQuery(
    { projectId, limit: 1 },
    { skip: !projectId || !canRead },
  );

  const styles = monitoredAgentsSummaryStyles();

  if (!canRead) return null;

  const monitored = currentData?.tiles?.monitored;

  return (
    <Box
      sx={styles.root}
      data-testid="monitored-agents-summary"
    >
      <Typography
        variant="headingSmall"
        color="text.secondary"
      >
        Monitored agents
      </Typography>
      <Typography
        variant="bodySmall"
        sx={styles.line}
      >
        {monitored == null ? '…' : `${monitored} monitored · `}
        <Link
          component={AppLink}
          to={`${RouteDefinitions.ProjectQuality}?tab=monitoring`}
          underline="hover"
          data-testid="monitored-agents-summary-link"
        >
          Open Monitoring
        </Link>
      </Typography>
    </Box>
  );
});

MonitoredAgentsSummary.displayName = 'MonitoredAgentsSummary';

/** @type {MuiSx} */
const monitoredAgentsSummaryStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '0.25rem' },
  line: ({ palette }) => ({ color: palette.text.secondary }),
});

export default MonitoredAgentsSummary;
