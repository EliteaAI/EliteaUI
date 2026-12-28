import { useUserListQuery } from '@/api/admin';
import { PERMISSIONS } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';

// The owner and one more row are enough to know whether anyone else is in the project
const PROBE_PAGE_SIZE = 2;

export const usePrivateProjectGuests = (projectId, isPrivateProject) => {
  const { checkPermission, permissionsLoaded } = useCheckPermission();
  const canView = checkPermission(PERMISSIONS.users.view);

  const { currentData, isError } = useUserListQuery(
    { projectId, page: 0, pageSize: PROBE_PAGE_SIZE },
    { skip: !projectId || !isPrivateProject || !canView, refetchOnMountOrArgChange: true },
  );

  return {
    hasGuests: isPrivateProject && currentData?.total > 1,
    isResolved: !isPrivateProject || Boolean(currentData) || isError || (permissionsLoaded && !canView),
  };
};
