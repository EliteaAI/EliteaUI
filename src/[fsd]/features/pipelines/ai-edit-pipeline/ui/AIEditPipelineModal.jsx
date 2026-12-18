import { memo, useCallback, useMemo } from 'react';

import { useFormikContext } from 'formik';

import { Box } from '@mui/material';

import {
  EDIT_ENTITY_MODES,
  EditEntityGeneralStep,
  EditEntityModal,
  VersionNameDialog,
} from '@/[fsd]/entities/edit-entity-with-ai';
import { UserInteractionStep } from '@/[fsd]/features/agent/ui/ai-edit-agent-modal/steps';
import { AiEditPipelineConstants } from '@/[fsd]/features/pipelines/ai-edit-pipeline/lib/constants';
import { useAIEditPipelineModal } from '@/[fsd]/features/pipelines/ai-edit-pipeline/lib/hooks';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { MAX_NAME_LENGTH } from '@/common/constants';

import PipelineDraftWarnings from './PipelineDraftWarnings';
import PipelineSummaryStep from './PipelineSummaryStep';
import PipelineToolsDiffStep from './PipelineToolsDiffStep';
import PipelineYamlFlowStep from './PipelineYamlFlowStep';

const { AI_EDIT_PIPELINE_STEPS, AI_EDIT_PIPELINE_STEP_KEYS } = AiEditPipelineConstants;

const AIEditPipelineModal = memo(props => {
  const { open, onClose, isCreateMode = false } = props;

  const formik = useFormikContext();

  const {
    generateError,
    resetGenerate,
    currentTools,
    currentSkills,
    addToolkitIds,
    addMcpIds,
    addAgentIds,
    addPipelineIds,
    addSkillIds,
    removeToolRecordIds,
    fieldApplyFlags,
    handleToggleField,
    handleToggleAddToolkit,
    handleToggleAddMcp,
    handleToggleAddAgent,
    handleToggleAddPipeline,
    handleToggleAddSkill,
    handleToggleRemoveTool,
    handleGenerate,
    handleDraftGenerated,
    handleSave,
    handleSaveAsVersion,
    showVersionModal,
    setShowVersionModal,
    versionName,
    setVersionName,
    isSavingAsVersion,
    handleConfirmSaveAsVersion,
  } = useAIEditPipelineModal({ isCreateMode, onClose });

  const styles = useMemo(() => aiEditPipelineModalStyles(), []);

  // The version whose tool validation errors the tool items show
  const projectId = useSelectedProjectId();
  const validationScope = useMemo(
    () => ({ projectId, applicationId: formik.values?.id, versionId: formik.values?.version_details?.id }),
    [projectId, formik.values?.id, formik.values?.version_details?.id],
  );

  // The Summary lists what the pipeline has attached: its tools and its skills
  const summaryTools = useMemo(() => [...currentTools, ...currentSkills], [currentTools, currentSkills]);

  const renderStep = useCallback(
    (stepKey, draftData, setDraftData, onValidationChange) => {
      const warningBanner = <PipelineDraftWarnings draftData={draftData} />;

      if (stepKey === AI_EDIT_PIPELINE_STEP_KEYS.GENERAL) {
        return (
          <Box sx={styles.stepRoot}>
            {warningBanner}
            <EditEntityGeneralStep
              currentData={formik.values}
              draftData={draftData}
              onDraftChange={setDraftData}
              fieldApplyFlags={fieldApplyFlags}
              onToggleField={handleToggleField}
              nameMaxLength={MAX_NAME_LENGTH}
            />
          </Box>
        );
      }

      if (stepKey === AI_EDIT_PIPELINE_STEP_KEYS.YAML_FLOW) {
        return (
          <Box sx={styles.stepRoot}>
            {warningBanner}
            <PipelineYamlFlowStep
              originalYaml={formik.values?.version_details?.instructions ?? ''}
              proposedYaml={draftData?.pipeline_yaml ?? ''}
              apply={fieldApplyFlags.pipeline_yaml}
              onToggleApply={() => handleToggleField('pipeline_yaml')}
              onYamlChange={yaml => setDraftData({ ...draftData, pipeline_yaml: yaml })}
            />
          </Box>
        );
      }

      if (stepKey === AI_EDIT_PIPELINE_STEP_KEYS.USER_INTERACTION) {
        return (
          <Box sx={styles.stepRoot}>
            {warningBanner}
            <UserInteractionStep
              currentData={formik.values}
              draftData={draftData}
              onDraftChange={setDraftData}
              fieldApplyFlags={fieldApplyFlags}
              onToggleField={handleToggleField}
            />
          </Box>
        );
      }

      if (stepKey === AI_EDIT_PIPELINE_STEP_KEYS.TOOLS_SKILLS) {
        return (
          <Box sx={styles.stepRoot}>
            {warningBanner}
            <PipelineToolsDiffStep
              currentTools={currentTools}
              validationScope={validationScope}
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
              removeToolRecordIds={removeToolRecordIds}
              onToggleRemoveTool={handleToggleRemoveTool}
            />
          </Box>
        );
      }

      if (stepKey === AI_EDIT_PIPELINE_STEP_KEYS.SUMMARY) {
        return (
          <PipelineSummaryStep
            currentData={formik.values}
            currentTools={summaryTools}
            validationScope={validationScope}
            draftData={draftData}
            onDraftChange={setDraftData}
            fieldApplyFlags={fieldApplyFlags}
            onToggleField={handleToggleField}
            addToolkitIds={addToolkitIds}
            addMcpIds={addMcpIds}
            addAgentIds={addAgentIds}
            addPipelineIds={addPipelineIds}
            addSkillIds={addSkillIds}
            removeToolRecordIds={removeToolRecordIds}
            onValidationChange={onValidationChange}
          />
        );
      }

      return null;
    },
    [
      styles,
      formik.values,
      fieldApplyFlags,
      handleToggleField,
      currentTools,
      summaryTools,
      validationScope,
      addToolkitIds,
      handleToggleAddToolkit,
      addMcpIds,
      handleToggleAddMcp,
      addAgentIds,
      handleToggleAddAgent,
      addPipelineIds,
      handleToggleAddPipeline,
      addSkillIds,
      handleToggleAddSkill,
      removeToolRecordIds,
      handleToggleRemoveTool,
    ],
  );

  return (
    <>
      <EditEntityModal
        open={open}
        onClose={onClose}
        title={isCreateMode ? 'Create Pipeline with AI' : 'Edit Pipeline with AI'}
        entityLabel="pipeline"
        placeholder="Describe the changes you want to make to this pipeline."
        onGenerate={handleGenerate}
        generateError={generateError}
        resetGenerate={resetGenerate}
        onDraftGenerated={handleDraftGenerated}
        steps={AI_EDIT_PIPELINE_STEPS}
        renderStep={renderStep}
        onSave={handleSave}
        onSaveAsVersion={isCreateMode ? undefined : handleSaveAsVersion}
        isSavingAsVersion={isSavingAsVersion}
        mode={EDIT_ENTITY_MODES.edit}
        saveLabel={isCreateMode ? 'Apply to Editor' : 'Apply without Saving'}
        savingLabel="Applying..."
        modalTestId="ai-edit-pipeline-modal"
        closeButtonTestId="ai-edit-pipeline-close-button"
        promptInputTestId="ai-edit-pipeline-prompt-input"
        errorAlertTestId="ai-edit-pipeline-error-alert"
        loadingIndicatorTestId="ai-edit-pipeline-loading-indicator"
        generateButtonTestId="ai-edit-pipeline-submit-button"
        cancelButtonTestId="ai-edit-pipeline-cancel-button"
        loadingText={isCreateMode ? 'Building pipeline...' : 'Generating pipeline changes...'}
      />

      <VersionNameDialog
        open={showVersionModal}
        title="Save as New Version"
        name={versionName}
        onNameChange={setVersionName}
        onConfirm={handleConfirmSaveAsVersion}
        onCancel={() => setShowVersionModal(false)}
        isSaving={isSavingAsVersion}
        confirmButtonTestId="ai-edit-pipeline-save-version-button"
        inputTestId="ai-edit-pipeline-version-name-input"
      />
    </>
  );
});

AIEditPipelineModal.displayName = 'AIEditPipelineModal';

/** @type {MuiSx} */
const aiEditPipelineModalStyles = () => ({
  stepRoot: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
  },
});

export default AIEditPipelineModal;
