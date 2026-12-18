import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { Input, Text } from '@/[fsd]/shared/ui';

/**
 * One editable field of the Summary step: label, bordered input card, optional character counter and
 * error text. Shared by the agent and pipeline summaries.
 */
const SummaryField = memo(props => {
  const {
    label,
    value,
    onChange,
    multiline = false,
    minRows,
    maxRows,
    maxLength,
    showCounter = false,
    error = '',
    isInvalid = false,
    isCode = false,
    inputTestId,
  } = props;

  const styles = summaryFieldStyles();

  return (
    <Box sx={styles.field}>
      <Typography sx={styles.label}>{label}</Typography>
      <Box sx={[styles.editableCard, (isInvalid || Boolean(error)) && styles.errorCard]}>
        <Input.InputBase
          fullWidth
          multiline={multiline}
          minRows={minRows}
          maxRows={maxRows}
          value={value}
          onChange={e => onChange(e.target.value)}
          inputProps={{
            ...(maxLength ? { maxLength } : {}),
            ...(inputTestId ? { 'data-testid': inputTestId } : {}),
          }}
          enableAutoBlur={false}
          disableUnderline
          sx={[styles.cardInput, isCode && styles.codeInput]}
        />
      </Box>
      {error && <Typography sx={styles.fieldError}>{error}</Typography>}
      {showCounter && value.length > 0 && (
        <Text.CharacterCounter
          value={value}
          maxLength={maxLength}
          hideMaxLimitMessage
          sx={styles.characterCounter}
        />
      )}
    </Box>
  );
});

SummaryField.displayName = 'SummaryField';

/** @type {MuiSx} */
const summaryFieldStyles = () => ({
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
    transition: 'border-color 0.2s ease',
    '&:hover': { borderColor: palette.border.hover },
    '&:focus-within': { borderColor: palette.primary.main },
  }),
  errorCard: ({ palette }) => ({
    borderColor: palette.error.main,
    '&:hover': { borderColor: palette.error.main },
    '&:focus-within': { borderColor: palette.error.main },
  }),
  cardInput: ({ palette }) => ({
    '& .MuiInputBase-input': {
      padding: '0 !important',
      margin: '0 !important',
      fontSize: '0.875rem',
      fontWeight: 400,
      lineHeight: '1.5rem',
      color: palette.text.secondary,
      caretColor: palette.text.secondary,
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
  codeInput: {
    '& .MuiInputBase-input': {
      fontFamily: 'monospace',
      fontSize: '0.8125rem',
    },
  },
  fieldError: {
    fontSize: '0.75rem',
    color: 'error.main',
  },
  characterCounter: {
    alignSelf: 'flex-end',
  },
});

export default SummaryField;
