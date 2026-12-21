import { useCallback } from 'react';

import { useSyncChatConfigParticipant } from '@/[fsd]/features/chat/participants/lib/hooks';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { useApplicationEditMutation } from '@/api/applications';
import { buildErrorMessage } from '@/common/utils';

/**
 * Saves only the name and description of an agent or pipeline. They belong to the application, not to a
 * version, so no version is sent: the version the user is looking at stays as it is.
 * Not exported from the hooks barrel: it uses chat hooks that import that barrel.
 *
 * Resolves to true when saved (or when there was nothing to save), false when the request failed (toasted).
 */
export const useSaveApplicationNameDescription = () => {
  const projectId = useSelectedProjectId();
  const { toastError } = useToast();
  const [editApplication] = useApplicationEditMutation();
  const { syncParticipant } = useSyncChatConfigParticipant({ projectId });

  return useCallback(
    async ({ applicationId, name, description, agentType }) => {
      const trimmedName = typeof name === 'string' ? name.trim() : '';
      const body = {
        ...(trimmedName ? { name: trimmedName } : {}),
        ...(description != null ? { description } : {}),
      };
      if (Object.keys(body).length === 0) return true;

      const { error } = await editApplication({ projectId, id: applicationId, ...body });
      if (error) {
        toastError(buildErrorMessage(error));
        return false;
      }
      if (trimmedName) syncParticipant({ applicationId, newName: trimmedName, newAgentType: agentType });
      return true;
    },
    [editApplication, projectId, syncParticipant, toastError],
  );
};
