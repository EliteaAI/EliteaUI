import { memo } from 'react';

import { Navigate, useLocation } from 'react-router-dom';

import * as ProjectQualityHelpers from '@/[fsd]/features/project-quality/lib/helpers/projectQuality.helpers';
import RouteDefinitions from '@/routes';

// The old Complexity, Monitoring and Discoverability addresses open their tab of Project Quality; the list state in
// the query (period, search, sort, page) goes with it
const ProjectQualityRedirect = memo(props => {
  const { tab } = props;
  const { search, state } = useLocation();

  const params = new URLSearchParams(search);
  const tabParams = ProjectQualityHelpers.buildTabSearch(tab);
  tabParams.forEach((value, key) => params.set(key, value));
  const query = params.toString();

  return (
    <Navigate
      to={`${RouteDefinitions.ProjectQuality}${query ? `?${query}` : ''}`}
      state={state}
      replace
    />
  );
});

ProjectQualityRedirect.displayName = 'ProjectQualityRedirect';

export default ProjectQualityRedirect;
