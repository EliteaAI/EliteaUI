import { useCallback, useMemo, useState } from 'react';

import { useSelector } from 'react-redux';

import { StoredLoginConstants } from '@/[fsd]/features/credentials/lib/constants';
import { StoredLoginHelpers } from '@/[fsd]/features/credentials/lib/helpers';
import { useCanManageTeamLogin } from '@/[fsd]/features/credentials/lib/hooks';
import { McpAuthHelpers, useConfigOAuthModal } from '@/[fsd]/features/mcp';
import { useToast } from '@/[fsd]/shared/lib/hooks';
import {
  useGetConfigurationsByTypeQuery,
  useTestConfigurationConnectionMutation,
} from '@/api/configurations';
import { useLogoutMcpSavedLoginMutation } from '@/api/mcpOAuth';

/**
 * Login bar for credentials whose login the server keeps (#7917); "Connected" = a saved login validation accepts.
 *
 * @param {Object} options
 * @param {string} options.configurationType - credential type, e.g. 'outlook'
 * @param {Object} options.credentialRef - toolkit setting pointing at the credential ({ elitea_title, private })
 * @param {number} options.projectId - page project
 * @param {(credential: Object, errorData: Object) => string} options.getAuthority - login authority, shown in the modal
 * @param {boolean} [options.loginExpired=false] - validation reported the saved login needs authorization
 * @param {Function} [options.onLoginChange] - called after login or logout (re-runs toolkit validation)
 */
export const useStoredOAuthLogin = ({
  configurationType,
  credentialRef,
  projectId,
  getAuthority,
  loginExpired = false,
  onLoginChange,
}) => {
  const { personal_project_id } = useSelector(state => state.user);
  const { toastSuccess, toastError } = useToast();
  const { canManageTeamLogin } = useCanManageTeamLogin();
  const [isBusy, setIsBusy] = useState(false);

  const eliteaTitle = credentialRef?.elitea_title;
  const credProjectId = credentialRef?.private ? personal_project_id : projectId;
  // Everyone runs on a team credential's login, so Viewers may not log in or out (the server enforces it)
  const canManageLogin = Boolean(credentialRef?.private) || canManageTeamLogin;

  // Exact title lookup, the request the chat and card login state read too: a project can hold more
  // credentials of a type than one page, and refetching it refreshes theirs as well
  const { data, refetch } = useGetConfigurationsByTypeQuery(
    { projectId: credProjectId, type: configurationType, params: { elitea_title: eliteaTitle } },
    { skip: !eliteaTitle || !credProjectId },
  );
  const credential = useMemo(
    () => data?.items?.find(item => item.elitea_title === eliteaTitle),
    [data, eliteaTitle],
  );

  const isConnected = StoredLoginHelpers.hasSavedLogin(credential) && !loginExpired;
  const account = StoredLoginHelpers.getSavedLoginAccount(credential);

  const [testConnection] = useTestConfigurationConnectionMutation();
  const [logoutSavedLogin] = useLogoutMcpSavedLoginMutation();

  const onSaved = useCallback(() => {
    // The save happens inside the token exchange, which no cache tag covers: reload the credential
    refetch?.();
    toastSuccess(StoredLoginConstants.LOGIN_SAVED_MESSAGE);
    onLoginChange?.();
  }, [refetch, toastSuccess, onLoginChange]);

  const configOAuth = useConfigOAuthModal({
    onSaved,
    // Success is reported by onSaved, after the server saved the login
    showSuccessToast: false,
    // A private credential lives in the personal project: the exchange and save run there
    projectId: credProjectId,
    credentials: {
      client_id: credential?.data?.client_id,
      // The secret stays on the server; the modal only needs to know one is stored
      has_mcp_client_secret: Boolean(credential?.data?.client_secret),
      scopes: credential?.data?.scopes,
      oauth_app_id: credential?.data?.oauth_app_id,
      credential_type: configurationType,
      configuration_uuid: credential?.uuid,
      configuration_project_id: credential?.uuid ? credential.project_id : undefined,
    },
    saveLogin: StoredLoginHelpers.buildSaveLogin(credential),
  });

  const login = useCallback(async () => {
    if (!credential || isBusy || !canManageLogin) return;
    setIsBusy(true);
    try {
      await testConnection({
        projectId: credProjectId,
        configType: configurationType,
        body: { ...credential.data, configuration_uuid: credential.uuid },
      }).unwrap();
      toastSuccess('The connection is OK!');
    } catch (error) {
      if (error?.status === 401 && error?.data?.requires_authorization) {
        const authority = getAuthority(credential, error.data);
        configOAuth.handleConfigAuthRequired(error.data, authority, `${credential.uuid}:${authority}`);
      } else {
        toastError(error?.data?.message || 'The connection test failed.');
      }
    } finally {
      setIsBusy(false);
    }
  }, [
    credential,
    isBusy,
    canManageLogin,
    testConnection,
    credProjectId,
    configurationType,
    getAuthority,
    configOAuth,
    toastSuccess,
    toastError,
  ]);

  const logout = useCallback(async () => {
    if (!credential || !canManageLogin) return;
    setIsBusy(true);
    try {
      await logoutSavedLogin({
        projectId: credProjectId,
        configurationUuid: credential.uuid,
        credentialType: configurationType,
      }).unwrap();
      // A browser token left from before the server-side sign-in must not outlive the logout
      const authority = getAuthority(credential, {});
      if (authority) McpAuthHelpers.logout(`${credential.uuid}:${authority}`);
      toastSuccess('You have successfully logged out!');
      onLoginChange?.();
    } catch (error) {
      toastError(error?.data?.error_description || 'Could not remove the login from the credential.');
    } finally {
      setIsBusy(false);
    }
  }, [
    credential,
    canManageLogin,
    logoutSavedLogin,
    credProjectId,
    configurationType,
    getAuthority,
    toastError,
    toastSuccess,
    onLoginChange,
  ]);

  return {
    credential,
    hasCredential: Boolean(credential),
    credentialTitle: eliteaTitle,
    isConnected,
    account,
    isBusy,
    canManageLogin,
    login,
    logout,
    modalProps: configOAuth.getModalProps(),
  };
};
