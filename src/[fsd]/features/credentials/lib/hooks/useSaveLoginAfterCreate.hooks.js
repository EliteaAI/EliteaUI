import { useCallback } from 'react';

import { StoredLoginHelpers } from '@/[fsd]/features/credentials/lib/helpers';
import { McpAuthHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import { useToast } from '@/[fsd]/shared/lib/hooks';
import { useUpdateConfigurationMutation } from '@/api/configurations';

// A Microsoft sign-in on a new form is held in the browser only; store it on the credential once it exists.
export const useSaveLoginAfterCreate = () => {
  const { toastError } = useToast();
  const [updateConfiguration] = useUpdateConfigurationMutation();

  return useCallback(
    async (created, settings) => {
      if (!created?.id || !created?.uuid || !StoredLoginHelpers.getStoredLoginConfig(created.type)) return;
      const authority = StoredLoginHelpers.getCredentialAuthority(created.type, settings);
      const refreshToken = authority && McpAuthHelpers.getRefreshToken(authority);
      if (!refreshToken) return;
      try {
        await updateConfiguration({
          projectId: created.project_id,
          configId: created.id,
          body: StoredLoginHelpers.buildStoredLoginBody(created.data, refreshToken),
        }).unwrap();
        McpAuthHelpers.moveToken(authority, `${created.uuid}:${authority}`);
      } catch (error) {
        McpAuthHelpers.logout(authority);
        toastError(
          error?.data?.error || 'The credential was saved, but the login was not: open it and log in again.',
        );
      }
    },
    [updateConfiguration, toastError],
  );
};
