import { memo } from 'react';

import { AgentMonitoringContainer } from '@/[fsd]/features/agent-monitoring';

const MonitoringPage = memo(() => <AgentMonitoringContainer />);

MonitoringPage.displayName = 'MonitoringPage';

export default MonitoringPage;
