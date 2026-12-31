import { memo, useMemo } from 'react';

import { Box, Typography } from '@mui/material';

import {
  EditEntityComparisonLayout,
  ToolSkillGroups,
  resolveEntityType,
} from '@/[fsd]/entities/edit-entity-with-ai';
import { ValidatedToolItemCard } from '@/[fsd]/features/toolkits/ui';
import BaseCheckbox from '@/[fsd]/shared/ui/checkbox/BaseCheckbox';

const normalizeToolItem = (item, entityType) => ({
  ...item,
  entityType: item.entity_type || entityType,
});

const ToolsSkillsStep = memo(props => {
  const { currentTools = [], draftData, toolSelections, onToggleTool, validationScope } = props;

  const allSuggestedItems = useMemo(
    () => [
      ...(draftData.suggested_toolkits || []).map(item => normalizeToolItem(item, 'toolkit')),
      ...(draftData.suggested_mcp || []).map(item => normalizeToolItem(item, 'mcp')),
      ...(draftData.suggested_agents || []).map(item => normalizeToolItem(item, 'agent')),
      ...(draftData.suggested_pipelines || []).map(item => normalizeToolItem(item, 'pipeline')),
      ...(draftData.suggested_skills || []).map(item => normalizeToolItem(item, 'skill')),
    ],
    [
      draftData.suggested_toolkits,
      draftData.suggested_mcp,
      draftData.suggested_agents,
      draftData.suggested_pipelines,
      draftData.suggested_skills,
    ],
  );

  const { addItems, keepItems, removeItems } = useMemo(() => {
    const currentKeys = new Set(currentTools.map(t => `${resolveEntityType(t)}:${t.id}`));
    const suggestedKeys = new Set(allSuggestedItems.map(item => `${item.entityType}:${item.id}`));

    return {
      addItems: allSuggestedItems.filter(item => !currentKeys.has(`${item.entityType}:${item.id}`)),
      // a kept suggestion is the attached tool, so it keeps the id of the tool record its errors are found by
      keepItems: allSuggestedItems
        .filter(item => currentKeys.has(`${item.entityType}:${item.id}`))
        .map(item => ({
          ...item,
          toolRecordId: currentTools.find(
            t => `${resolveEntityType(t)}:${t.id}` === `${item.entityType}:${item.id}`,
          )?.toolRecordId,
        })),
      removeItems: currentTools
        .filter(t => !suggestedKeys.has(`${resolveEntityType(t)}:${t.id}`))
        .map(item => normalizeToolItem(item, resolveEntityType(item))),
    };
  }, [currentTools, allSuggestedItems]);

  const currentItemsNormalized = useMemo(
    () => currentTools.map(item => normalizeToolItem(item, resolveEntityType(item))),
    [currentTools],
  );

  const renderCheckboxItem = (selectionKey, isChecked, item) => {
    const toolKey = `${item.entityType}:${item.id}`;
    return (
      <Box
        sx={styles.checkboxRow}
        onClick={() => onToggleTool(selectionKey, toolKey)}
      >
        <BaseCheckbox
          size="small"
          checked={isChecked(toolKey)}
          onChange={() => onToggleTool(selectionKey, toolKey)}
          onClick={e => e.stopPropagation()}
          sx={styles.checkbox}
        />
        <ValidatedToolItemCard
          item={item}
          entityType={item.entityType}
          validationScope={validationScope}
        />
      </Box>
    );
  };

  // Tools and skills are listed in their own groups, each group with its own heading
  const suggestedSections = [
    {
      id: 'toadd',
      items: addItems,
      toolsLabel: 'Suggested tools to add:',
      skillsLabel: 'Suggested skills to add:',
      render: item => renderCheckboxItem('toAdd', key => toolSelections.toAdd.has(key), item),
    },
    {
      id: 'tokeep',
      items: keepItems,
      toolsLabel: 'Suggested tools to keep:',
      skillsLabel: 'Suggested skills to keep:',
      render: item => renderCheckboxItem('toKeep', key => toolSelections.toKeep?.has(key) ?? true, item),
    },
    {
      id: 'toremove',
      items: removeItems,
      toolsLabel: 'Suggested tools to remove:',
      skillsLabel: 'Suggested skills to remove:',
      render: item => renderCheckboxItem('toRemove', key => toolSelections.toRemove.has(key), item),
    },
  ].filter(section => section.items.length > 0);

  // Only additions are suggested (a new agent has nothing to keep or remove), so the headings need no "to add"
  const onlyAdditions = suggestedSections.length === 1 && suggestedSections[0].id === 'toadd';

  return (
    <EditEntityComparisonLayout
      independentScroll
      currentContent={
        <Box sx={styles.currentColumn}>
          {currentItemsNormalized.length > 0 ? (
            <ToolSkillGroups
              items={currentItemsNormalized}
              toolsLabel="Tools:"
              skillsLabel="Skills:"
              testIdPrefix="ai-edit-agent-current"
              stickyLabels
              renderItem={item => (
                <ValidatedToolItemCard
                  item={item}
                  entityType={item.entityType}
                  validationScope={validationScope}
                />
              )}
            />
          ) : (
            <Typography sx={styles.emptyText}>No tools, agents, pipelines or skills attached</Typography>
          )}
        </Box>
      }
      suggestedContent={
        <Box
          sx={styles.suggestedColumn}
          data-testid="ai-edit-agent-suggested-column"
        >
          {suggestedSections.map(section => (
            <Box
              key={section.id}
              sx={styles.section}
            >
              <ToolSkillGroups
                items={section.items}
                toolsLabel={onlyAdditions ? 'Suggested tools:' : section.toolsLabel}
                skillsLabel={onlyAdditions ? 'Suggested skills:' : section.skillsLabel}
                testIdPrefix={`ai-edit-agent-${section.id}`}
                stickyLabels
                renderItem={section.render}
              />
            </Box>
          ))}
        </Box>
      }
    />
  );
});

ToolsSkillsStep.displayName = 'ToolsSkillsStep';

/** @type {MuiSx} */
const styles = {
  currentColumn: {
    display: 'flex',
    flexDirection: 'column',
    padding: '1.5rem 2rem',
  },
  suggestedColumn: {
    display: 'flex',
    flexDirection: 'column',
    // the column scrolls on its own, so the last card needs room above the footer border
    paddingBottom: '1.5rem',
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    padding: '1.5rem 2rem 0',
  },
  checkboxRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    cursor: 'pointer',
  },
  checkbox: {
    padding: '0.25rem',
    flexShrink: 0,
  },
  emptyText: {
    fontSize: '0.75rem',
    color: 'text.primary',
    fontStyle: 'italic',
  },
};

export default ToolsSkillsStep;
