import { useCallback } from 'react';

import { useUpdateSkillRelationMutation } from '@/[fsd]/features/skill/api';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { useToolkitAssociateMutation, useUpdateApplicationRelationMutation } from '@/api';

/**
 * Attaches again what "Apply without Saving" of Edit with AI removed from an agent version, as it was (a toolkit
 * keeps its selected tools). Takes the `removed` entries of the `agentAppliedAttachments` slice. A failure is
 * reported as one warning and never thrown, so the caller (Discard, leaving the page) carries on.
 */
export const useReattachAgentAttachments = () => {
  const projectId = useSelectedProjectId();
  const { toastWarning } = useToast();
  const [associateToolkit] = useToolkitAssociateMutation();
  const [updateApplicationRelation] = useUpdateApplicationRelationMutation();
  const [updateSkillRelation] = useUpdateSkillRelationMutation();

  return useCallback(
    async entries => {
      if (!entries?.length) return;
      const results = await Promise.allSettled(
        entries.map(entry => {
          if (entry.kind === 'toolkit') {
            return associateToolkit({
              projectId,
              toolkitId: entry.toolkitId,
              entity_version_id: entry.versionId,
              entity_id: entry.entityId,
              entity_type: 'agent',
              has_relation: true,
              selected_tools: entry.selectedTools,
            }).unwrap();
          }
          if (entry.kind === 'application') {
            return updateApplicationRelation({
              projectId: entry.applicationProjectId,
              selectedApplicationId: entry.applicationId,
              selectedVersionId: entry.applicationVersionId,
              application_id: entry.entityId,
              version_id: entry.versionId,
              has_relation: true,
            }).unwrap();
          }
          return updateSkillRelation({
            projectId: entry.skillProjectId,
            skillId: entry.skillId,
            entity_version_id: entry.versionId,
            skill_version_id: entry.skillVersionId,
            has_relation: true,
          }).unwrap();
        }),
      );
      const failed = results.filter(result => result.status === 'rejected').length;
      if (failed) {
        toastWarning(`${failed} tool(s) removed by AI could not be added back. Add them again manually.`);
      }
    },
    [associateToolkit, projectId, toastWarning, updateApplicationRelation, updateSkillRelation],
  );
};
