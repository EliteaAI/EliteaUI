import { useMemo } from 'react';

import { useSelector } from 'react-redux';

import { StoredLoginHelpers } from '@/[fsd]/features/credentials/lib/helpers';
import { useCanManageTeamLogin } from '@/[fsd]/features/credentials/lib/hooks';
import { useToast } from '@/[fsd]/shared/lib/hooks';
import { useLogoutMcpSavedLoginMutation } from '@/api/mcpOAuth';

/**
 * Credential-page counterpart of the toolkit bar: a saved credential's login is kept on the server (#7917).
 * @param {Object} options
 * @param {Object} options.credential - credential as loaded by the page ({ id, uuid, project_id, type, data, meta })
 */
export const useCredentialPageStoredLogin = ({ credential }) => {
  const { personal_project_id } = useSelector(state => state.user);
  const { toastError } = useToast();
  const { canManageTeamLogin } = useCanManageTeamLogin();
  const [logoutSavedLogin] = useLogoutMcpSavedLoginMutation();

  // Jira/Confluence keep a login only in their Sign in mode; the saved data says which mode they are in
  const isStoredLoginType = Boolean(
    StoredLoginHelpers.getCredentialFormLoginConfig(credential?.type, credential?.data),
  );
  const isSaved = Boolean(credential?.id && credential?.uuid && credential?.project_id);
  const isPrivate = Boolean(personal_project_id) && credential?.project_id === personal_project_id;
  // Everyone runs on a team credential's login, so Viewers may not log in or out (the server enforces it)
  const canManageLogin = isPrivate || canManageTeamLogin;
  const enabled = isStoredLoginType && isSaved;
  const hasStoredLogin = enabled && StoredLoginHelpers.hasSavedLogin(credential);
  const account = enabled ? StoredLoginHelpers.getSavedLoginAccount(credential) : '';
  const loginExpired = enabled && StoredLoginHelpers.isSavedLoginExpired(credential);
  const saveLogin = enabled ? StoredLoginHelpers.buildSaveLogin(credential) : undefined;

  return useMemo(
    () => ({
      enabled,
      hasStoredLogin,
      account,
      loginExpired,
      canManageLogin,
      saveLogin,
      // Returns false when the saved login could not be removed, so the caller can keep the dialog open
      removeLogin: async () => {
        if (!hasStoredLogin) return true;
        if (!canManageLogin) return false;
        try {
          await logoutSavedLogin({
            projectId: credential.project_id,
            configurationUuid: credential.uuid,
            credentialType: credential.type,
          }).unwrap();
          return true;
        } catch (error) {
          toastError(error?.data?.error_description || 'Could not remove the login from the credential.');
          return false;
        }
      },
    }),
    [
      enabled,
      hasStoredLogin,
      account,
      loginExpired,
      canManageLogin,
      saveLogin,
      logoutSavedLogin,
      credential,
      toastError,
    ],
  );
};
