import { memo, useCallback } from 'react';

import { Box, Typography } from '@mui/material';

import { EditEntityComparisonLayout, TextDiffHighlight } from '@/[fsd]/entities/edit-entity-with-ai';
import { CopyIconButton } from '@/[fsd]/shared/ui/button';

import CompareVersionHeader from '../CompareVersionHeader';

const CompareInstructionsStep = memo(props => {
  const {
    leftVersion,
    rightVersion,
    leftData,
    rightData,
    leftEdits,
    rightEdits,
    onLeftEdit,
    onRightEdit,
    // Each side can be shown to be read and copied from only: the public version never changes, and a viewer
    // cannot change their own version either
    leftReadOnly = false,
    rightReadOnly = false,
    leftHeaderSave,
    rightHeaderSave,
  } = props;

  const leftValue = leftEdits.instructions ?? leftData.instructions ?? '';
  const rightValue = rightEdits.instructions ?? rightData.instructions ?? '';
  const noDiff = leftValue === rightValue;

  const handleLeftChange = useCallback(val => onLeftEdit('instructions', val), [onLeftEdit]);
  const handleRightChange = useCallback(val => onRightEdit('instructions', val), [onRightEdit]);

  return (
    <EditEntityComparisonLayout
      currentLabel={
        <CompareVersionHeader
          version={leftVersion}
          save={leftHeaderSave}
          saveTestId="compare-header-save-left"
        />
      }
      suggestedLabel={
        <CompareVersionHeader
          version={rightVersion}
          save={rightHeaderSave}
          saveTestId="compare-header-save-right"
        />
      }
      currentContent={
        <Box sx={compareInstructionsStepStyles.fieldSection}>
          <Box sx={compareInstructionsStepStyles.fieldHeader}>
            <Typography
              variant="labelMedium"
              color="text.primary"
            >
              Instructions
            </Typography>
            <CopyIconButton
              value={leftValue}
              tooltip={`Copy Instructions from version ${leftVersion?.name}`}
            />
          </Box>
          {noDiff && (
            <Typography
              variant="bodySmall"
              color="text.secondary"
              sx={compareInstructionsStepStyles.noDiffNote}
            >
              No differences in this section.
            </Typography>
          )}
          <Box sx={compareInstructionsStepStyles.editableCard}>
            <TextDiffHighlight
              original={rightValue}
              modified={leftValue}
              mode="modified"
              editable={!leftReadOnly}
              onChange={handleLeftChange}
            />
          </Box>
        </Box>
      }
      suggestedContent={
        <Box sx={compareInstructionsStepStyles.fieldSection}>
          <Box sx={compareInstructionsStepStyles.fieldHeader}>
            <Typography
              variant="labelMedium"
              color="text.primary"
            >
              Instructions
            </Typography>
            <CopyIconButton
              value={rightValue}
              tooltip={`Copy Instructions from version ${rightVersion?.name}`}
            />
          </Box>
          {noDiff && (
            <Typography
              variant="bodySmall"
              color="text.secondary"
              sx={compareInstructionsStepStyles.noDiffNote}
            >
              No differences in this section.
            </Typography>
          )}
          <Box sx={compareInstructionsStepStyles.editableCard}>
            <TextDiffHighlight
              original={leftValue}
              modified={rightValue}
              mode="modified"
              editable={!rightReadOnly}
              onChange={handleRightChange}
            />
          </Box>
        </Box>
      }
    />
  );
});

CompareInstructionsStep.displayName = 'CompareInstructionsStep';

/** @type {MuiSx} */
const compareInstructionsStepStyles = {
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
  noDiffNote: {
    fontStyle: 'italic',
  },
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
};

export default CompareInstructionsStep;
