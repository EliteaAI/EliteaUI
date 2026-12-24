import { useCallback, useEffect, useRef } from 'react';

import { useDispatch } from 'react-redux';

import { McpAuthHelpers, McpToolsHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import { useToast } from '@/[fsd]/shared/lib/hooks';
import { patchCachedToolkitTools, useMcpSyncToolsMutation } from '@/api/toolkits';
import { PERMISSIONS } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';

const TOOLS_NOT_LOADED = 'Signed in, but the tools could not be loaded. Try Load Tools.';

export const useLoadToolsAfterLogin = ({ values, projectId, isFormDirty, onToolsLoaded }) => {
  const dispatch = useDispatch();
  const { toastWarning } = useToast();
  const { checkPermission } = useCheckPermission();
  const [mcpSyncTools] = useMcpSyncToolsMutation();
  const latestRef = useRef({});

  useEffect(() => {
    latestRef.current = { toolkitId: values?.id, url: values?.settings?.url, isFormDirty, onToolsLoaded };
  });

  return useCallback(async () => {
    if (!checkPermission(PERMISSIONS.toolkits.update)) return;

    const { id: toolkitId, settings = {} } = values ?? {};
    try {
      const response = await mcpSyncTools({
        projectId,
        url: settings.url,
        headers: settings.headers,
        timeout: settings.timeout || 60,
        ssl_verify: settings.ssl_verify,
        toolkit_type: McpAuthHelpers.isPrebuildMcpType(values?.type) ? values.type : undefined,
        mcp_login_configuration: settings.mcp_login_configuration,
        toolkit_id: toolkitId,
      }).unwrap();
      const { success, tools, tools_stored: isStored } = response?.result ?? response;
      if (!success) {
        toastWarning(TOOLS_NOT_LOADED);
        return;
      }
      const { current: latest } = latestRef;
      if (!tools?.length || latest.toolkitId !== toolkitId || latest.url !== settings.url) return;

      const availableTools = McpToolsHelpers.toAvailableTools(tools);
      if (isStored && !latest.isFormDirty) dispatch(patchCachedToolkitTools(toolkitId, availableTools));
      latest.onToolsLoaded?.(availableTools);
    } catch {
      toastWarning(TOOLS_NOT_LOADED);
    }
  }, [checkPermission, values, projectId, mcpSyncTools, dispatch, toastWarning]);
};
