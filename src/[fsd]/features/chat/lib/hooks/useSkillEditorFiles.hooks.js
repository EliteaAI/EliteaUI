import { useMemo } from 'react';

import { useSkillVersionFilesQuery } from '@/[fsd]/features/skill/api';
import { SKILL_FILES_READ_ONLY_STATUSES } from '@/[fsd]/features/skill/lib/constants';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { PERMISSIONS, PUBLIC_PROJECT_ID } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';

const NO_FILES = [];

/**
 * The files of the skill version a chat participant runs, read from the project that holds that version or, for a
 * catalog skill, through the catalog, whether the chat may change them, and why they could not be read. Until that
 * version's list has arrived nothing may change: an upload checks its name against the list, and against an
 * empty one it would replace a file of the same name.
 */
export const useSkillEditorFiles = props => {
  const { details, detailsError, isPublic } = props;
  const selectedProjectId = useSelectedProjectId();
  const { checkPermission } = useCheckPermission();

  const projectId = isPublic ? PUBLIC_PROJECT_ID : selectedProjectId;
  const skillId = details?.id;
  const versionId = details?.version_details?.id;
  const scope = useMemo(
    () => ({ projectId, skillId, versionId, isPublic }),
    [projectId, skillId, versionId, isPublic],
  );
  const { currentData, error: filesError } = useSkillVersionFilesQuery(scope, {
    skip: !projectId || !skillId || !versionId,
  });
  const files = currentData ?? NO_FILES;
  const error = filesError ?? (details ? undefined : detailsError);
  const isLoading = !currentData && !error;

  const readOnly =
    !currentData ||
    isPublic ||
    !checkPermission(PERMISSIONS.skills.update) ||
    SKILL_FILES_READ_ONLY_STATUSES.includes(details?.version_details?.status);

  return { files, scope, readOnly, error, isLoading };
};
