import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { FormikContext } from 'formik';

import {
  EDIT_ENTITY_LAYOUTS,
  EDIT_ENTITY_MODES,
  EditEntityGeneralStep,
  EditEntityInstructionsStep,
  EditEntityModal,
} from '@/[fsd]/entities/edit-entity-with-ai';
import { useFieldApplyFlags } from '@/[fsd]/entities/edit-entity-with-ai/lib/hooks/useFieldApplyFlags.hooks';
import { useGenerateSkillDraftMutation } from '@/[fsd]/features/skill/api';
import {
  DEFAULT_SKILL_FIELD_FLAGS,
  EDIT_STEP_KEYS,
  SKILL_NAME_MAX_LENGTH,
} from '@/[fsd]/features/skill/lib/constants';
import { SkillBuildHelpers } from '@/[fsd]/features/skill/lib/helpers';
import { useCreateSkillFromDraft, useSkillInstructionsMaxLength } from '@/[fsd]/features/skill/lib/hooks';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { buildErrorMessage } from '@/common/utils';

import { SummaryStep } from '../ai-edit-skill-modal/steps';

const PLACEHOLDER = 'Describe what your skill should do, its inputs, and expected output format.';

const { EMPTY_SKILL_VALUES, hasSkillFormInput, buildDraftDescription, computeBuildSteps } = SkillBuildHelpers;

/**
 * Build with AI for a new skill. Which window opens is decided once, when the modal opens, from what the
 * user already typed (so typing cannot swap the window under them):
 * - nothing typed: one column, the suggestion only, button "Create skill";
 * - anything typed: two columns YOUR INPUT / SUGGESTED with "Use suggested", button "Create skill".
 */
const BuildSkillWithAiModal = memo(props => {
  const { open, onClose, onSkillCreated } = props;

  // Optional: the Skills list has no create form around the modal
  const formik = useContext(FormikContext);
  const projectId = useSelectedProjectId();
  const { toastError } = useToast();
  const maxInstructionsLength = useSkillInstructionsMaxLength();
  const formValues = formik?.values;

  const currentDataRef = useRef(EMPTY_SKILL_VALUES);

  const [generateDraft, { error: generateError, reset: resetGenerate }] = useGenerateSkillDraftMutation();
  const createSkill = useCreateSkillFromDraft({ onSkillCreated });

  const [wasOpen, setWasOpen] = useState(open);
  const [hasInput, setHasInput] = useState(() => hasSkillFormInput(formValues));
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setHasInput(hasSkillFormInput(formValues));
  }

  const [steps, setSteps] = useState([]);
  const { fieldApplyFlags, handleToggleField, resetFieldApplyFlags } =
    useFieldApplyFlags(DEFAULT_SKILL_FIELD_FLAGS);

  useEffect(() => {
    if (!open) {
      setSteps([]);
      resetFieldApplyFlags();
      currentDataRef.current = EMPTY_SKILL_VALUES;
    }
  }, [open, resetFieldApplyFlags]);

  const handleGenerate = useCallback(
    description => {
      // The snapshot the left column and the merge work from, even if the form changes meanwhile
      currentDataRef.current = hasInput ? structuredClone(formValues) : EMPTY_SKILL_VALUES;

      return generateDraft({
        projectId,
        user_description: buildDraftDescription(description, hasInput ? formValues : null),
      });
    },
    [generateDraft, projectId, formValues, hasInput],
  );

  const handleDraftGenerated = useCallback(() => {
    setSteps(computeBuildSteps());
    resetFieldApplyFlags();
  }, [resetFieldApplyFlags]);

  const handleSave = useCallback(
    async draft => {
      try {
        await createSkill({
          values: SkillBuildHelpers.mergeBuildDraft(currentDataRef.current, draft, fieldApplyFlags),
          formValues,
        });
      } catch (error) {
        toastError(buildErrorMessage(error));
        // Keep the window open so the user can fix the input and try again
        return false;
      }
    },
    [createSkill, fieldApplyFlags, formValues, toastError],
  );

  const renderStep = useCallback(
    (stepKey, draftData, setDraftData, onValidationChange) => {
      const stepProps = {
        currentData: currentDataRef.current,
        draftData,
        onDraftChange: newDraft => setDraftData(newDraft),
        fieldApplyFlags,
        onToggleField: handleToggleField,
      };

      switch (stepKey) {
        case EDIT_STEP_KEYS.GENERAL:
          return (
            <EditEntityGeneralStep
              {...stepProps}
              nameMaxLength={SKILL_NAME_MAX_LENGTH}
            />
          );
        case EDIT_STEP_KEYS.INSTRUCTIONS:
          return (
            <EditEntityInstructionsStep
              {...stepProps}
              maxLength={maxInstructionsLength}
            />
          );
        case EDIT_STEP_KEYS.SUMMARY:
          return (
            <SummaryStep
              {...stepProps}
              onValidationChange={onValidationChange}
              isBuildMode
            />
          );
        default:
          return null;
      }
    },
    [fieldApplyFlags, handleToggleField, maxInstructionsLength],
  );

  const layout = useMemo(
    () => (hasInput ? EDIT_ENTITY_LAYOUTS.comparison : EDIT_ENTITY_LAYOUTS.single),
    [hasInput],
  );

  return (
    <EditEntityModal
      open={open}
      onClose={onClose}
      title="Build with AI"
      entityLabel="skill"
      placeholder={PLACEHOLDER}
      onGenerate={handleGenerate}
      generateError={generateError}
      resetGenerate={resetGenerate}
      onDraftGenerated={handleDraftGenerated}
      steps={steps}
      renderStep={renderStep}
      onSave={handleSave}
      mode={EDIT_ENTITY_MODES.build}
      layout={layout}
      saveLabel="Create skill"
      savingLabel="Creating..."
      modalTestId="generate-skill-modal"
      closeButtonTestId="generate-skill-close-button"
      promptInputTestId="generate-skill-prompt-input"
      errorAlertTestId="generate-skill-error-alert"
      loadingIndicatorTestId="generate-skill-loading-indicator"
      generateButtonTestId="generate-skill-submit-button"
      cancelButtonTestId="generate-skill-cancel-button"
      saveButtonTestId="generate-skill-approve-button"
    />
  );
});

BuildSkillWithAiModal.displayName = 'BuildSkillWithAiModal';

export default BuildSkillWithAiModal;
