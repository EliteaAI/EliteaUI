import { useCallback } from 'react';

import { useLazySkillDetailsQuery, useUpdateSkillRelationMutation } from '@/[fsd]/features/skill/api';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';

/**
 * Attaches skills an AI draft suggested to a pipeline version. Skills are not part of the version payload
 * (the backend copies them between versions itself), so each one is a separate relation request.
 *
 * Resolves with the skills that were attached, as `{ skillId, skillProjectId, versionId }`, so a caller that may
 * have to undo the attach (Discard) knows exactly what to detach.
 */
export const useAttachSkills = () => {
  const projectId = useSelectedProjectId();
  const { toastWarning } = useToast();
  const [fetchSkillDetails] = useLazySkillDetailsQuery();
  const [updateSkillRelation] = useUpdateSkillRelationMutation();

  return useCallback(
    async (skills, versionId) => {
      if (!versionId || !skills?.length) return [];
      const results = await Promise.allSettled(
        skills.map(async skill => {
          const skillProjectId = skill.project_id ?? projectId;
          const { data: skillDetails } = await fetchSkillDetails({
            projectId: skillProjectId,
            skillId: skill.id,
          });
          if (!skillDetails?.version_details?.id) throw new Error('no skill version');
          await updateSkillRelation({
            projectId: skillProjectId,
            skillId: skill.id,
            entity_version_id: versionId,
            skill_version_id: skillDetails.version_details.id,
            has_relation: true,
          }).unwrap();
          return { skillId: skill.id, skillProjectId, versionId };
        }),
      );
      const failed = results.filter(r => r.status === 'rejected').length;
      if (failed) toastWarning(`${failed} suggested skill(s) could not be attached.`);
      return results.filter(r => r.status === 'fulfilled').map(r => r.value);
    },
    [fetchSkillDetails, projectId, toastWarning, updateSkillRelation],
  );
};
