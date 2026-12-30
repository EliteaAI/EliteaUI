import { useCallback } from 'react';

import { useLazySkillDetailsQuery } from '@/[fsd]/features/skill/api';
import { hasVersionModelChanged, withStoredModelSettings } from '@/[fsd]/features/skill/lib/helpers';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';

/**
 * Gives a function that returns the run settings of the form to save. The form shows the project's default model for
 * a version that has none saved; unless the user changed the model, the model settings the version stores are saved
 * (read when it is saved), so that default is not pinned to the version. A version that cannot be read is saved with
 * the form's settings.
 */
export const useResolveSkillRunSettings = () => {
  const projectId = useSelectedProjectId();
  const [fetchDetails] = useLazySkillDetailsQuery();

  return useCallback(
    async (values, initialValues) => {
      const runSettings = values?.version_details?.run_settings;
      const skillId = values?.id;
      const versionId = values?.version_details?.id;
      if (!runSettings || !skillId || !versionId || hasVersionModelChanged(values, initialValues)) {
        return runSettings;
      }
      try {
        const detail = await fetchDetails({ projectId, skillId, versionId }, false).unwrap();
        return withStoredModelSettings(runSettings, detail?.version_details?.run_settings);
      } catch {
        return runSettings;
      }
    },
    [fetchDetails, projectId],
  );
};
