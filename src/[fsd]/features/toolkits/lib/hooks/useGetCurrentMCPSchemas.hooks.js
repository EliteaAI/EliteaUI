import { useCallback, useEffect, useMemo, useRef } from 'react';

import { useSelector } from 'react-redux';

import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { eliteaApi } from '@/api/eliteaApi.js';
import { useLazyToolkitTypesQuery } from '@/api/toolkits';

// Module-level Map to track ongoing MCP fetches by projectId
// Prevents duplicate API calls when multiple components use this hook simultaneously
const pendingMCPFetches = new Map();

export const useGetCurrentMCPSchemas = ({ isMCP, refetch } = {}) => {
  const projectId = useSelectedProjectId();
  const [getToolkitTypes, { isFetching }] = useLazyToolkitTypesQuery();
  const mcpSchemas = useSelector(state => state.applications.mcpSchemas);
  const hasFetchedRef = useRef(false);

  const selectMcpSchemasResult = useMemo(
    () => eliteaApi.endpoints.toolkitTypes.select({ projectId, params: { mcp: true } }),
    [projectId],
  );
  const { isSuccess: isAnswered, isError } = useSelector(selectMcpSchemasResult);

  const fetchMcpSchemas = useCallback(
    () => getToolkitTypes({ projectId, params: { mcp: true } }),
    [getToolkitTypes, projectId],
  );

  useEffect(() => {
    const cacheKey = `${projectId}-mcp`;

    if (isMCP && !isAnswered && !pendingMCPFetches.has(cacheKey) && !hasFetchedRef.current) {
      hasFetchedRef.current = true;
      const fetchPromise = fetchMcpSchemas()
        .unwrap()
        .catch(() => undefined)
        .finally(() => {
          pendingMCPFetches.delete(cacheKey);
        });
      pendingMCPFetches.set(cacheKey, fetchPromise);
    }
  }, [fetchMcpSchemas, projectId, isMCP, isAnswered]);

  useEffect(() => {
    if (refetch) {
      fetchMcpSchemas();
    }
  }, [refetch, fetchMcpSchemas]);

  return {
    mcpSchemas,
    isFetching,
    isSettled: isAnswered || isError,
    fetchMcpSchemas,
  };
};
