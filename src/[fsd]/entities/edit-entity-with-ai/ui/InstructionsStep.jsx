import { memo, useCallback } from 'react';

import { Box, Typography } from '@mui/material';

import { Text } from '@/[fsd]/shared/ui';

import { useEditEntityLayout } from '../lib/hooks/useEditEntityLayout.hooks';
import ApplyChangesToggle from './ApplyChangesToggle';
import EditEntityComparisonLayout from './EditEntityComparisonLayout';
import TextDiffHighlight from './TextDiffHighlight';

const InstructionsStep = memo(props => {
  const { currentData, draftData, onDraftChange, fieldApplyFlags, onToggleField, maxLength } = props;

  const { isBuildMode, isSingleLayout } = useEditEntityLayout();

  const currentInstructions = currentData.version_details?.instructions || '';
  const suggestedInstructions = draftData.instructions || '';
  const diffOriginalInstructions = isSingleLayout ? suggestedInstructions : currentInstructions;

  const handleChange = useCallback(
    newText => {
      onDraftChange({ ...draftData, instructions: newText });
    },
    [draftData, onDraftChange],
  );

  return (
    <EditEntityComparisonLayout
      currentContent={
        <Box sx={styles.fieldSection}>
          <Typography sx={styles.fieldLabel}>Instructions</Typography>
          <Box sx={styles.readOnlyCard}>
            {currentInstructions ? (
              <TextDiffHighlight
                original={currentInstructions}
                modified={suggestedInstructions}
                mode="original"
              />
            ) : (
              <Typography sx={styles.emptyText}>{isBuildMode ? 'Not filled' : 'No instructions'}</Typography>
            )}
          </Box>
        </Box>
      }
      suggestedContent={
        <Box sx={styles.fieldSection}>
          <Box sx={styles.fieldHeader}>
            <Typography sx={styles.fieldLabel}>Instructions</Typography>
            <ApplyChangesToggle
              checked={fieldApplyFlags.instructions}
              hidden={isBuildMode && !currentInstructions}
              onChange={() => onToggleField('instructions')}
            />
          </Box>
          <Box sx={styles.editableCard}>
            <TextDiffHighlight
              original={diffOriginalInstructions}
              modified={suggestedInstructions}
              mode="modified"
              editable
              onChange={handleChange}
              maxLength={maxLength}
            />
          </Box>
          {maxLength ? (
            <Text.CharacterCounter
              value={suggestedInstructions}
              maxLength={maxLength}
              hideMaxLimitMessage
              sx={styles.characterCounter}
            />
          ) : null}
        </Box>
      }
    />
  );
});

InstructionsStep.displayName = 'EditEntityInstructionsStep';

/** @type {MuiSx} */
const styles = {
  fieldSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    padding: '1rem 2rem 1.25rem',
    flex: 1,
    minHeight: 0,
  },
  fieldHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: '0.875rem',
    fontWeight: 500,
    lineHeight: '1.5rem',
    color: 'text.primary',
  },
  emptyText: {
    fontSize: '0.75rem',
    color: 'text.primary',
    fontStyle: 'italic',
  },
  readOnlyCard: ({ palette }) => ({
    padding: '0.5rem 1rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
    border: `0.0625rem solid ${palette.border.lines}`,
    flex: 1,
    minHeight: 0,
    overflow: 'auto',
  }),
  editableCard: ({ palette }) => ({
    padding: '0.5rem 1rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
    border: `0.0625rem solid ${palette.border.lines}`,
    flex: 1,
    minHeight: 0,
    overflow: 'auto',
    transition: 'border-color 0.2s ease',
    '&:hover': { borderColor: palette.border.hover },
    '&:focus-within': { borderColor: palette.primary.main },
  }),
  characterCounter: {
    alignSelf: 'flex-end',
  },
};

export default InstructionsStep;
