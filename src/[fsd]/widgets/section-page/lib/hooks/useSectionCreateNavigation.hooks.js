import { useCallback } from 'react';

import { useNavigate } from 'react-router-dom';

import { SECTION_MODES, SECTION_PAGE_CONFIG } from '@/[fsd]/widgets/section-page/lib/constants';
import { SearchParams, ViewMode } from '@/common/constants';

export const useSectionCreateNavigation = sectionKey => {
  const navigate = useNavigate();
  const { title, listRoute, createRoute, entityLabel } = SECTION_PAGE_CONFIG[sectionKey];

  const navigateToCreate = useCallback(
    (extraState = {}, navigateOptions) => {
      const isEvent =
        typeof extraState?.preventDefault === 'function' ||
        typeof extraState?.persist === 'function' ||
        extraState?.nativeEvent != null;
      const navigationState = isEvent ? {} : extraState;
      const search = `${SearchParams.ViewMode}=${ViewMode.Owner}`;
      navigate(
        { pathname: createRoute, search },
        {
          ...navigateOptions,
          state: {
            ...navigationState,
            routeStack: [
              {
                breadCrumb: title,
                pagePath: `${listRoute}/${SECTION_MODES.project}?${search}`,
              },
              {
                breadCrumb: `New ${entityLabel}`,
                viewMode: ViewMode.Owner,
                pagePath: `${createRoute}?${search}`,
              },
            ],
          },
        },
      );
    },
    [createRoute, entityLabel, listRoute, navigate, title],
  );

  return { navigateToCreate };
};
