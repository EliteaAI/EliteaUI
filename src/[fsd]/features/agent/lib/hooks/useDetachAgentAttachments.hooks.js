import { useCallback } from 'react';

import { useDetachSkills } from '@/[fsd]/features/skill/lib/hooks/useDetachSkills.hooks';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { useToolkitAssociateMutation, useUpdateApplicationRelationMutation } from '@/api';

/**
 * Sends the requests that undo the relations "Apply without Saving" of Edit with AI made on an agent version.
 * Takes entries of the `agentAppliedAttachments` slice (toolkits, agents and skills). A failure is reported as one
 * warning and never thrown, so the caller carries on.
 */
export const useDetachAgentAttachments = () => {
  const projectId = useSelectedProjectId();
  const { toastWarning } = useToast();
  const [associateToolkit] = useToolkitAssociateMutation();
  const [updateApplicationRelation] = useUpdateApplicationRelationMutation();
  const detachSkills = useDetachSkills();

  return useCallback(
    async entries => {
      const skills = entries.filter(entry => entry.kind === 'skill');
      const results = await Promise.allSettled([
        ...entries
          .filter(entry => entry.kind === 'toolkit')
          .map(entry =>
            associateToolkit({
              projectId,
              toolkitId: entry.toolkitId,
              entity_version_id: entry.versionId,
              entity_id: entry.entityId,
              entity_type: 'agent',
              has_relation: false,
            }).unwrap(),
          ),
        ...entries
          .filter(entry => entry.kind === 'application')
          .map(entry =>
            updateApplicationRelation({
              projectId: entry.applicationProjectId,
              selectedApplicationId: entry.applicationId,
              selectedVersionId: entry.applicationVersionId,
              application_id: entry.entityId,
              version_id: entry.versionId,
              has_relation: false,
            }).unwrap(),
          ),
      ]);
      const failedTools = results.filter(result => result.status === 'rejected').length;
      // Reports its own failures
      await detachSkills(skills);
      if (failedTools) {
        toastWarning(`${failedTools} tool(s) added by AI could not be detached. Remove them manually.`);
      }
    },
    [associateToolkit, detachSkills, projectId, toastWarning, updateApplicationRelation],
  );
};
