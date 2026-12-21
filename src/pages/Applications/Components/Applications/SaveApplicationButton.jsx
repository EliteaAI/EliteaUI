import { useCallback, useMemo } from 'react';

import { useFormikContext } from 'formik';
import { useSelector } from 'react-redux';

import { useHasPendingAiAttachments } from '@/[fsd]/features/agent/lib/hooks/useHasPendingAiAttachments.hooks';
import {
  useFormDirtyExcluding,
  useIsFrom,
  useIsFromPipelineDetail,
  useIsPipelineLayoutDirty,
} from '@/[fsd]/shared/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import { StyledCircleProgress } from '@/components/Chat/StyledComponents';
import useSaveVersion from '@/hooks/application/useSaveVersion';
import useIsPipelineYamlCodeDirty from '@/pages/Pipelines/useIsPipelineYamlCodeDirty';
import RouteDefinitions from '@/routes';
import { selectActivePipeline } from '@/slices/pipeline';

export default function SaveApplicationButton({ onSuccess, isAgent }) {
  const isYamlCodeDirty = useIsPipelineYamlCodeDirty();
  const isLayoutDirty = useIsPipelineLayoutDirty();
  const { values } = useFormikContext();
  const isFromChat = useIsFrom(RouteDefinitions.Chat);
  const isFromPipeline = useIsFromPipelineDetail();
  const { stateValidationErrors } = useSelector(selectActivePipeline);

  const isFormDirtyExcluding = useFormDirtyExcluding();
  const hasPendingAttachments = useHasPendingAiAttachments(values?.version_details?.id);

  const { onSave, isSaving } = useSaveVersion({ isAgent });

  // Enhanced save function with callback support
  const handleSave = useCallback(async () => {
    // onSave returns savedVersionDetails (with cleaned llm_settings) on success, false on failure
    const savedVersionDetails = await onSave();
    if (savedVersionDetails) {
      onSuccess?.({ ...values, version_details: savedVersionDetails });
    }
  }, [onSave, onSuccess, values]);

  // Check if there are validation errors in state variables (cached in Redux)
  const hasStateErrors = useMemo(() => {
    return stateValidationErrors && Object.keys(stateValidationErrors).length > 0;
  }, [stateValidationErrors]);

  const isButtonDisabled = useMemo(() => {
    const hasNoChanges =
      !isFormDirtyExcluding && !isYamlCodeDirty && !isLayoutDirty && !hasPendingAttachments;

    // In chat context (edit mode), skip field validation since version data comes without description
    if (isFromChat && !!values?.id) {
      return isSaving || hasNoChanges || hasStateErrors;
    }

    // For standalone pages, validate required fields (description is optional for pipelines)
    const hasMissingFields = !values?.name || (!isFromPipeline && !values?.description);
    return isSaving || hasNoChanges || hasMissingFields || hasStateErrors;
  }, [
    isFormDirtyExcluding,
    isYamlCodeDirty,
    isLayoutDirty,
    hasPendingAttachments,
    values?.name,
    values?.description,
    values?.id,
    isSaving,
    isFromChat,
    isFromPipeline,
    hasStateErrors,
  ]);

  return (
    <Button.BaseBtn
      data-testid="agent-save-button"
      disabled={isButtonDisabled}
      variant="elitea"
      color="primary"
      onClick={onSuccess ? handleSave : onSave}
    >
      Save
      {isSaving && <StyledCircleProgress size={20} />}
    </Button.BaseBtn>
  );
}
