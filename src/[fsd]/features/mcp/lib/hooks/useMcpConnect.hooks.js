import { useCallback, useMemo, useRef, useState } from 'react';

import { useSelector } from 'react-redux';

import { credentialsListQueryArgs } from '@/[fsd]/features/credentials/lib/helpers/credentialsList.helpers';
import { McpSavedLoginConstants } from '@/[fsd]/features/mcp/lib/constants';
import { McpSavedLoginHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import { useToast } from '@/[fsd]/shared/lib/hooks';
import { useCreateConfigurationMutation, useLazyGetConfigurationsListQuery } from '@/api/configurations';
import { buildErrorMessage } from '@/common/utils';

import { useMcpAuthCheck } from './useMcpAuthCheck.hooks';

const NO_SIGN_IN_NEEDED = 'This server answered without a sign-in, so no MCP login is needed.';

// Finds or creates the login of a pre-configured server and hands it over; signing in stays with the status bar
export const useMcpConnect = ({ values, serverName, projectId, onLoginReady }) => {
  const { personal_project_id } = useSelector(state => state.user);
  const { toastSuccess, toastError } = useToast();
  const [getLogins] = useLazyGetConfigurationsListQuery();
  const [createLogin] = useCreateConfigurationMutation();
  const [isPreparing, setIsPreparing] = useState(false);
  const isPrivateRef = useRef(true);

  const serverUrl = values?.settings?.url;
  const linkedRef = values?.settings?.mcp_login_configuration;

  const prepareLogin = useCallback(async () => {
    const isPrivate = isPrivateRef.current;
    const loginProjectId = isPrivate ? personal_project_id : projectId;
    // A colleague's private login is matched by name, so this user's own one must carry the same name
    const sharedName = McpSavedLoginHelpers.isColleaguesLogin(linkedRef, personal_project_id)
      ? linkedRef.elitea_title
      : undefined;
    const type = McpSavedLoginConstants.MCP_LOGIN_TYPE;

    setIsPreparing(true);
    try {
      const list = await getLogins(
        credentialsListQueryArgs({ projectId: loginProjectId, section: 'credentials', type }),
      ).unwrap();
      const logins = (list?.items ?? []).filter(item => item.type === type);
      let login = sharedName ? undefined : McpSavedLoginHelpers.findLoginForServer(logins, serverUrl);
      if (!login) {
        const name = sharedName
          ? { label: sharedName, elitea_title: sharedName }
          : McpSavedLoginHelpers.nameNewLogin(serverName, logins);
        login = await createLogin({
          projectId: loginProjectId,
          body: { ...name, type, data: { url: serverUrl }, shared: false },
        }).unwrap();
      }
      onLoginReady(McpSavedLoginHelpers.toLoginRef(login, isPrivate, loginProjectId));
    } catch (error) {
      toastError(buildErrorMessage(error) || 'Could not prepare the MCP login.');
    } finally {
      setIsPreparing(false);
    }
  }, [
    personal_project_id,
    projectId,
    linkedRef,
    getLogins,
    createLogin,
    serverUrl,
    serverName,
    onLoginReady,
    toastError,
  ]);

  const valuesWithoutLogin = useMemo(
    () => ({ ...values, settings: { ...values?.settings, mcp_login_configuration: undefined } }),
    [values],
  );
  const { runAuthCheck, isRunning } = useMcpAuthCheck({
    toolkitId: values?.id,
    values: valuesWithoutLogin,
    onMcpAuthRequired: prepareLogin,
    onSuccess: () => toastSuccess(NO_SIGN_IN_NEEDED),
    withoutBrowserTokens: true,
  });

  const connect = useCallback(
    ({ isPrivate }) => {
      isPrivateRef.current = isPrivate;
      runAuthCheck();
    },
    [runAuthCheck],
  );

  return { connect, isConnecting: isRunning || isPreparing };
};
