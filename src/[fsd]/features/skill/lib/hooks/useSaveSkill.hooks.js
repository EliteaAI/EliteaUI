import { useCallback } from 'react';

import { useFormikContext } from 'formik';

import { useSkillUpdateMutation } from '@/[fsd]/features/skill/api';
import {
  hasVersionModelChanged,
  includesProjectContext,
  normalizeTagsForSave,
  withRunSettings,
} from '@/[fsd]/features/skill/lib/helpers';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { buildErrorMessage } from '@/common/utils.jsx';

const useSaveSkill = () => {
  const projectId = useSelectedProjectId();
  const { values, initialValues, resetForm } = useFormikContext();
  const { toastError, toastSuccess } = useToast();
  const [updateSkill, { isLoading: isSaving }] = useSkillUpdateMutation();

  const onSave = useCallback(async () => {
    const skillId = values?.id;
    const selectedVersionId = values?.version_details?.id;
    const name = values?.name?.trim() || '';
    const description = values?.description?.trim() || '';
    const instructions = values?.version_details?.instructions || '';
    const tags = normalizeTagsForSave(values?.version_details?.tags);
    const frontmatter = values?.version_details?.meta?.frontmatter;

    // Without a version id the viewed version cannot be addressed — the
    // backend would fall back to the default version.
    if (!selectedVersionId) {
      toastError('Unable to determine the skill version to save. Please reload and try again.');
      return false;
    }

    // The form shows the default model for a version that has none saved. Run settings are sent only when the user
    // changed them, so saving a new name or new instructions does not store that default on the version.
    const runSettings = values?.version_details?.run_settings;
    const runSettingsChanged =
      hasVersionModelChanged(values, initialValues) ||
      includesProjectContext(runSettings) !==
        includesProjectContext(initialValues?.version_details?.run_settings);
    const version = {
      id: selectedVersionId,
      instructions,
      tags,
      ...(frontmatter && { meta: { frontmatter } }),
    };

    try {
      await updateSkill({
        projectId,
        skillId,
        name,
        description,
        version: runSettingsChanged ? withRunSettings(version, runSettings) : version,
      }).unwrap();

      resetForm({ values });
      toastSuccess('Skill saved');
      return true;
    } catch (e) {
      toastError(buildErrorMessage(e));
      return false;
    }
  }, [values, initialValues, projectId, updateSkill, resetForm, toastSuccess, toastError]);

  return { onSave, isSaving };
};

export default useSaveSkill;
