import { useCallback } from 'react';

import { StoredLoginHelpers } from '@/[fsd]/features/credentials/lib/helpers';
import { McpAuthHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import { useToast } from '@/[fsd]/shared/lib/hooks';
import { useUpdateConfigurationMutation } from '@/api/configurations';

// A Microsoft sign-in on a new form is held in the browser only; store it on the credential once it exists.
// preSaveLogin is set by the form's own sign-in, so a leftover browser token is never picked up.
export const useSaveLoginAfterCreate = () => {
  const { toastError } = useToast();
  const [updateConfiguration] = useUpdateConfigurationMutation();

  return useCallback(
    async (created, settings, preSaveLogin) => {
      if (!preSaveLogin || !created?.id || !created?.uuid) return;
      const config = StoredLoginHelpers.getStoredLoginConfig(created.type);
      if (!config) return;
      if (preSaveLogin !== StoredLoginHelpers.getLoginFingerprint(created.type, settings)) {
        // The orphan sits under the authority it was signed in with, the fingerprint's first entry
        const [signInAuthority] = JSON.parse(preSaveLogin);
        if (signInAuthority) McpAuthHelpers.removeToken(signInAuthority);
        toastError(
          'The credential was saved, but the login was not: its settings changed after you logged in.',
        );
        return;
      }
      const authority = StoredLoginHelpers.getCredentialAuthority(created.type, settings);
      const refreshToken = authority && McpAuthHelpers.getRefreshToken(authority);
      if (!refreshToken) return;
      try {
        await updateConfiguration({
          projectId: created.project_id,
          configId: created.id,
          body: StoredLoginHelpers.buildStoredLoginBody(created.data, refreshToken),
        }).unwrap();
        if (config.keepBrowserToken) McpAuthHelpers.moveToken(authority, `${created.uuid}:${authority}`);
        else McpAuthHelpers.removeToken(authority);
      } catch (error) {
        McpAuthHelpers.removeToken(authority);
        toastError(
          error?.data?.error || 'The credential was saved, but the login was not: open it and log in again.',
        );
      }
    },
    [updateConfiguration, toastError],
  );
};
