import { memo } from 'react';

import { McpSavedLoginHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import McpAuthStatus from '@/[fsd]/features/mcp/ui/McpAuthStatus';
import McpToolkitLoginStatus from '@/[fsd]/features/mcp/ui/McpToolkitLoginStatus';

const McpConnectionStatus = memo(props => {
  const {
    settings,
    schema,
    browserOnlyNote,
    toolkitPagePath,
    onSelectLogin,
    onBusyChange,
    onLoginChange,
    onToolsLoaded,
  } = props;

  const { mcp_server_url: catalogueUrl, refresh_supported: isRefreshSupported = true } =
    schema?.metadata ?? {};
  const hasUsableLogin = isRefreshSupported && McpSavedLoginHelpers.hasLinkedMcpLogin(settings);

  return hasUsableLogin || catalogueUrl ? (
    <McpToolkitLoginStatus
      schema={schema}
      toolkitPagePath={toolkitPagePath}
      onSelectLogin={onSelectLogin}
      onBusyChange={onBusyChange}
      onLoginChange={onLoginChange}
      onToolsLoaded={onToolsLoaded}
    />
  ) : (
    <McpAuthStatus browserOnlyNote={browserOnlyNote} />
  );
});

McpConnectionStatus.displayName = 'McpConnectionStatus';

export default McpConnectionStatus;
