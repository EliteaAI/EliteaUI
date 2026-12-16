import { useMemo } from 'react';

import { StoredLoginHelpers } from '@/[fsd]/features/credentials/lib/helpers';
import { useStoredLoginState } from '@/[fsd]/features/credentials/lib/hooks';
import { ChatParticipantType } from '@/common/constants';

const NO_ENTRIES = [];

const toEntry = (toolkitType, settings) => {
  const config = StoredLoginHelpers.getCardStoredLoginConfig(toolkitType);
  const credentialRef = config ? settings?.[config.settingsKey] : undefined;
  return credentialRef?.elitea_title ? { toolkitType, credentialRef } : null;
};

/**
 * Outlook, MS Teams, SharePoint and Dataverse sign-in of a chat participant: the toolkit itself, or the
 * toolkits an agent or pipeline uses. Same "Connected" rule as the toolkit page.
 */
export const useParticipantStoredLogin = ({ participant, originalDetails, entity_meta, type }) => {
  const entries = useMemo(() => {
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

  const { items, firstLoggedOut } = useStoredLoginState({ entries, projectId: entity_meta?.project_id });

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
  };
};
