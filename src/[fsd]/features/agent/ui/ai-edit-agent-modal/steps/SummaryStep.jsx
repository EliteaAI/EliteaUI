import { memo, useCallback, useEffect, useMemo } from 'react';

import {
  SummaryField,
  SummaryStartersEditor,
  SummaryStepLayout,
  SummaryToolsSection,
  getSuggestedToolKeys,
  resolveEntityType,
  useDraftFieldChange,
} from '@/[fsd]/entities/edit-entity-with-ai';
import { useConversationStartersAddGate } from '@/[fsd]/features/agent/lib/hooks';
import { ValidatedToolItemCard } from '@/[fsd]/features/toolkits/ui';
import {
  MAX_CONVERSATION_STARTER_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_NAME_LENGTH,
  MAX_WELCOME_MESSAGE_LENGTH,
} from '@/common/constants';

const normalizeToolItem = (item, entityType) => ({
  ...item,
  entityType: item.entity_type || entityType,
});

const SummaryStep = memo(props => {
  const {
    currentData,
    currentTools = [],
    draftData,
    onDraftChange,
    fieldApplyFlags,
    onToggleField,
    toolSelections,
    onValidationChange,
    validationScope,
    isBuildMode = false,
  } = props;

  const { mergedName, mergedDescription, mergedInstructions, mergedWelcome, mergedStarters } = useMemo(
    () => ({
      mergedName: fieldApplyFlags.name ? draftData.name || '' : currentData.name || '',
      mergedDescription: fieldApplyFlags.description
        ? draftData.description || ''
        : currentData.description || '',
      mergedInstructions: fieldApplyFlags.instructions
        ? draftData.instructions || ''
        : currentData.version_details?.instructions || '',
      mergedWelcome: fieldApplyFlags.welcome_message
        ? draftData.welcome_message || ''
        : currentData.version_details?.welcome_message || '',
      mergedStarters: fieldApplyFlags.conversation_starters
        ? draftData.conversation_starters || []
        : currentData.version_details?.conversation_starters || [],
    }),
    [currentData, draftData, fieldApplyFlags],
  );

  const mergedTools = useMemo(() => {
    const currentKeys = new Set(currentTools.map(t => `${resolveEntityType(t)}:${t.id}`));

    const allSuggestedKeys = getSuggestedToolKeys(draftData);

    const kept = currentTools
      .filter(t => {
        const key = `${resolveEntityType(t)}:${t.id}`;
        if (allSuggestedKeys.has(key)) return toolSelections?.toKeep?.has(key);
        return !toolSelections?.toRemove?.has(key);
      })
      .map(item => normalizeToolItem(item, resolveEntityType(item)));

    const addItems = [
      ...(draftData?.suggested_toolkits || []).map(item => normalizeToolItem(item, 'toolkit')),
      ...(draftData?.suggested_mcp || []).map(item => normalizeToolItem(item, 'mcp')),
      ...(draftData?.suggested_agents || []).map(item => normalizeToolItem(item, 'agent')),
      ...(draftData?.suggested_pipelines || []).map(item => normalizeToolItem(item, 'pipeline')),
      ...(draftData?.suggested_skills || []).map(item => normalizeToolItem(item, 'skill')),
    ].filter(
      item =>
        toolSelections?.toAdd?.has(`${item.entityType}:${item.id}`) &&
        !currentKeys.has(`${item.entityType}:${item.id}`),
    );

    return [...kept, ...addItems];
  }, [currentTools, draftData, toolSelections]);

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

  const handleFieldChange = useDraftFieldChange({ draftData, fieldApplyFlags, onDraftChange, onToggleField });

  const handleStartersChange = useCallback(
    updated => handleFieldChange('conversation_starters', updated),
    [handleFieldChange],
  );

  const startersGate = useConversationStartersAddGate({
    count: mergedStarters.length,
    hasBlank: mergedStarters.some(s => !s?.trim()),
  });

  const hasStarterErrors = useMemo(
    () => mergedStarters.some(s => s && s.length > MAX_CONVERSATION_STARTER_LENGTH),
    [mergedStarters],
  );

  // Only when building: the same rules as the create form. An existing agent may have no description
  // (the chat editor starts without one), and Apply must not be blocked by that.
  const isNameValid = !isBuildMode || mergedName.trim().length > 0;
  const isDescriptionValid = !isBuildMode || mergedDescription.trim().length > 0;
  const isValid = isNameValid && isDescriptionValid && !hasStarterErrors;

  useEffect(() => {
    onValidationChange?.(isValid);
  }, [isValid, onValidationChange]);

  return (
    <SummaryStepLayout>
      <SummaryField
        label="Name"
        value={mergedName}
        onChange={value => handleFieldChange('name', value)}
        maxLength={MAX_NAME_LENGTH}
        showCounter
        isInvalid={!isNameValid}
        error={isNameValid ? '' : 'Name is required'}
      />
      <SummaryField
        label="Description"
        value={mergedDescription}
        onChange={value => handleFieldChange('description', value)}
        multiline
        maxRows={3}
        maxLength={MAX_DESCRIPTION_LENGTH}
        showCounter
        isInvalid={!isDescriptionValid}
        error={isDescriptionValid ? '' : 'Description is required'}
      />
      <SummaryField
        label="Instructions"
        value={mergedInstructions}
        onChange={value => handleFieldChange('instructions', value)}
        multiline
        minRows={4}
        maxRows={10}
      />
      <SummaryField
        label="Welcome Message"
        value={mergedWelcome}
        onChange={value => handleFieldChange('welcome_message', value)}
        multiline
        maxRows={3}
        maxLength={MAX_WELCOME_MESSAGE_LENGTH}
      />
      <SummaryStartersEditor
        starters={mergedStarters}
        onChange={handleStartersChange}
        gate={startersGate}
        testIdPrefix="ai-edit-agent-summary"
      />
      <SummaryToolsSection
        items={mergedTools}
        renderItem={renderToolItem}
      />
    </SummaryStepLayout>
  );
});

SummaryStep.displayName = 'SummaryStep';

export default SummaryStep;
