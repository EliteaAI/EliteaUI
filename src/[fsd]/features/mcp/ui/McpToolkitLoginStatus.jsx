import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { useFormikContext } from 'formik';
import { useSelector } from 'react-redux';

import { McpSavedLoginHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import { useLoadToolsAfterLogin, useMcpConnect } from '@/[fsd]/features/mcp/lib/hooks';
import McpConnectButton from '@/[fsd]/features/mcp/ui/McpConnectButton';
import McpSavedLoginStatus from '@/[fsd]/features/mcp/ui/McpSavedLoginStatus';
import { useFormDirtyExcluding, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import AppLink from '@/[fsd]/shared/ui/app-link';

const McpToolkitLoginStatus = memo(props => {
  const { schema, onLoginChange, onToolsLoaded, disabled = false } = props;
  const { values: formValues } = useFormikContext();
  const values = useMemo(() => McpSavedLoginHelpers.withServerUrl(formValues, schema), [formValues, schema]);
  const { toolkitPagePath, onSelectLogin, onBusyChange } = props;
  const { personal_project_id } = useSelector(state => state.user);
  const isFormDirty = useFormDirtyExcluding();
  const projectId = useSelectedProjectId();
  const loadTools = useLoadToolsAfterLogin({ values, projectId, isFormDirty, onToolsLoaded });
  const [isLoginPending, setIsLoginPending] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const isPreconfigured = Boolean(schema?.metadata?.mcp_server_url);
  const linkedRef = values?.settings?.mcp_login_configuration;
  const isColleaguesLogin = McpSavedLoginHelpers.isColleaguesLogin(linkedRef, personal_project_id);

  const onLoginReady = useCallback(
    loginRef => {
      // A colleague's reference already resolves to this user's login of the same name: nothing to save
      if (!isColleaguesLogin) onSelectLogin?.(loginRef);
      setIsLoginPending(true);
    },
    [isColleaguesLogin, onSelectLogin],
  );
  const onLoginStarted = useCallback(() => setIsLoginPending(false), []);

  const { connect, isConnecting } = useMcpConnect({
    values,
    serverName: schema?.metadata?.mcp_server_name,
    projectId,
    onLoginReady,
  });

  const isBusy = isConnecting || isSigningIn;
  useEffect(() => onBusyChange?.(isBusy), [isBusy, onBusyChange]);

  const canConnect = isPreconfigured && Boolean(onSelectLogin);

  return (
    <McpSavedLoginStatus
      values={values}
      isLoginExpected={isPreconfigured}
      missingLoginText={
        canConnect
          ? 'No MCP login selected. Click Connect if this server needs a sign-in.'
          : 'No MCP login selected. If this server needs a sign-in, connect one on the toolkit page.'
      }
      missingLoginAction={
        canConnect ? (
          <McpConnectButton
            isPrivateOnly={isColleaguesLogin}
            isConnecting={isConnecting}
            disabled={disabled}
            onConnect={connect}
          />
        ) : (
          toolkitPagePath && <AppLink to={toolkitPagePath}>Open toolkit</AppLink>
        )
      }
      startLogin={isLoginPending}
      onLoginStarted={onLoginStarted}
      onBusyChange={setIsSigningIn}
      onLoginChange={onLoginChange}
      onLoginSaved={loadTools}
      disabled={disabled}
    />
  );
});

McpToolkitLoginStatus.displayName = 'McpToolkitLoginStatus';

export default McpToolkitLoginStatus;
