import { useMemo } from 'react';

import { useSelector } from 'react-redux';

import { McpSavedLoginConstants } from '@/[fsd]/features/mcp/lib/constants';
import { McpSavedLoginHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import { useGetConfigurationsByTypeQuery } from '@/api/configurations';

export const useLinkedMcpLogin = ({ loginRef, projectId }) => {
  const { personal_project_id } = useSelector(state => state.user);
  // A private login lives in the user's personal project; a team one is shared, so Viewers may not change it (server-enforced)
  const credProjectId = loginRef?.private ? personal_project_id : projectId;

  const { data, refetch, isLoading } = useGetConfigurationsByTypeQuery(
    // Exact title lookup: a project can hold more mcp_login credentials than one page
    {
      projectId: credProjectId,
      type: McpSavedLoginConstants.MCP_LOGIN_TYPE,
      params: { elitea_title: loginRef?.elitea_title },
    },
    { skip: !McpSavedLoginHelpers.isMcpLoginRef(loginRef) || !credProjectId },
  );
  const credential = useMemo(
    () =>
      McpSavedLoginHelpers.isMcpLoginRef(loginRef)
        ? data?.items?.find(item =>
            loginRef.elitea_title
              ? item.elitea_title === loginRef.elitea_title
              : item.uuid === loginRef.configuration_uuid,
          )
        : undefined,
    [data, loginRef],
  );

  return { credential, credProjectId, refetch, isLoading };
};
