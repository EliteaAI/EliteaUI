import { useCallback, useState } from 'react';

import { useCanManageTeamLogin } from '@/[fsd]/features/credentials/lib/hooks';
import { McpAuthHelpers, McpSavedLoginHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import { useToast } from '@/[fsd]/shared/lib/hooks';
import { useLogoutMcpSavedLoginMutation } from '@/api/mcpOAuth';

import { useLinkedMcpLogin } from './useLinkedMcpLogin.hooks';
import { useMcpAuthCheck } from './useMcpAuthCheck.hooks';
import { extractMcpAuthMetadata } from './useMcpAuthModal.hooks';

// #7643 one admin sign-in for unattended runs; checked with NO browser tokens, so a 401 means "not saved yet"
export const useMcpSavedLogin = ({ values, projectId, onLoginChange, onLoginSaved }) => {
  const { toastSuccess, toastError } = useToast();
  const { canManageTeamLogin } = useCanManageTeamLogin();
  const [authMetadata, setAuthMetadata] = useState(null);
  const loginRef = values?.settings?.mcp_login_configuration;
  const serverUrl = values?.settings?.url;
  const { credential, credProjectId, refetch, isLoading } = useLinkedMcpLogin({ loginRef, projectId });
  const canManageLogin = Boolean(loginRef?.private) || canManageTeamLogin;

  const matchesServer = McpSavedLoginHelpers.isLoginForServer(credential, serverUrl);
  const isConnected = McpSavedLoginHelpers.hasSavedMcpLogin(credential) && matchesServer;

  const onAuthRequired = useCallback(message => setAuthMetadata(extractMcpAuthMetadata(message)), []);
  const { runAuthCheck, isRunning } = useMcpAuthCheck({
    toolkitId: values?.id,
    values,
    onMcpAuthRequired: onAuthRequired,
    // Already authorized without a saved login (e.g. headers): nothing to save
    onSuccess: () => toastSuccess('The server answered without a sign-in; no saved login is needed.'),
    withoutBrowserTokens: true,
  });

  const [logoutSavedLogin, { isLoading: isLoggingOut }] = useLogoutMcpSavedLoginMutation();

  const login = useCallback(() => {
    if (!credential || !canManageLogin || !matchesServer) return;
    runAuthCheck();
  }, [credential, canManageLogin, matchesServer, runAuthCheck]);

  const logout = useCallback(async () => {
    if (!credential || !canManageLogin) return;
    try {
      await logoutSavedLogin({ projectId: credProjectId, configurationUuid: credential.uuid }).unwrap();
      toastSuccess('The saved login was removed.');
      onLoginChange?.();
    } catch (error) {
      toastError(error?.data?.error_description || 'Could not remove the saved login.');
    }
  }, [credential, canManageLogin, logoutSavedLogin, credProjectId, toastSuccess, toastError, onLoginChange]);

  const onSaved = useCallback(() => {
    // The save happens server-side in the token exchange, which no cache tag covers: reload the credential
    refetch();
    toastSuccess('Connected! The login is saved for scheduled and webhook runs.');
    onLoginChange?.();
    onLoginSaved?.();
  }, [refetch, toastSuccess, onLoginChange, onLoginSaved]);

  const closeModal = useCallback(() => setAuthMetadata(null), []);

  return {
    hasLoginRef: McpSavedLoginHelpers.isMcpLoginRef(loginRef),
    isLoading,
    credential,
    // #7917: the server keeps the account next to the login (meta); older logins kept it in data
    account: credential?.meta?.login?.account || credential?.data?.account,
    matchesServer,
    isConnected,
    isBusy: isRunning || isLoggingOut,
    canManageLogin,
    login,
    logout,
    modalProps: {
      open: Boolean(authMetadata),
      mcpAuthMetadata: authMetadata,
      serverUrl,
      // The exchange and save run where the credential lives (personal project for a private login)
      projectId: credProjectId,
      toolkitId: values?.id,
      toolkitType: McpAuthHelpers.isPrebuildMcpType(values?.type) ? values?.type : undefined,
      ...McpSavedLoginHelpers.getLoginOAuthClient(credential),
      title: 'Save login for unattended runs',
      saveLogin: credential ? { configurationUuid: credential.uuid } : undefined,
      onSaved,
      onClose: closeModal,
      onCancel: closeModal,
    },
  };
};
