import { useMemo } from 'react';

import { useSelector } from 'react-redux';

import { StoredLoginHelpers } from '@/[fsd]/features/credentials/lib/helpers';
import { useGetConfigurationsByTypeQuery } from '@/api/configurations';
import { PERMISSIONS } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';

// Enough to find any credential of one type in the personal project; the list has no uuid filter
const CREDENTIAL_LOOKUP_LIMIT = 500;

/**
 * Whether the user may sign in or out of a Microsoft toolkit credential.
 *
 * A team credential is one shared account kept up by project editors and admins, so Viewers cannot sign in or out of it, on
 * every surface. A personal credential belongs to its owner, who may always do both. Where a surface does
 * not know which project the credential lives in, the personal project's list decides: a credential found
 * there is the user's own. Until that list answers, a credential counts as a team one.
 *
 * @param {Object} options
 * @param {string} [options.toolkitType] - credential type, e.g. 'outlook'. Other types are never blocked
 * @param {string} [options.credentialUuid] - the credential the sign-in is for. Without one nothing is blocked
 * @param {number|string} [options.credentialProjectId] - the project the credential lives in, when known
 * @returns {{ isBlocked: boolean, hint: string, isChecking: boolean }} `isChecking` is true while permissions
 *   or the credential lookup are still loading, so the block is not final yet
 */
export const useTeamLoginAccess = ({ toolkitType, credentialUuid, credentialProjectId } = {}) => {
  const { personal_project_id } = useSelector(state => state.user);
  const { checkPermission, permissionsLoaded } = useCheckPermission();

  const configurationType = StoredLoginHelpers.getStoredLoginConfig(toolkitType)?.configurationType;
  const appliesToCredential = Boolean(configurationType && credentialUuid);
  const canManageLogin = checkPermission(PERMISSIONS.configuration.update);
  const projectIsKnown = credentialProjectId !== undefined && credentialProjectId !== null;
  // Until the permission list loads an admin reads as denied, so there is nothing to look up yet
  const needsLookup = appliesToCredential && permissionsLoaded && !canManageLogin && !projectIsKnown;

  const { data, isFetching } = useGetConfigurationsByTypeQuery(
    { projectId: personal_project_id, type: configurationType, pageSize: CREDENTIAL_LOOKUP_LIMIT },
    { skip: !needsLookup || !personal_project_id },
  );

  const isOwnCredential = useMemo(() => {
    if (!appliesToCredential) return false;
    if (projectIsKnown) return String(credentialProjectId) === String(personal_project_id);
    return Boolean(data?.items?.some(item => item.uuid === credentialUuid));
  }, [appliesToCredential, projectIsKnown, credentialProjectId, personal_project_id, data, credentialUuid]);

  return useMemo(() => {
    const isBlocked = appliesToCredential && !canManageLogin && !isOwnCredential;
    // Neither answer is final while permissions or the lookup are loading: stay blocked rather than let a
    // team credential through, and tell callers to wait before they act on the block
    return {
      isBlocked,
      hint: isBlocked ? StoredLoginHelpers.MANAGE_LOGIN_HINT : '',
      isChecking: appliesToCredential && (!permissionsLoaded || (needsLookup && isFetching)),
    };
  }, [appliesToCredential, canManageLogin, isOwnCredential, needsLookup, isFetching, permissionsLoaded]);
};
