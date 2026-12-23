import { useMemo } from 'react';

import { useSearchParams } from 'react-router-dom';

import { useCapabilityDiscoverySettingsQuery } from '@/[fsd]/features/settings/api';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { useGetPlatformSettingsQuery } from '@/api/platformSettings';
import useCheckPermission from '@/hooks/useCheckPermission';

import { TAB_SEARCH_PARAM } from '../constants/projectQuality.constants';
import { getVisibleTabs, resolveTab } from '../helpers/projectQuality.helpers';

// The tabs the user may open and the open one. `isLoading` holds while a flag that decides a tab is still unknown, so
// a deep link to a tab is not sent to Overview before its flag arrives.
export const useProjectQualityTabs = () => {
  const projectId = useSelectedProjectId();
  const [searchParams] = useSearchParams();
  const { checkPermission } = useCheckPermission();
  const { data: platformSettings, isLoading: isPlatformLoading } = useGetPlatformSettingsQuery();
  const { data: discoverySettings, isLoading: isDiscoveryLoading } = useCapabilityDiscoverySettingsQuery(
    { projectId },
    { skip: !projectId },
  );

  const complexityEnabled = platformSettings?.complexity_enabled === true;
  const discoveryAvailable = discoverySettings?.available === true;

  const tabs = useMemo(
    () => getVisibleTabs({ checkPermission, complexityEnabled, discoveryAvailable }),
    [checkPermission, complexityEnabled, discoveryAvailable],
  );
  const isLoading = isPlatformLoading || isDiscoveryLoading;
  const asked = searchParams.get(TAB_SEARCH_PARAM);
  const tab = resolveTab(asked, tabs);

  return { tabs, tab, asked, isLoading };
};
