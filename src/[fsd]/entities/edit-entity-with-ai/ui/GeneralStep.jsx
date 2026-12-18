import { memo, useCallback } from 'react';

import { Box, Typography } from '@mui/material';

import { Text } from '@/[fsd]/shared/ui';
import { MAX_DESCRIPTION_LENGTH, MAX_NAME_LENGTH } from '@/common/constants';

import { useEditEntityLayout } from '../lib/hooks/useEditEntityLayout.hooks';
import ApplyChangesToggle from './ApplyChangesToggle';
import EditEntityComparisonLayout from './EditEntityComparisonLayout';
import TextDiffHighlight from './TextDiffHighlight';

const GeneralStep = memo(props => {
  const {
    currentData,
    draftData,
    onDraftChange,
    fieldApplyFlags,
    onToggleField,
    nameMaxLength = MAX_NAME_LENGTH,
  } = props;

  const { isBuildMode, isSingleLayout } = useEditEntityLayout();
  const emptyDescriptionText = isBuildMode ? 'Not filled' : 'No description';

  const currentName = currentData.name || '';
  const currentDescription = currentData.description || '';
  const suggestedName = draftData.name || '';
  const suggestedDescription = draftData.description || '';
  // Nothing to compare with in the one-column window: show the suggestion without highlights
  const diffOriginalName = isSingleLayout ? suggestedName : currentName;
  const diffOriginalDescription = isSingleLayout ? suggestedDescription : currentDescription;

  const handleNameChange = useCallback(
    newText => {
      onDraftChange({ ...draftData, name: newText.slice(0, nameMaxLength) });
    },
    [draftData, onDraftChange, nameMaxLength],
  );

  const handleDescriptionChange = useCallback(
    newText => {
      onDraftChange({ ...draftData, description: newText.slice(0, MAX_DESCRIPTION_LENGTH) });
    },
    [draftData, onDraftChange],
  );

  return (
    <EditEntityComparisonLayout
      currentContent={
        <Box sx={styles.fieldsColumn}>
          <Box sx={styles.fieldSection}>
            <Typography sx={styles.fieldLabel}>Name</Typography>
            <Box sx={styles.readOnlyCard}>
              <TextDiffHighlight
                original={currentName}
                modified={suggestedName}
                mode="original"
              />
            </Box>
          </Box>
          <Box sx={[styles.fieldSectionGrow, { minHeight: '15rem' }]}>
            <Typography sx={styles.fieldLabel}>Description</Typography>
            <Box sx={styles.readOnlyCardGrow}>
              {currentDescription ? (
                <TextDiffHighlight
                  original={currentDescription}
                  modified={suggestedDescription}
                  mode="original"
                />
              ) : (
                <Typography sx={styles.emptyText}>{emptyDescriptionText}</Typography>
              )}
            </Box>
          </Box>
        </Box>
      }
      suggestedContent={
        <Box sx={styles.fieldsColumn}>
          <Box sx={styles.fieldSection}>
            <Box sx={styles.fieldHeader}>
              <Typography sx={styles.fieldLabel}>Name</Typography>
              <ApplyChangesToggle
                checked={fieldApplyFlags.name}
                hidden={isBuildMode && !currentName}
                onChange={() => onToggleField('name')}
              />
            </Box>
            <Box sx={styles.editableCard}>
              <TextDiffHighlight
                original={diffOriginalName}
                modified={suggestedName}
                mode="modified"
                editable
                onChange={handleNameChange}
                maxLength={nameMaxLength}
              />
            </Box>
            {suggestedName.length > 0 && (
              <Text.CharacterCounter
                value={suggestedName}
                maxLength={nameMaxLength}
                hideMaxLimitMessage
                sx={styles.characterCounter}
              />
            )}
          </Box>
          <Box sx={[styles.fieldSectionGrow, { minHeight: '15rem' }]}>
            <Box sx={styles.fieldHeader}>
              <Typography sx={styles.fieldLabel}>Description</Typography>
              <ApplyChangesToggle
                checked={fieldApplyFlags.description}
                hidden={isBuildMode && !currentDescription}
                onChange={() => onToggleField('description')}
              />
            </Box>
            <Box sx={styles.editableCardGrow}>
              <TextDiffHighlight
                original={diffOriginalDescription}
                modified={suggestedDescription}
                mode="modified"
                editable
                onChange={handleDescriptionChange}
                maxLength={MAX_DESCRIPTION_LENGTH}
              />
            </Box>
            {suggestedDescription.length > 0 && (
              <Text.CharacterCounter
                value={suggestedDescription}
                maxLength={MAX_DESCRIPTION_LENGTH}
                hideMaxLimitMessage
                sx={styles.characterCounter}
              />
            )}
          </Box>
        </Box>
      }
    />
  );
});

GeneralStep.displayName = 'EditEntityGeneralStep';

/** @type {MuiSx} */
const styles = {
  fieldsColumn: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
  },
  fieldSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    padding: '1rem 2rem 1.25rem',
  },
  fieldSectionGrow: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    padding: '0 2rem 1.25rem',
    flex: 1,
    minHeight: 0,
  },
  fieldHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emptyText: {
    fontSize: '0.75rem',
    color: 'text.primary',
    fontStyle: 'italic',
  },
  fieldLabel: {
    fontSize: '0.875rem',
    fontWeight: 500,
    lineHeight: '1.5rem',
    color: 'text.primary',
  },
  readOnlyCard: ({ palette }) => ({
    padding: '0.5rem 1rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
    border: `0.0625rem solid ${palette.border.lines}`,
    minHeight: '2.5rem',
  }),
  readOnlyCardGrow: ({ palette }) => ({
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
    minHeight: '2.5rem',
    transition: 'border-color 0.2s ease',
    '&:hover': { borderColor: palette.border.hover },
    '&:focus-within': { borderColor: palette.primary.main },
  }),
  editableCardGrow: ({ palette }) => ({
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

export default GeneralStep;
