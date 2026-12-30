import { useSkillDetailsQuery } from '@/[fsd]/features/skill/api';
import { isSkillVersionLocked, withDefaultSkillModelForCompare } from '@/[fsd]/features/skill/lib/helpers';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { PUBLIC_PROJECT_ID } from '@/common/constants';

import { useSkillModels } from './useSkillModels.hooks';

/** The project a compared skill lives in: a public skill is in the public project. */
export const useCompareSkillOwnerProjectId = skill => {
  const projectId = useSelectedProjectId();
  return skill.isPublic ? (skill.skill_project_id ?? PUBLIC_PROJECT_ID) : projectId;
};

/**
 * What the compare dialog shows of an attached skill version: its instructions and "Include project context".
 * A staged edit comes first, then what the public payload carries (instructions), then the stored version, which
 * is loaded on demand. `ignoreProjectContext` stays undefined when it cannot be known (a public skill whose
 * details cannot be read). `saved` is what is stored, for the edit to start from; `isLocked`, a published version.
 * `runSettings` are the stored ones; a version that has no model saved (a legacy skill) gets the project's default
 * model and its settings, as the skill details page shows it (the settings it stores are kept).
 */
export const useCompareSkillContent = (skill, edit) => {
  const ownerProjectId = useCompareSkillOwnerProjectId(skill);
  const { defaultModel, isLoadingModels } = useSkillModels();

  // `currentData` is the details of this version only: `data` would keep the previous version's after a switch
  const { currentData: detail, isFetching } = useSkillDetailsQuery(
    { projectId: ownerProjectId, skillId: skill.skill_id, versionId: skill.version_id },
    { skip: !ownerProjectId || !skill.skill_id || !skill.version_id },
  );
  const stored = detail?.version_details;

  const saved = edit?.saved ?? {
    instructions: stored?.instructions ?? '',
    ignoreProjectContext: stored ? Boolean(stored.run_settings?.ignore_project_context) : undefined,
  };

  let instructions = stored?.instructions ?? '';
  if (typeof edit?.instructions === 'string') instructions = edit.instructions;
  else if (skill.isPublic) instructions = skill.instructions ?? '';

  const ignoreProjectContext =
    typeof edit?.ignoreProjectContext === 'boolean' ? edit.ignoreProjectContext : saved.ignoreProjectContext;

  return {
    instructions,
    ignoreProjectContext,
    // What the version sets, for the run settings the compare shows (model and sampling settings)
    runSettings: stored ? withDefaultSkillModelForCompare(stored.run_settings ?? null, defaultModel) : null,
    saved,
    isLocked: isSkillVersionLocked(stored?.status),
    // The details of this version could not be read: its content is unknown, and it is never edited or shown as equal
    isDetailsUnknown: !isFetching && !detail,
    // The default model is waited for: the status would be judged by the stored settings and then change
    isLoading: (isFetching && !detail) || isLoadingModels,
  };
};
