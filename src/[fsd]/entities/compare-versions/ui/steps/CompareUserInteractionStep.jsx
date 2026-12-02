import { memo, useCallback, useMemo } from 'react';

import { Box, Typography } from '@mui/material';

import { EditEntityComparisonLayout, TextDiffHighlight } from '@/[fsd]/entities/edit-entity-with-ai';
import { CopyIconButton } from '@/[fsd]/shared/ui/button';

import { areStartersEqual } from '../../lib/helpers';
import CompareVersionHeader from '../CompareVersionHeader';

const CompareUserInteractionStep = memo(props => {
  const {
    leftVersion,
    rightVersion,
    leftData,
    rightData,
    leftEdits,
    rightEdits,
    onLeftEdit,
    onRightEdit,
    // Pipelines always show the Chat Starters block; agents hide it when neither version has starters
    alwaysShowStarters = false,
    // Each side can be shown to be read and copied from only: the public version never changes, and a viewer
    // cannot change their own version either
    leftReadOnly = false,
    rightReadOnly = false,
    leftHeaderSave,
    rightHeaderSave,
  } = props;

  const leftWelcome = leftEdits.welcome_message ?? leftData.welcome_message ?? '';
  const rightWelcome = rightEdits.welcome_message ?? rightData.welcome_message ?? '';

  const leftStarters = useMemo(
    () => leftEdits.conversation_starters ?? leftData.conversation_starters ?? [],
    [leftEdits.conversation_starters, leftData.conversation_starters],
  );
  const rightStarters = useMemo(
    () => rightEdits.conversation_starters ?? rightData.conversation_starters ?? [],
    [rightEdits.conversation_starters, rightData.conversation_starters],
  );

  // With alwaysShowStarters, at least one row, so a version without starters still shows an empty field
  const maxStarters = Math.max(leftStarters.length, rightStarters.length, alwaysShowStarters ? 1 : 0);

  const welcomeNoDiff = leftWelcome === rightWelcome;
  const startersNoDiff = useMemo(
    () => areStartersEqual(leftStarters, rightStarters),
    [leftStarters, rightStarters],
  );

  const handleLeftWelcomeChange = useCallback(val => onLeftEdit('welcome_message', val), [onLeftEdit]);
  const handleRightWelcomeChange = useCallback(val => onRightEdit('welcome_message', val), [onRightEdit]);

  const handleLeftStarterChange = useCallback(
    (index, val) => {
      const updated = [...leftStarters];
      updated[index] = val;
      onLeftEdit('conversation_starters', updated);
    },
    [leftStarters, onLeftEdit],
  );

  const handleRightStarterChange = useCallback(
    (index, val) => {
      const updated = [...rightStarters];
      updated[index] = val;
      onRightEdit('conversation_starters', updated);
    },
    [rightStarters, onRightEdit],
  );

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
        <Box sx={compareUserInteractionStepStyles.fieldsColumn}>
          <Box sx={compareUserInteractionStepStyles.fieldSection}>
            <Box sx={compareUserInteractionStepStyles.fieldHeader}>
              <Typography
                variant="labelMedium"
                color="text.primary"
              >
                Welcome Message
              </Typography>
              <CopyIconButton
                value={leftWelcome}
                tooltip={`Copy Welcome Message from version ${leftVersion?.name}`}
              />
            </Box>
            {welcomeNoDiff && (
              <Typography
                variant="bodySmall"
                color="text.secondary"
                sx={compareUserInteractionStepStyles.noDiffNote}
              >
                No differences in this section.
              </Typography>
            )}
            <Box sx={compareUserInteractionStepStyles.editableCard}>
              <TextDiffHighlight
                original={rightWelcome}
                modified={leftWelcome}
                mode="modified"
                editable={!leftReadOnly}
                onChange={handleLeftWelcomeChange}
              />
            </Box>
          </Box>

          {maxStarters > 0 && (
            <Box sx={compareUserInteractionStepStyles.fieldSectionGrow}>
              <Box sx={compareUserInteractionStepStyles.fieldHeader}>
                <Typography
                  variant="subtitle"
                  color="text.primary"
                >
                  Chat Starters
                </Typography>
              </Box>
              {startersNoDiff && (
                <Typography
                  variant="bodySmall"
                  color="text.secondary"
                  sx={compareUserInteractionStepStyles.noDiffNote}
                >
                  No differences in this section.
                </Typography>
              )}
              <Box sx={compareUserInteractionStepStyles.startersList}>
                {Array.from({ length: maxStarters }, (_, i) => {
                  const lVal = leftStarters[i] ?? null;
                  const rVal = rightStarters[i] ?? null;

                  return (
                    <Box
                      key={i}
                      sx={compareUserInteractionStepStyles.starterRow}
                    >
                      <Box sx={compareUserInteractionStepStyles.editableCard}>
                        <TextDiffHighlight
                          original={rVal ?? ''}
                          modified={lVal ?? ''}
                          mode="modified"
                          editable={!leftReadOnly}
                          onChange={val => handleLeftStarterChange(i, val)}
                        />
                      </Box>
                      <CopyIconButton
                        value={lVal ?? ''}
                        tooltip={`Copy Chat Starter ${i + 1} from version ${leftVersion?.name}`}
                        iconSx={{ fontSize: '1rem' }}
                      />
                    </Box>
                  );
                })}
              </Box>
            </Box>
          )}
        </Box>
      }
      suggestedContent={
        <Box sx={compareUserInteractionStepStyles.fieldsColumn}>
          <Box sx={compareUserInteractionStepStyles.fieldSection}>
            <Box sx={compareUserInteractionStepStyles.fieldHeader}>
              <Typography
                variant="labelMedium"
                color="text.primary"
              >
                Welcome Message
              </Typography>
              <CopyIconButton
                value={rightWelcome}
                tooltip={`Copy Welcome Message from version ${rightVersion?.name}`}
              />
            </Box>
            {welcomeNoDiff && (
              <Typography
                variant="bodySmall"
                color="text.secondary"
                sx={compareUserInteractionStepStyles.noDiffNote}
              >
                No differences in this section.
              </Typography>
            )}
            <Box sx={compareUserInteractionStepStyles.editableCard}>
              <TextDiffHighlight
                original={leftWelcome}
                modified={rightWelcome}
                mode="modified"
                editable={!rightReadOnly}
                onChange={handleRightWelcomeChange}
              />
            </Box>
          </Box>

          {maxStarters > 0 && (
            <Box sx={compareUserInteractionStepStyles.fieldSectionGrow}>
              <Box sx={compareUserInteractionStepStyles.fieldHeader}>
                <Typography
                  variant="subtitle"
                  color="text.primary"
                >
                  Chat Starters
                </Typography>
              </Box>
              {startersNoDiff && (
                <Typography
                  variant="bodySmall"
                  color="text.secondary"
                  sx={compareUserInteractionStepStyles.noDiffNote}
                >
                  No differences in this section.
                </Typography>
              )}
              <Box sx={compareUserInteractionStepStyles.startersList}>
                {Array.from({ length: maxStarters }, (_, i) => {
                  const lVal = leftStarters[i] ?? null;
                  const rVal = rightStarters[i] ?? null;

                  return (
                    <Box
                      key={i}
                      sx={compareUserInteractionStepStyles.starterRow}
                    >
                      <Box sx={compareUserInteractionStepStyles.editableCard}>
                        <TextDiffHighlight
                          original={lVal ?? ''}
                          modified={rVal ?? ''}
                          mode="modified"
                          editable={!rightReadOnly}
                          onChange={val => handleRightStarterChange(i, val)}
                        />
                      </Box>
                      <CopyIconButton
                        value={rVal ?? ''}
                        tooltip={`Copy Chat Starter ${i + 1} from version ${rightVersion?.name}`}
                        iconSx={{ fontSize: '1rem' }}
                      />
                    </Box>
                  );
                })}
              </Box>
            </Box>
          )}
        </Box>
      }
    />
  );
});

CompareUserInteractionStep.displayName = 'CompareUserInteractionStep';

/** @type {MuiSx} */
const compareUserInteractionStepStyles = {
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
  noDiffNote: {
    fontStyle: 'italic',
  },
  editableCard: ({ palette }) => ({
    padding: '0.5rem 1rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
    border: `0.0625rem solid ${palette.border.lines}`,
    minHeight: '2.5rem',
    maxHeight: '5.5rem',
    overflowY: 'auto',
    transition: 'border-color 0.2s ease',
    flex: 1,
    '&:hover': { borderColor: palette.border.hover },
    '&:focus-within': { borderColor: palette.primary.main },
  }),
  startersList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  starterRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
  },
};

export default CompareUserInteractionStep;
