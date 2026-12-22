import { useSkillVersionFilesQuery } from '@/[fsd]/features/skill/api';

import { useCompareSkillOwnerProjectId } from './useCompareSkillContent.hooks';

const NO_FILES = [];

/**
 * The files of an attached skill version. A public skill is read from the project that owns it, as its details are:
 * the public catalog endpoint serves published versions only, and the skill a published agent carries is a draft copy
 * (a twin) in the public project, which that endpoint does not find.
 */
export const useCompareSkillFiles = skill => {
  const ownerProjectId = useCompareSkillOwnerProjectId(skill);
  // `currentData` is the result of the current input only. `data` would keep the previous version's files while a
  // different version loads or after it fails, and those files would decide the status of the new version.
  const { currentData, isFetching, isError } = useSkillVersionFilesQuery(
    {
      projectId: ownerProjectId,
      skillId: skill.skill_id,
      versionId: skill.version_id,
    },
    { skip: !ownerProjectId || !skill.skill_id || !skill.version_id },
  );
  // A failed read is not "no files": the caller must not compare it as an empty list
  return { files: currentData ?? NO_FILES, isLoading: isFetching && !currentData, isError };
};
