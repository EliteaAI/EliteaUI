import { memo, useCallback } from 'react';

import { Box, IconButton, Typography } from '@mui/material';

import Tooltip from '@/ComponentsLib/Tooltip';
import { Input, Text } from '@/[fsd]/shared/ui';
import BaseBtn, { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import PlusIcon from '@/assets/plus-icon.svg?react';
import { MAX_CONVERSATION_STARTER_LENGTH } from '@/common/constants';
import CloseIcon from '@/components/Icons/CloseIcon';

/**
 * Chat starters list of the Summary step: editable rows, remove buttons and the "+ Starter" button with
 * its "n/max added" counter. `gate` is the add rule ({ maxStarters, isOverLimit, disableAdd, addTooltip })
 * computed by the caller, so this component does not depend on the agent feature.
 *
 * Test ids: `${testIdPrefix}-starter-${index}`, `-starter-remove-${index}`, `-starter-add`,
 * `-starters-limit-counter`.
 */
const SummaryStartersEditor = memo(props => {
  const { starters, onChange, gate, testIdPrefix } = props;
  const { maxStarters, isOverLimit: isOverStartersLimit, disableAdd, addTooltip } = gate;

  const handleChange = useCallback(
    (index, value) => onChange(starters.map((item, i) => (i === index ? value : item))),
    [onChange, starters],
  );

  const handleRemove = useCallback(
    index => onChange(starters.filter((_, i) => i !== index)),
    [onChange, starters],
  );

  const handleAdd = useCallback(() => onChange([...starters, '']), [onChange, starters]);

  const styles = summaryStartersEditorStyles();

  return (
    <Box sx={styles.section}>
      <Typography sx={styles.sectionLabel}>Chat starters:</Typography>
      <Box sx={styles.startersList}>
        {starters.map((starter, index) => {
          const isOverLimit = starter && starter.length > MAX_CONVERSATION_STARTER_LENGTH;

          return (
            <Box
              key={index}
              sx={styles.starterRow}
            >
              <Box sx={styles.starterColumn}>
                <Box sx={[styles.starterCard, isOverLimit && styles.starterCardError]}>
                  <Input.InputBase
                    fullWidth
                    multiline
                    maxRows={3}
                    minRows={1}
                    disableUnderline
                    value={starter}
                    onChange={e => handleChange(index, e.target.value)}
                    enableAutoBlur={false}
                    inputProps={{ 'data-testid': `${testIdPrefix}-starter-${index}` }}
                    sx={styles.starterInput}
                  />
                </Box>
                {(isOverLimit || starter?.length > 0) && (
                  <Box sx={styles.starterFooter}>
                    {isOverLimit ? (
                      <Typography sx={styles.fieldError}>
                        {`Chat starter must be ${MAX_CONVERSATION_STARTER_LENGTH} characters or less`}
                      </Typography>
                    ) : (
                      <Box />
                    )}
                    <Text.CharacterCounter
                      value={starter}
                      maxLength={MAX_CONVERSATION_STARTER_LENGTH}
                      hideMaxLimitMessage
                      sx={styles.characterCounter}
                    />
                  </Box>
                )}
              </Box>
              <IconButton
                size="small"
                onClick={() => handleRemove(index)}
                sx={styles.removeBtn}
                data-testid={`${testIdPrefix}-starter-remove-${index}`}
              >
                <CloseIcon sx={styles.removeIcon} />
              </IconButton>
            </Box>
          );
        })}
        <Box sx={styles.addStarterRow}>
          <Tooltip
            placement="top-start"
            title={addTooltip}
          >
            <Box sx={styles.addStarterWrapper}>
              <BaseBtn
                variant={BUTTON_VARIANTS.iconLabel}
                size="small"
                disabled={disableAdd}
                data-testid={`${testIdPrefix}-starter-add`}
                onClick={handleAdd}
                startIcon={<PlusIcon />}
              >
                Starter
              </BaseBtn>
            </Box>
          </Tooltip>
          <Typography
            sx={[styles.addedCount, isOverStartersLimit && styles.addedCountOverLimit]}
            data-testid={`${testIdPrefix}-starters-limit-counter`}
            data-over-limit={isOverStartersLimit ? 'true' : undefined}
          >
            {starters.length}/{maxStarters} added.
          </Typography>
        </Box>
      </Box>
    </Box>
  );
});

SummaryStartersEditor.displayName = 'SummaryStartersEditor';

/** @type {MuiSx} */
const summaryStartersEditorStyles = () => ({
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    paddingTop: '0.5rem',
  },
  sectionLabel: {
    fontSize: '0.75rem',
    fontWeight: 500,
    lineHeight: '1rem',
    letterSpacing: '0.045rem',
    textTransform: 'uppercase',
    color: 'text.primary',
  },
  startersList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  starterRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.625rem',
  },
  starterColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
    flex: 1,
    minWidth: 0,
  },
  starterFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  starterCard: ({ palette }) => ({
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
  starterCardError: ({ palette }) => ({
    borderColor: palette.error.main,
    '&:hover': { borderColor: palette.error.main },
    '&:focus-within': { borderColor: palette.error.main },
  }),
  starterInput: ({ palette }) => ({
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
    '& textarea': {
      padding: '0 !important',
      margin: '0 !important',
    },
    padding: 0,
  }),
  removeBtn: ({ palette }) => ({
    padding: '0.5rem',
    color: palette.text.primary,
    '&:hover': {
      backgroundColor: palette.background.interactiveItem.hover,
    },
    '&:active': {
      backgroundColor: palette.components.button.background.tertiary.pressed,
    },
  }),
  removeIcon: {
    fontSize: '1rem',
  },
  addStarterRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.625rem',
  },
  addStarterWrapper: {
    display: 'inline-flex',
  },
  addedCount: {
    fontSize: '0.75rem',
    lineHeight: '1rem',
    color: 'text.primary',
  },
  addedCountOverLimit: {
    color: 'text.attention',
  },
  fieldError: {
    fontSize: '0.75rem',
    color: 'error.main',
  },
  characterCounter: {
    alignSelf: 'flex-end',
  },
});

export default SummaryStartersEditor;
