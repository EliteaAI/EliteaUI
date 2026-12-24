import { memo } from 'react';

import { McpSavedLoginHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import McpAuthStatus from '@/[fsd]/features/mcp/ui/McpAuthStatus';
import McpToolkitLoginStatus from '@/[fsd]/features/mcp/ui/McpToolkitLoginStatus';

const McpConnectionStatus = memo(props => {
  const { settings, browserOnlyNote, onLoginChange, onToolsLoaded } = props;

  return McpSavedLoginHelpers.hasLinkedMcpLogin(settings) ? (
    <McpToolkitLoginStatus
      onLoginChange={onLoginChange}
      onToolsLoaded={onToolsLoaded}
    />
  ) : (
    <McpAuthStatus browserOnlyNote={browserOnlyNote} />
  );
});

McpConnectionStatus.displayName = 'McpConnectionStatus';

export default McpConnectionStatus;
