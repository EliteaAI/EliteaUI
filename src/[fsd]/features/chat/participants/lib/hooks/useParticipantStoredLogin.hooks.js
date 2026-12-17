import { useCallback, useMemo } from 'react';

import { useDispatch } from 'react-redux';

import { StoredLoginHelpers } from '@/[fsd]/features/credentials/lib/helpers';
import { useStoredLoginState } from '@/[fsd]/features/credentials/lib/hooks';
import { eliteaApi } from '@/api/eliteaApi';
import { TAG_TYPE_DETAILS_TOOLKITS } from '@/api/toolkits';
import { ChatParticipantType } from '@/common/constants';

const NO_ENTRIES = [];
const NO_ERRORS = [];

const toEntry = (toolkitType, settings) => {
  const config = StoredLoginHelpers.getCardStoredLoginConfig(toolkitType);
  const credentialRef = config ? settings?.[config.settingsKey] : undefined;
  return credentialRef?.elitea_title ? { toolkitType, credentialRef } : null;
};

// Validation rejected the login of this credential: its saved login must not count as connected
const isRejectedByValidation = (entry, authorizationErrors) =>
  authorizationErrors.some(
    error =>
      error.configuration_title === entry.credentialRef.elitea_title &&
      (!error.configuration_type || error.configuration_type === entry.toolkitType),
  );

/**
 * Outlook, MS Teams, SharePoint and Dataverse sign-in of a chat participant: the toolkit itself, or the
 * toolkits an agent or pipeline uses. Same "Connected" rule as the toolkit page.
 */
export const useParticipantStoredLogin = ({
  participant,
  originalDetails,
  entity_meta,
  type,
  authorizationErrors = NO_ERRORS,
}) => {
  const dispatch = useDispatch();

  const baseEntries = useMemo(() => {
    if (type === ChatParticipantType.Toolkits) {
      const entry = toEntry(participant.entity_settings?.toolkit_type, originalDetails?.settings);
      return entry ? [entry] : NO_ENTRIES;
    }
    if (type !== ChatParticipantType.Applications && type !== ChatParticipantType.Pipelines) {
      return NO_ENTRIES;
    }
    const found = (originalDetails?.version_details?.tools || [])
      .map(tool => toEntry(tool?.type, tool?.settings))
      .filter(Boolean);
    return found.length ? found : NO_ENTRIES;
  }, [
    type,
    participant.entity_settings?.toolkit_type,
    originalDetails?.settings,
    originalDetails?.version_details?.tools,
  ]);

  const entries = useMemo(
    () =>
      baseEntries.length && authorizationErrors.length
        ? baseEntries.map(entry => ({
            ...entry,
            loginExpired: isRejectedByValidation(entry, authorizationErrors),
          }))
        : baseEntries,
    [baseEntries, authorizationErrors],
  );

  const { items, firstLoggedOut } = useStoredLoginState({ entries, projectId: entity_meta?.project_id });

  const entityId = entity_meta?.id;
  const projectId = entity_meta?.project_id;
  const versionId = participant.entity_settings?.version_id;

  // The same tags the validation queries provide: invalidating them runs the validation again
  const revalidate = useCallback(() => {
    if (!entityId || !projectId) return;
    if (type === ChatParticipantType.Toolkits) {
      dispatch(eliteaApi.util.invalidateTags([{ type: TAG_TYPE_DETAILS_TOOLKITS, id: entityId }]));
    } else if (versionId) {
      dispatch(
        eliteaApi.util.invalidateTags([
          { type: 'ApplicationValidation', id: `${projectId}-${entityId}-${versionId}` },
        ]),
      );
    }
  }, [dispatch, type, entityId, projectId, versionId]);

  // A toolkit participant shows its connection next to its name; an agent or pipeline only warns
  const ownItem = type === ChatParticipantType.Toolkits ? items.find(item => item.isApplicable) : undefined;

  return {
    storedLoginConnection: ownItem ? { isConnected: ownItem.isConnected } : null,
    storedLoginLoggedOut: firstLoggedOut
      ? {
          toolkitType: firstLoggedOut.toolkitType,
          label: firstLoggedOut.label,
          credentialRef: firstLoggedOut.credentialRef,
        }
      : null,
    revalidate,
  };
};
