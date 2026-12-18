import { useCallback } from 'react';

import {
  buildApplicationAttachment,
  buildToolkitAttachment,
} from '@/[fsd]/features/pipelines/tool-picker/lib/helpers/attachmentTool.helpers';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { useLazyApplicationDetailsQuery, useLazyToolkitsDetailsQuery } from '@/api';

/**
 * Builds the form attachment for every ticked suggestion of a draft. Suggestions carry only ids and names, so the
 * full toolkit (settings, available tools) and application version are read first, as the node pickers do.
 * A suggestion that cannot be read is left out.
 */
export const useSuggestedAttachments = () => {
  const projectId = useSelectedProjectId();
  const [fetchApplicationDetails] = useLazyApplicationDetailsQuery();
  const [fetchToolkitDetails] = useLazyToolkitsDetailsQuery();

  return useCallback(
    async (draftData, { toolkitIds, mcpIds, agentIds, pipelineIds }) => {
      const pick = (list, ids) => (list || []).filter(item => ids.has(item.id));
      const mcps = pick(draftData.suggested_mcp, mcpIds);
      const toolkits = [...pick(draftData.suggested_toolkits, toolkitIds), ...mcps];
      const apps = [
        ...pick(draftData.suggested_agents, agentIds),
        ...pick(draftData.suggested_pipelines, pipelineIds),
      ];
      const results = await Promise.allSettled([
        ...toolkits.map(async t => {
          const { data } = await fetchToolkitDetails({
            projectId: t.project_id ?? projectId,
            toolkitId: t.id,
          });
          return buildToolkitAttachment(data ?? t, { mcp: mcps.includes(t) });
        }),
        ...apps.map(async a => {
          const { data } = await fetchApplicationDetails({
            projectId: a.project_id ?? projectId,
            applicationId: a.id,
          });
          return buildApplicationAttachment(a, data?.version_details);
        }),
      ]);
      return results.filter(r => r.status === 'fulfilled').map(r => r.value);
    },
    [fetchApplicationDetails, fetchToolkitDetails, projectId],
  );
};
