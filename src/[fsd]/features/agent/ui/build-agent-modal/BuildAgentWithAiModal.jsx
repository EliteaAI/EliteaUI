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
import { useGenerateAgentDraftMutation } from '@/[fsd]/features/agent/api';
import { DEFAULT_AGENT_FIELD_FLAGS, EDIT_STEP_KEYS } from '@/[fsd]/features/agent/lib/constants';
import { AgentBuildHelpers } from '@/[fsd]/features/agent/lib/helpers';
import { useCreateAgentFromDraft } from '@/[fsd]/features/agent/lib/hooks';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { buildErrorMessage } from '@/common/utils';

import { SummaryStep, ToolsSkillsStep, UserInteractionStep } from '../ai-edit-agent-modal/steps';

const PLACEHOLDER = "Describe your agent's goal, key tasks, and preferred tone or behavior.";

const EMPTY_SELECTIONS = () => ({ toAdd: new Set(), toRemove: new Set(), toKeep: new Set() });

const { EMPTY_AGENT_VALUES, hasAgentFormInput, buildDraftDescription, computeBuildSteps } = AgentBuildHelpers;

/**
 * Build with AI for a new agent. Which window opens is decided once, when the modal opens, from what the
 * user already typed (so typing cannot swap the window under them):
 * - nothing typed: one column, the suggestion only, button "Create agent";
 * - anything typed: two columns YOUR INPUT / SUGGESTED with "Use suggested", button "Create agent".
 */
const BuildAgentWithAiModal = memo(props => {
  const { open, onClose, onAgentCreated } = props;

  const formik = useContext(FormikContext);
  const projectId = useSelectedProjectId();
  const { toastError } = useToast();
  const formValues = formik?.values;

  const currentDataRef = useRef(EMPTY_AGENT_VALUES);

  const [generateDraft, { error: generateError, reset: resetGenerate }] = useGenerateAgentDraftMutation();
  const createAgent = useCreateAgentFromDraft({ onAgentCreated });

  const [wasOpen, setWasOpen] = useState(open);
  const [hasInput, setHasInput] = useState(() => hasAgentFormInput(formValues));
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setHasInput(hasAgentFormInput(formValues));
  }

  const [steps, setSteps] = useState([]);
  const { fieldApplyFlags, handleToggleField, resetFieldApplyFlags } =
    useFieldApplyFlags(DEFAULT_AGENT_FIELD_FLAGS);
  const [toolSelections, setToolSelections] = useState(EMPTY_SELECTIONS);

  useEffect(() => {
    if (!open) {
      setSteps([]);
      resetFieldApplyFlags();
      setToolSelections(EMPTY_SELECTIONS());
      currentDataRef.current = EMPTY_AGENT_VALUES;
    }
  }, [open, resetFieldApplyFlags]);

  const handleGenerate = useCallback(
    description => {
      // The snapshot the left column and the merge work from, even if the form changes meanwhile
      currentDataRef.current = hasInput ? structuredClone(formValues) : EMPTY_AGENT_VALUES;

      return generateDraft({
        projectId,
        user_description: buildDraftDescription(description, hasInput ? formValues : null),
      });
    },
    [generateDraft, projectId, formValues, hasInput],
  );

  const handleDraftGenerated = useCallback(
    draft => {
      setSteps(computeBuildSteps(draft));
      resetFieldApplyFlags();
      // Suggested resources are opt-in, as in the review form this window replaces
      setToolSelections(EMPTY_SELECTIONS());
    },
    [resetFieldApplyFlags],
  );

  const handleToggleTool = useCallback((group, id) => {
    setToolSelections(prev => {
      const next = new Set(prev[group]);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { ...prev, [group]: next };
    });
  }, []);

  const handleSave = useCallback(
    async draft => {
      try {
        await createAgent({
          values: AgentBuildHelpers.mergeBuildDraft(currentDataRef.current, draft, fieldApplyFlags),
          formValues,
          selected: AgentBuildHelpers.pickSelectedSuggestions(draft, toolSelections.toAdd),
        });
      } catch (error) {
        toastError(buildErrorMessage(error));
        // Keep the window open so the user can fix the input and try again
        return false;
      }
    },
    [createAgent, fieldApplyFlags, formValues, toolSelections.toAdd, toastError],
  );

  const renderStep = useCallback(
    (stepKey, draftData, setDraftData, onValidationChange) => {
      const currentData = currentDataRef.current;
      const onDraftChange = newDraft => setDraftData(newDraft);
      const stepProps = {
        currentData,
        draftData,
        onDraftChange,
        fieldApplyFlags,
        onToggleField: handleToggleField,
      };

      switch (stepKey) {
        case EDIT_STEP_KEYS.GENERAL:
          return <EditEntityGeneralStep {...stepProps} />;
        case EDIT_STEP_KEYS.INSTRUCTIONS:
          return <EditEntityInstructionsStep {...stepProps} />;
        case EDIT_STEP_KEYS.USER_INTERACTION:
          return <UserInteractionStep {...stepProps} />;
        case EDIT_STEP_KEYS.TOOLS_SKILLS:
          return (
            <ToolsSkillsStep
              currentTools={[]}
              draftData={draftData}
              toolSelections={toolSelections}
              onToggleTool={handleToggleTool}
            />
          );
        case EDIT_STEP_KEYS.SUMMARY:
          return (
            <SummaryStep
              {...stepProps}
              currentTools={[]}
              toolSelections={toolSelections}
              onValidationChange={onValidationChange}
              isBuildMode
            />
          );
        default:
          return null;
      }
    },
    [fieldApplyFlags, handleToggleField, toolSelections, handleToggleTool],
  );

  const variantProps = useMemo(
    () =>
      hasInput
        ? { layout: EDIT_ENTITY_LAYOUTS.comparison, saveLabel: 'Create agent' }
        : { layout: EDIT_ENTITY_LAYOUTS.single, saveLabel: 'Create agent' },
    [hasInput],
  );

  return (
    <EditEntityModal
      open={open}
      onClose={onClose}
      title="Build with AI"
      entityLabel="agent"
      placeholder={PLACEHOLDER}
      onGenerate={handleGenerate}
      generateError={generateError}
      resetGenerate={resetGenerate}
      onDraftGenerated={handleDraftGenerated}
      steps={steps}
      renderStep={renderStep}
      onSave={handleSave}
      mode={EDIT_ENTITY_MODES.build}
      savingLabel="Creating..."
      modalTestId="generate-agent-modal"
      closeButtonTestId="generate-agent-close-button"
      promptInputTestId="generate-agent-prompt-input"
      errorAlertTestId="generate-agent-error-alert"
      loadingIndicatorTestId="generate-agent-loading-indicator"
      generateButtonTestId="generate-agent-submit-button"
      cancelButtonTestId="generate-agent-cancel-button"
      saveButtonTestId="generate-agent-approve-button"
      {...variantProps}
    />
  );
});

BuildAgentWithAiModal.displayName = 'BuildAgentWithAiModal';

export default BuildAgentWithAiModal;
