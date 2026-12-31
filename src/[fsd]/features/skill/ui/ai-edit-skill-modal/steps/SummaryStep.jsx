import { memo, useEffect, useMemo } from 'react';

import { Box, Typography } from '@mui/material';

import { useDraftFieldChange } from '@/[fsd]/entities/edit-entity-with-ai';
import { SKILL_NAME_MAX_LENGTH } from '@/[fsd]/features/skill/lib/constants';
import { validateSkillDraft } from '@/[fsd]/features/skill/lib/helpers';
import { useSkillInstructionsMaxLength } from '@/[fsd]/features/skill/lib/hooks';
import { Input, Text } from '@/[fsd]/shared/ui';
import { MAX_DESCRIPTION_LENGTH } from '@/common/constants';

const SummaryStep = memo(props => {
  const {
    currentData,
    draftData,
    onDraftChange,
    fieldApplyFlags,
    onToggleField,
    onValidationChange,
    isBuildMode = false,
  } = props;
  const maxInstructionsLength = useSkillInstructionsMaxLength();

  const { mergedName, mergedDescription, mergedInstructions } = useMemo(
    () => ({
      mergedName: fieldApplyFlags.name ? draftData.name || '' : currentData.name || '',
      mergedDescription: fieldApplyFlags.description
        ? draftData.description || ''
        : currentData.description || '',
      mergedInstructions: fieldApplyFlags.instructions
        ? draftData.instructions || ''
        : currentData.version_details?.instructions || '',
    }),
    [currentData, draftData, fieldApplyFlags],
  );

  const handleFieldChange = useDraftFieldChange({ draftData, fieldApplyFlags, onDraftChange, onToggleField });

  // Only when building: the same rules as the create form. An existing skill is saved through its own
  // validation, and Apply must not be blocked here.
  const validationErrors = useMemo(
    () =>
      isBuildMode
        ? validateSkillDraft(
            { name: mergedName, description: mergedDescription, instructions: mergedInstructions },
            maxInstructionsLength,
          )
        : {},
    [isBuildMode, mergedName, mergedDescription, mergedInstructions, maxInstructionsLength],
  );
  const isValid = Object.keys(validationErrors).length === 0;

  useEffect(() => {
    onValidationChange?.(isValid);
  }, [isValid, onValidationChange]);

  return (
    <Box sx={styles.container}>
      <Box sx={styles.field}>
        <Typography sx={styles.label}>Name</Typography>
        <Box sx={styles.editableCard}>
          <Input.InputBase
            fullWidth
            value={mergedName}
            onChange={e => handleFieldChange('name', e.target.value)}
            inputProps={{ maxLength: SKILL_NAME_MAX_LENGTH }}
            enableAutoBlur={false}
            disableUnderline
            sx={styles.cardInput}
          />
        </Box>
        {validationErrors.name && <Typography sx={styles.fieldError}>{validationErrors.name}</Typography>}
        <Text.CharacterCounter
          value={mergedName}
          maxLength={SKILL_NAME_MAX_LENGTH}
          hideMaxLimitMessage
          sx={styles.characterCounter}
        />
      </Box>

      <Box sx={styles.field}>
        <Typography sx={styles.label}>Description</Typography>
        <Box sx={styles.editableCard}>
          <Input.InputBase
            fullWidth
            multiline
            minRows={2}
            maxRows={4}
            value={mergedDescription}
            onChange={e => handleFieldChange('description', e.target.value)}
            inputProps={{ maxLength: MAX_DESCRIPTION_LENGTH }}
            enableAutoBlur={false}
            disableUnderline
            sx={styles.cardInput}
          />
        </Box>
        {validationErrors.description && (
          <Typography sx={styles.fieldError}>{validationErrors.description}</Typography>
        )}
        <Text.CharacterCounter
          value={mergedDescription}
          maxLength={MAX_DESCRIPTION_LENGTH}
          hideMaxLimitMessage
          sx={styles.characterCounter}
        />
      </Box>

      <Box sx={styles.field}>
        <Typography sx={styles.label}>Instructions</Typography>
        <Box sx={styles.editableCard}>
          <Input.InputBase
            fullWidth
            multiline
            minRows={4}
            maxRows={10}
            value={mergedInstructions}
            onChange={e => handleFieldChange('instructions', e.target.value)}
            inputProps={{ maxLength: maxInstructionsLength }}
            enableAutoBlur={false}
            disableUnderline
            sx={styles.cardInput}
          />
        </Box>
        {validationErrors.instructions && (
          <Typography sx={styles.fieldError}>{validationErrors.instructions}</Typography>
        )}
        <Text.CharacterCounter
          value={mergedInstructions}
          maxLength={maxInstructionsLength}
          hideMaxLimitMessage
          sx={styles.characterCounter}
        />
      </Box>
    </Box>
  );
});

SummaryStep.displayName = 'SkillEditSummaryStep';

/** @type {MuiSx} */
const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    padding: '1rem 2rem 1.25rem',
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    maxWidth: '50rem',
    width: '100%',
    margin: '0 auto',
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  label: {
    fontSize: '0.875rem',
    fontWeight: 500,
    lineHeight: '1.5rem',
    color: 'text.primary',
  },
  editableCard: ({ palette }) => ({
    flex: 1,
    minWidth: 0,
    padding: '0.5rem 1rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
    border: `0.0625rem solid ${palette.border.lines}`,
  }),
  cardInput: ({ palette }) => ({
    '& .MuiInputBase-input': {
      padding: '0 !important',
      margin: '0 !important',
      fontSize: '0.875rem',
      fontWeight: 400,
      lineHeight: '1.5rem',
      color: palette.text.secondary,
    },
    '& .MuiInputBase-root': {
      padding: '0 !important',
      minHeight: 'unset',
      '&::before, &::after': {
        display: 'none !important',
      },
    },
    '& .MuiInput-underline::before, & .MuiInput-underline::after': {
      display: 'none !important',
    },
    '& textarea': {
      padding: '0 !important',
      margin: '0 !important',
    },
    padding: 0,
  }),
  fieldError: ({ palette }) => ({
    fontSize: '0.75rem',
    lineHeight: '1rem',
    color: palette.error.main,
  }),
  characterCounter: {
    alignSelf: 'flex-end',
  },
};

export default SummaryStep;
