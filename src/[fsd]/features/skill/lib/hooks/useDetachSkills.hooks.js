import { useCallback } from 'react';

import { useUpdateSkillRelationMutation } from '@/[fsd]/features/skill/api';
import { useToast } from '@/[fsd]/shared/lib/hooks';

/**
 * Detaches several skills from entity versions in one go. Each entry names its own skill project and version
 * (a catalog skill lives in another project than the entity), unlike `useDetachSkill`, which works on one
 * version of the selected project. A failure is reported as one warning and never thrown, so the caller (a
 * Discard, a page unmount) carries on.
 *
 * @returns {(entries: { skillId: number, skillProjectId: number, versionId: number }[]) => Promise<number>}
 *   resolves with the number of skills that could not be detached
 */
export const useDetachSkills = () => {
  const { toastWarning } = useToast();
  const [updateSkillRelation] = useUpdateSkillRelationMutation();

  return useCallback(
    async entries => {
      if (!entries?.length) return 0;
      const results = await Promise.allSettled(
        entries.map(({ skillId, skillProjectId, versionId }) =>
          updateSkillRelation({
            projectId: skillProjectId,
            skillId,
            entity_version_id: versionId,
            has_relation: false,
          }).unwrap(),
        ),
      );
      const failed = results.filter(result => result.status === 'rejected').length;
      if (failed) toastWarning(`${failed} skill(s) added by AI could not be detached. Remove them manually.`);
      return failed;
    },
    [toastWarning, updateSkillRelation],
  );
};
