import { memo, useCallback, useEffect, useMemo } from 'react';

import { Box, Typography } from '@mui/material';

import {
  SummaryField,
  SummaryStartersEditor,
  SummaryStepLayout,
  SummaryToolsSection,
  useDraftFieldChange,
} from '@/[fsd]/entities/edit-entity-with-ai';
import { useConversationStartersAddGate } from '@/[fsd]/features/agent/lib/hooks';
import { ValidatedToolItemCard } from '@/[fsd]/features/toolkits/ui';
import { PipelineNodeIdHelpers } from '@/[fsd]/shared/lib/helpers';
import {
  MAX_CONVERSATION_STARTER_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_NAME_LENGTH,
  MAX_WELCOME_MESSAGE_LENGTH,
} from '@/common/constants';

import { computeSummaryTools, mergeDraftWithCurrent, toolKey } from '../lib/helpers';
import PipelineEditorIsland from './PipelineEditorIsland';

const PipelineSummaryStep = memo(props => {
  const {
    currentData,
    currentTools,
    validationScope,
    draftData,
    onDraftChange,
    fieldApplyFlags,
    onToggleField,
    addToolkitIds,
    addMcpIds,
    addAgentIds,
    addPipelineIds,
    addSkillIds,
    removeToolRecordIds,
    onValidationChange,
  } = props;

  // What will be applied: the draft where "Apply changes" is on, the current value where it is off
  const {
    name,
    description,
    pipeline_yaml: pipelineYaml,
    welcome_message: welcomeMessage,
    conversation_starters: starters,
  } = useMemo(
    () => mergeDraftWithCurrent(draftData, currentData, fieldApplyFlags),
    [draftData, currentData, fieldApplyFlags],
  );

  const renderToolItem = useCallback(
    item => (
      <ValidatedToolItemCard
        item={item}
        entityType={item.entityType}
        validationScope={validationScope}
      />
    ),
    [validationScope],
  );

  const summaryTools = useMemo(
    () =>
      computeSummaryTools(currentTools, draftData, {
        addToolkitIds,
        addMcpIds,
        addAgentIds,
        addPipelineIds,
        addSkillIds,
        removeToolRecordIds,
      }),
    [
      currentTools,
      draftData,
      addToolkitIds,
      addMcpIds,
      addAgentIds,
      addPipelineIds,
      addSkillIds,
      removeToolRecordIds,
    ],
  );

  // Editing a field here applies it, so the flag is switched on with the edit (as in the agent summary)
  const handleFieldChange = useDraftFieldChange({ draftData, fieldApplyFlags, onDraftChange, onToggleField });

  const handleStartersChange = useCallback(
    updated => handleFieldChange('conversation_starters', updated),
    [handleFieldChange],
  );

  const handlePipelineChange = useCallback(
    yaml => handleFieldChange('pipeline_yaml', yaml),
    [handleFieldChange],
  );

  const startersGate = useConversationStartersAddGate({
    count: starters.length,
    hasBlank: starters.some(item => !item?.trim()),
  });

  const isNameValid = name.trim().length > 0;
  // The user can edit the YAML here, so it is checked again: the backend only validated the AI draft
  const yamlError = useMemo(
    () => PipelineNodeIdHelpers.getYamlDuplicateNodeIdError(pipelineYaml),
    [pipelineYaml],
  );
  const styles = pipelineSummaryStepStyles();
  const hasStarterErrors = starters.some(item => item && item.length > MAX_CONVERSATION_STARTER_LENGTH);
  const isValid = isNameValid && !yamlError && !hasStarterErrors;

  useEffect(() => {
    onValidationChange?.(isValid);
  }, [isValid, onValidationChange]);

  return (
    <SummaryStepLayout data-testid="ai-edit-pipeline-summary-step">
      <SummaryField
        label="Name"
        value={name}
        onChange={value => handleFieldChange('name', value)}
        maxLength={MAX_NAME_LENGTH}
        showCounter
        isInvalid={!isNameValid}
        error={isNameValid ? '' : 'Name is required'}
        inputTestId="ai-edit-pipeline-summary-name"
      />
      <SummaryField
        label="Description"
        value={description}
        onChange={value => handleFieldChange('description', value)}
        multiline
        maxRows={3}
        maxLength={MAX_DESCRIPTION_LENGTH}
        showCounter
      />
      <Box sx={styles.pipeline}>
        <Typography sx={styles.pipelineLabel}>Pipeline</Typography>
        <Box sx={styles.editor}>
          <PipelineEditorIsland
            yamlCode={pipelineYaml}
            onYamlChange={handlePipelineChange}
            testId="ai-edit-pipeline-summary-editor"
          />
        </Box>
        {yamlError && (
          <Typography
            sx={styles.pipelineError}
            data-testid="ai-edit-pipeline-summary-yaml-error"
          >
            {yamlError}
          </Typography>
        )}
      </Box>
      <SummaryField
        label="Welcome Message"
        value={welcomeMessage}
        onChange={value => handleFieldChange('welcome_message', value)}
        multiline
        maxRows={3}
        maxLength={MAX_WELCOME_MESSAGE_LENGTH}
        inputTestId="ai-edit-pipeline-summary-welcome"
      />
      <SummaryStartersEditor
        starters={starters}
        onChange={handleStartersChange}
        gate={startersGate}
        testIdPrefix="ai-edit-pipeline-summary"
      />
      <SummaryToolsSection
        items={summaryTools}
        renderItem={renderToolItem}
        getKey={toolKey}
        emptyText="No tools, agents, pipelines or skills attached"
      />
    </SummaryStepLayout>
  );
});

PipelineSummaryStep.displayName = 'PipelineSummaryStep';

/** @type {MuiSx} */
const pipelineSummaryStepStyles = () => ({
  pipeline: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  pipelineLabel: {
    fontSize: '0.875rem',
    fontWeight: 500,
    lineHeight: '1.5rem',
    color: 'text.primary',
  },
  pipelineError: {
    fontSize: '0.75rem',
    color: 'error.main',
  },
  // The editor needs a definite height; the step scrolls around it
  editor: {
    height: '28rem',
    borderRadius: '0.5rem',
    overflow: 'hidden',
  },
});

export default PipelineSummaryStep;
