import { useMemo } from 'react';

import { useSelector } from 'react-redux';

import { StoredLoginHelpers } from '@/[fsd]/features/credentials/lib/helpers';
import { useCanManageTeamLogin } from '@/[fsd]/features/credentials/lib/hooks';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';

// A chat sign-in on a credential that keeps its login on the server is saved there; no token reaches the
// browser and the resumed run gets it injected (#7917)
export const useChatStoredLogin = ({ toolkitType, resourceMetadata }) => {
  const { personal_project_id } = useSelector(state => state.user);
  const { canManageTeamLogin } = useCanManageTeamLogin();
  const selectedProjectId = useSelectedProjectId();

  const config = StoredLoginHelpers.getChatStoredLoginConfig(toolkitType);
  const configurationUuid = resourceMetadata?.configuration_uuid;
  const credProjectId = resourceMetadata?.configuration_project_id;

  // Only admins may set a team credential's login; for a credential of another project the server decides
  const isPrivate = credProjectId === personal_project_id;
  const isPrecheckedViewer =
    !isPrivate && String(credProjectId) === String(selectedProjectId) && !canManageTeamLogin;
  const isEnabled = Boolean(config && configurationUuid && credProjectId) && !isPrecheckedViewer;

  return useMemo(
    () => ({
      isEnabled,
      // The exchange and save run in the credential's own project
      projectId: isEnabled ? credProjectId : undefined,
      saveLogin: isEnabled ? { configurationUuid, credentialType: config.configurationType } : undefined,
    }),
    [isEnabled, credProjectId, configurationUuid, config],
  );
};
