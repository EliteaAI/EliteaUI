import { useCallback, useEffect, useMemo, useRef } from 'react';

import { useSelector } from 'react-redux';

import { useSocket } from '@/[fsd]/features/auth/lib/hooks';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { eliteaApi } from '@/api/eliteaApi.js';
import { useLazyToolkitTypesQuery } from '@/api/toolkits';
import { sioEvents } from '@/common/constants';

import { useGetCurrentMCPSchemas } from './useGetCurrentMCPSchemas.hooks';

// Module-level Map to track ongoing fetches by projectId
// Prevents duplicate API calls when multiple components use this hook simultaneously
const pendingFetches = new Map();

let lastHandledMcpStatusEvent;

export const useGetCurrentToolkitSchemas = ({ skip, isMCP } = {}) => {
  const projectId = useSelectedProjectId();
  const [getToolkitTypes, { isFetching }] = useLazyToolkitTypesQuery();
  const toolkitSchemas = useSelector(state => state.applications.toolkitSchemas);
  const hasFetchedRef = useRef(false);
  const {
    mcpSchemas,
    fetchMcpSchemas,
    isFetching: isFetchingMcpSchemas,
    isSettled: areMcpSchemasSettled,
  } = useGetCurrentMCPSchemas({ isMCP: !skip });

  useEffect(() => {
    const shouldFetch = !skip && !Object.keys(toolkitSchemas || {}).length;

    if (shouldFetch && !pendingFetches.has(projectId) && !hasFetchedRef.current) {
      hasFetchedRef.current = true;
      const fetchPromise = getToolkitTypes({ projectId })
        .unwrap()
        .finally(() => {
          pendingFetches.delete(projectId);
        });
      pendingFetches.set(projectId, fetchPromise);
    }
  }, [getToolkitTypes, projectId, skip, toolkitSchemas]);

  const handleMCPStatusEvent = useCallback(
    event => {
      if (!isMCP || event === lastHandledMcpStatusEvent) return;
      lastHandledMcpStatusEvent = event;
      getToolkitTypes({ projectId });
      fetchMcpSchemas();
    },
    [fetchMcpSchemas, getToolkitTypes, isMCP, projectId],
  );

  useSocket(sioEvents.mcp_status, handleMCPStatusEvent);

  const selectToolkitTypesResult = useMemo(
    () => eliteaApi.endpoints.toolkitTypes.select({ projectId }),
    [projectId],
  );
  const { isSuccess, isError } = useSelector(selectToolkitTypesResult);
  const hasSharedRequestFinished = isSuccess || isError;
  const isAnswered =
    (hasSharedRequestFinished || !!Object.keys(toolkitSchemas || {}).length) &&
    (skip || areMcpSchemasSettled || !!Object.keys(mcpSchemas || {}).length);

  const hasEverBeenAnsweredRef = useRef(false);
  hasEverBeenAnsweredRef.current ||= isAnswered;
  const isSettled = hasEverBeenAnsweredRef.current;

  return {
    toolkitSchemas,
    mcpSchemas,
    isFetching: isFetching || isFetchingMcpSchemas,
    isSettled,
  };
};
