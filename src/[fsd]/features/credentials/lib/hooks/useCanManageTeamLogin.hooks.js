import { PERMISSIONS } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';

/**
 * Whether the user may log in or out on a team credential: project editors and admins may, Viewers may not.
 * The one place this rule lives; the server enforces the same rule, so a change goes here and there.
 * A personal credential is its owner's, so each caller adds its own "is private" check on top.
 *
 * @returns {{ canManageTeamLogin: boolean, permissionsLoaded: boolean }} `permissionsLoaded` is false while the
 *   permission list loads, when an editor or admin still reads as denied
 */
export const useCanManageTeamLogin = () => {
  const { checkPermission, permissionsLoaded } = useCheckPermission();
  return { canManageTeamLogin: checkPermission(PERMISSIONS.configuration.update), permissionsLoaded };
};
