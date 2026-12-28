import { memo } from 'react';

import { McpSavedLoginHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import McpAuthStatus from '@/[fsd]/features/mcp/ui/McpAuthStatus';
import McpToolkitLoginStatus from '@/[fsd]/features/mcp/ui/McpToolkitLoginStatus';

const McpConnectionStatus = memo(props => {
  const { settings, schema, browserOnlyNote, onLoginChange, onToolsLoaded, disabled = false } = props;

  const { mcp_server_url: catalogueUrl, refresh_supported: isRefreshSupported = true } =
    schema?.metadata ?? {};
  const { toolkitPagePath, onSelectLogin, onBusyChange } = props;
  const hasUsableLogin = isRefreshSupported && McpSavedLoginHelpers.hasLinkedMcpLogin(settings);

  return hasUsableLogin || catalogueUrl ? (
    <McpToolkitLoginStatus
      schema={schema}
      toolkitPagePath={toolkitPagePath}
      onSelectLogin={onSelectLogin}
      onBusyChange={onBusyChange}
      onLoginChange={onLoginChange}
      onToolsLoaded={onToolsLoaded}
      disabled={disabled}
    />
  ) : (
    <McpAuthStatus
      browserOnlyNote={browserOnlyNote}
      disabled={disabled}
    />
  );
});

McpConnectionStatus.displayName = 'McpConnectionStatus';

export default McpConnectionStatus;
