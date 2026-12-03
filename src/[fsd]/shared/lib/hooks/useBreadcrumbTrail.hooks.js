import { useMemo } from 'react';

import { useLocation, useParams, useSearchParams } from 'react-router-dom';

import { BreadcrumbHelpers } from '@/[fsd]/shared/lib/helpers';
import { useApplicationDetailsQuery } from '@/api/applications';
import { useToolkitsDetailsQuery } from '@/api/toolkits.js';
import { SearchParams } from '@/common/constants.js';

import { useSelectedProjectId } from './useSelectedProject.hooks';

/**
 * Fully resolved breadcrumb trail for the current route, empty when the route declares no crumbs.
 * Entity name queries reuse the same cache keys as the detail pages so no extra request is issued.
 * Skill names are passed in by the page (`entityName`), since shared/ cannot query a feature's endpoint.
 * `currentLabel` replaces the label of the current crumb, for a page whose title is its own data.
 */
export const useBreadcrumbTrail = (options = {}) => {
  const { entityName: providedEntityName, currentLabel } = options;
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const projectId = useSelectedProjectId();
  const params = useParams();

  const trail = useMemo(() => BreadcrumbHelpers.resolveBreadcrumbTrail(pathname), [pathname]);
  const entityId = useMemo(() => BreadcrumbHelpers.getBreadcrumbEntityId(trail), [trail]);

  const isToolkit = !!params.toolkitId || !!params.mcpId || !!params.appId;
  const isSkill = !!params.skillId;
  const isAgent = !isToolkit && !isSkill && !!params.agentId;

  const { data: toolkitDetails } = useToolkitsDetailsQuery(
    { projectId, toolkitId: entityId },
    { skip: !isToolkit || !projectId || !entityId },
  );
  const { data: applicationDetails } = useApplicationDetailsQuery(
    { projectId, applicationId: entityId },
    { skip: !isAgent || !projectId || !entityId },
  );
  const entityName =
    providedEntityName ||
    toolkitDetails?.name ||
    applicationDetails?.name ||
    searchParams.get(SearchParams.Name) ||
    '';

  return useMemo(
    () => BreadcrumbHelpers.applyBreadcrumbLabels(trail, entityName, currentLabel),
    [trail, entityName, currentLabel],
  );
};

/**
 * Whether the current route declares a breadcrumb trail, without subscribing to the entity name query.
 */
export const useHasBreadcrumbTrail = () => {
  const { pathname } = useLocation();

  return useMemo(() => BreadcrumbHelpers.resolveBreadcrumbTrail(pathname).length > 0, [pathname]);
};
