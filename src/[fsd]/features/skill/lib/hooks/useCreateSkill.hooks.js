import { useCallback } from 'react';

import { useFormikContext } from 'formik';

import { useSkillCreateMutation } from '@/[fsd]/features/skill/api';
import { buildCreateSkillPayload } from '@/[fsd]/features/skill/lib/helpers';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { buildErrorMessage } from '@/common/utils.jsx';

export const useCreateSkill = () => {
  const projectId = useSelectedProjectId();
  const { values, validateForm, setTouched, resetForm } = useFormikContext();
  const { toastError } = useToast();
  const [createSkill, { isLoading: isCreating }] = useSkillCreateMutation();

  const onCreate = useCallback(async () => {
    const validationErrors = await validateForm();
    if (Object.keys(validationErrors).length) {
      setTouched({ name: true, description: true, version_details: { instructions: true } });
      return null;
    }
    try {
      const result = await createSkill(
        buildCreateSkillPayload({
          projectId,
          name: values.name,
          description: values.description,
          instructions: values.version_details?.instructions,
          versionDetails: values.version_details,
        }),
      ).unwrap();
      resetForm({ values });
      return result;
    } catch (e) {
      toastError(buildErrorMessage(e));
      return null;
    }
  }, [createSkill, projectId, resetForm, setTouched, toastError, validateForm, values]);

  return { onCreate, isCreating };
};
