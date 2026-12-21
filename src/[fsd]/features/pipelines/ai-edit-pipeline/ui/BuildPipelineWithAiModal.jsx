import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { FormikContext } from 'formik';
import { useSelector } from 'react-redux';

import {
  EDIT_ENTITY_LAYOUTS,
  EDIT_ENTITY_MODES,
  EditEntityGeneralStep,
  EditEntityModal,
} from '@/[fsd]/entities/edit-entity-with-ai';
import { useFieldApplyFlags } from '@/[fsd]/entities/edit-entity-with-ai/lib/hooks/useFieldApplyFlags.hooks';
import { UserInteractionStep } from '@/[fsd]/features/agent/ui/ai-edit-agent-modal/steps';
import { useGeneratePipelineDraftMutation } from '@/[fsd]/features/pipelines/api/generatePipelineApi';
import { toggleSet } from '@/[fsd]/features/pipelines/lib/helpers';
import { getAttachmentKey } from '@/[fsd]/features/pipelines/tool-picker/lib/helpers/attachmentDiff.helpers';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { MAX_NAME_LENGTH } from '@/common/constants';
import { buildErrorMessage } from '@/common/utils';
import useIsPipelineYamlCodeDirty from '@/pages/Pipelines/useIsPipelineYamlCodeDirty';
import { selectActivePipeline } from '@/slices/pipeline';

import {
  AI_EDIT_PIPELINE_STEP_KEYS,
  DEFAULT_PIPELINE_FIELD_FLAGS,
} from '../lib/constants/aiEditPipeline.constants';
import {
  EMPTY_PIPELINE_VALUES,
  buildPipelineDraftDescription,
  computeInitialSelections,
  computePipelineBuildSteps,
  mergePipelineBuildDraft,
  skillSelectionKey,
  toEditorYaml,
  withoutAttachedSkills,
} from '../lib/helpers';
import { useCreatePipelineFromDraft, useSuggestedAttachments } from '../lib/hooks';
import PipelineDraftWarnings from './PipelineDraftWarnings';
import PipelineSummaryStep from './PipelineSummaryStep';
import PipelineToolsDiffStep from './PipelineToolsDiffStep';
import PipelineYamlFlowStep from './PipelineYamlFlowStep';

const PLACEHOLDER = "Describe your pipeline's goal, the steps it should run, and the tools it needs.";

const createEmptySelection = () => new Set();

// Shared, never mutated: the build window cannot remove tools, so the step always gets the same empty set
const NO_REMOVED_TOOLS = new Set();

/**
 * Build with AI for a new pipeline, from the Pipelines list or the create page. Which window opens is decided
 * once, when the modal opens, from what the user already entered (so typing cannot swap the window under them):
 * - nothing entered: one column, the suggestion only, button "Create pipeline";
 * - anything entered: two columns YOUR INPUT / SUGGESTED with "Use suggested", button "Create pipeline".
 */
const BuildPipelineWithAiModal = memo(props => {
  const { open, onClose } = props;

  // Only the create page has a form around the modal; the Pipelines list has none
  const formik = useContext(FormikContext);
  const projectId = useSelectedProjectId();
  const { toastError } = useToast();
  const { yamlCode } = useSelector(selectActivePipeline);
  const isYamlCodeDirty = useIsPipelineYamlCodeDirty();

  const currentValues = useMemo(
    () =>
      formik
        ? {
            ...formik.values,
            version_details: { ...formik.values?.version_details, instructions: yamlCode || '' },
          }
        : EMPTY_PIPELINE_VALUES,
    [formik, yamlCode],
  );
  const formHasInput = Boolean(formik) && (formik.dirty || isYamlCodeDirty);

  const currentDataRef = useRef(EMPTY_PIPELINE_VALUES);

  const [generateDraft, { error: generateError, reset: resetGenerate }] = useGeneratePipelineDraftMutation();
  const buildSuggestedAttachments = useSuggestedAttachments();
  const createPipeline = useCreatePipelineFromDraft();

  const [wasOpen, setWasOpen] = useState(open);
  const [hasInput, setHasInput] = useState(formHasInput);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setHasInput(formHasInput);
  }

  const [steps, setSteps] = useState([]);
  const { fieldApplyFlags, handleToggleField, resetFieldApplyFlags } = useFieldApplyFlags(
    DEFAULT_PIPELINE_FIELD_FLAGS,
  );
  const [addToolkitIds, setAddToolkitIds] = useState(createEmptySelection);
  const [addMcpIds, setAddMcpIds] = useState(createEmptySelection);
  const [addAgentIds, setAddAgentIds] = useState(createEmptySelection);
  const [addPipelineIds, setAddPipelineIds] = useState(createEmptySelection);
  const [addSkillIds, setAddSkillIds] = useState(createEmptySelection);

  useEffect(() => {
    if (!open) {
      setSteps([]);
      resetFieldApplyFlags();
      setAddToolkitIds(new Set());
      setAddMcpIds(new Set());
      setAddAgentIds(new Set());
      setAddPipelineIds(new Set());
      setAddSkillIds(new Set());
      currentDataRef.current = EMPTY_PIPELINE_VALUES;
    }
  }, [open, resetFieldApplyFlags]);

  const handleGenerate = useCallback(
    description => {
      // The snapshot the left column and the merge work from, even if the form changes meanwhile
      currentDataRef.current = hasInput ? structuredClone(currentValues) : EMPTY_PIPELINE_VALUES;

      return generateDraft({
        projectId,
        user_description: buildPipelineDraftDescription(description, hasInput ? currentValues : null),
        llm_settings: hasInput ? currentValues.version_details?.llm_settings : undefined,
      });
    },
    [generateDraft, projectId, currentValues, hasInput],
  );

  const handleDraftGenerated = useCallback(
    generatedDraft => {
      const draftData = withoutAttachedSkills(generatedDraft, new Set());
      // What the user already attached on the create page is not suggested (or attached) a second time
      const selections = computeInitialSelections(
        draftData,
        currentDataRef.current.version_details?.tools || [],
      );
      setSteps(computePipelineBuildSteps(draftData));
      setAddToolkitIds(selections.addToolkitIds);
      setAddMcpIds(selections.addMcpIds);
      setAddAgentIds(selections.addAgentIds);
      setAddPipelineIds(selections.addPipelineIds);
      setAddSkillIds(selections.addSkillIds);
      resetFieldApplyFlags();
      return { ...draftData, pipeline_yaml: toEditorYaml(draftData.pipeline_yaml) };
    },
    [resetFieldApplyFlags],
  );

  const handleToggleAddToolkit = useCallback(id => toggleSet(setAddToolkitIds)(id), []);
  const handleToggleAddMcp = useCallback(id => toggleSet(setAddMcpIds)(id), []);
  const handleToggleAddAgent = useCallback(id => toggleSet(setAddAgentIds)(id), []);
  const handleToggleAddPipeline = useCallback(id => toggleSet(setAddPipelineIds)(id), []);
  const handleToggleAddSkill = useCallback(id => toggleSet(setAddSkillIds)(id), []);

  const handleSave = useCallback(
    async draft => {
      try {
        const tools = await buildSuggestedAttachments(draft, {
          toolkitIds: addToolkitIds,
          mcpIds: addMcpIds,
          agentIds: addAgentIds,
          pipelineIds: addPipelineIds,
        });
        const skills = (draft.suggested_skills || []).filter(s => addSkillIds.has(skillSelectionKey(s)));
        // What the user already attached on the create page stays attached, and is not attached twice
        const keptTools = currentDataRef.current.version_details?.tools || [];
        const keptKeys = new Set(keptTools.map(getAttachmentKey));
        await createPipeline({
          values: mergePipelineBuildDraft(currentDataRef.current, draft, fieldApplyFlags),
          formValues: formik?.values,
          tools: [...keptTools, ...tools.filter(tool => !keptKeys.has(getAttachmentKey(tool)))],
          skills,
        });
      } catch (error) {
        toastError(buildErrorMessage(error));
        // Keep the window open so the user can fix the input and try again
        return false;
      }
    },
    [
      addAgentIds,
      addMcpIds,
      addPipelineIds,
      addSkillIds,
      addToolkitIds,
      buildSuggestedAttachments,
      createPipeline,
      fieldApplyFlags,
      formik,
      toastError,
    ],
  );

  const renderStep = useCallback(
    (stepKey, draftData, setDraftData, onValidationChange) => {
      const currentData = currentDataRef.current;
      const currentTools = currentData.version_details?.tools || [];
      const warnings = <PipelineDraftWarnings draftData={draftData} />;
      const stepProps = {
        currentData,
        draftData,
        onDraftChange: setDraftData,
        fieldApplyFlags,
        onToggleField: handleToggleField,
      };

      switch (stepKey) {
        case AI_EDIT_PIPELINE_STEP_KEYS.GENERAL:
          return (
            <>
              {warnings}
              <EditEntityGeneralStep
                {...stepProps}
                nameMaxLength={MAX_NAME_LENGTH}
              />
            </>
          );
        case AI_EDIT_PIPELINE_STEP_KEYS.YAML_FLOW:
          return (
            <>
              {warnings}
              <PipelineYamlFlowStep
                originalYaml={currentData.version_details?.instructions ?? ''}
                proposedYaml={draftData?.pipeline_yaml ?? ''}
                apply={fieldApplyFlags.pipeline_yaml}
                onToggleApply={() => handleToggleField('pipeline_yaml')}
                onYamlChange={yaml => setDraftData({ ...draftData, pipeline_yaml: yaml })}
              />
            </>
          );
        case AI_EDIT_PIPELINE_STEP_KEYS.USER_INTERACTION:
          return (
            <>
              {warnings}
              <UserInteractionStep {...stepProps} />
            </>
          );
        case AI_EDIT_PIPELINE_STEP_KEYS.TOOLS_SKILLS:
          return (
            <>
              {warnings}
              <PipelineToolsDiffStep
                currentTools={currentTools}
                draftData={draftData}
                addToolkitIds={addToolkitIds}
                onToggleAddToolkit={handleToggleAddToolkit}
                addMcpIds={addMcpIds}
                onToggleAddMcp={handleToggleAddMcp}
                addAgentIds={addAgentIds}
                onToggleAddAgent={handleToggleAddAgent}
                addPipelineIds={addPipelineIds}
                onToggleAddPipeline={handleToggleAddPipeline}
                addSkillIds={addSkillIds}
                onToggleAddSkill={handleToggleAddSkill}
                removeToolRecordIds={NO_REMOVED_TOOLS}
                onToggleRemoveTool={undefined}
              />
            </>
          );
        case AI_EDIT_PIPELINE_STEP_KEYS.SUMMARY:
          return (
            <PipelineSummaryStep
              {...stepProps}
              currentTools={currentTools}
              addToolkitIds={addToolkitIds}
              addMcpIds={addMcpIds}
              addAgentIds={addAgentIds}
              addPipelineIds={addPipelineIds}
              addSkillIds={addSkillIds}
              removeToolRecordIds={NO_REMOVED_TOOLS}
              onValidationChange={onValidationChange}
            />
          );
        default:
          return null;
      }
    },
    [
      addAgentIds,
      addMcpIds,
      addPipelineIds,
      addSkillIds,
      addToolkitIds,
      fieldApplyFlags,
      handleToggleAddAgent,
      handleToggleAddMcp,
      handleToggleAddPipeline,
      handleToggleAddSkill,
      handleToggleAddToolkit,
      handleToggleField,
    ],
  );

  const variantProps = useMemo(
    () =>
      hasInput
        ? { layout: EDIT_ENTITY_LAYOUTS.comparison, saveLabel: 'Create pipeline' }
        : { layout: EDIT_ENTITY_LAYOUTS.single, saveLabel: 'Create pipeline' },
    [hasInput],
  );

  return (
    <EditEntityModal
      open={open}
      onClose={onClose}
      title="Build with AI"
      entityLabel="pipeline"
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
      loadingText="Building pipeline..."
      modalTestId="ai-edit-pipeline-modal"
      closeButtonTestId="ai-edit-pipeline-close-button"
      promptInputTestId="ai-edit-pipeline-prompt-input"
      errorAlertTestId="ai-edit-pipeline-error-alert"
      loadingIndicatorTestId="ai-edit-pipeline-loading-indicator"
      generateButtonTestId="ai-edit-pipeline-submit-button"
      cancelButtonTestId="ai-edit-pipeline-cancel-button"
      {...variantProps}
    />
  );
});

BuildPipelineWithAiModal.displayName = 'BuildPipelineWithAiModal';

export default BuildPipelineWithAiModal;
