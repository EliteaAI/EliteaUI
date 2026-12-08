import { useSkillVersionFilesQuery } from '@/[fsd]/features/skill/api';

import { useCompareSkillOwnerProjectId } from './useCompareSkillContent.hooks';

const NO_FILES = [];

/** The files of an attached skill version (a public skill's files are read from the public catalog). */
export const useCompareSkillFiles = skill => {
  const ownerProjectId = useCompareSkillOwnerProjectId(skill);
  const { data, isFetching } = useSkillVersionFilesQuery(
    {
      projectId: ownerProjectId,
      skillId: skill.skill_id,
      versionId: skill.version_id,
      isPublic: skill.isPublic,
    },
    { skip: !ownerProjectId || !skill.skill_id || !skill.version_id },
  );
  return { files: data ?? NO_FILES, isLoading: isFetching && !data };
};
