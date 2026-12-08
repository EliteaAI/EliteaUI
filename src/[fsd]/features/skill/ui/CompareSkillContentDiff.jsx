import { memo, useCallback } from 'react';

import { Box, CircularProgress, Typography } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip';
import { compareIconButtonStyles } from '@/[fsd]/entities/compare-versions';
import { TextDiffHighlight } from '@/[fsd]/entities/edit-entity-with-ai';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import EditIcon from '@/assets/edit.svg?react';

import { buildSkillContentEdit } from '../lib/helpers';
import { useCompareSkillContent } from '../lib/hooks/useCompareSkillContent.hooks';
import CompareSkillFiles from './CompareSkillFiles';
import CompareSkillProjectContextToggle from './CompareSkillProjectContextToggle';

const contextLabel = ignoreProjectContext => (ignoreProjectContext ? 'Not included' : 'Included');

// What an attached skill differs by from the same skill on the other side (when there is one): its instructions,
// "Include project context" and files. The instructions are changed with the Edit button in their section;
// "Include project context" can be changed here, when the side can be.
const CompareSkillContentDiff = memo(props => {
  const {
    skill,
    other,
    edit,
    otherEdit,
    editable = false,
    onChange,
    onEdit,
    editLabel = 'Edit instructions',
    editTestId,
  } = props;
  const styles = compareSkillContentDiffStyles();

  const own = useCompareSkillContent(skill, edit);
  // Without a counterpart the skill is shown as it is, with nothing to differ from
  const counterpart = useCompareSkillContent(other ?? skill, other ? otherEdit : edit);

  const handleProjectContext = useCallback(
    event =>
      onChange?.(
        buildSkillContentEdit({
          skill,
          instructions: own.instructions,
          ignoreProjectContext: !event.target.checked,
          saved: own.saved,
        }),
      ),
    [onChange, skill, own.instructions, own.saved],
  );

  if (own.isLoading || counterpart.isLoading) {
    return (
      <Box sx={styles.root}>
        <CircularProgress size={16} />
      </Box>
    );
  }

  const sameInstructions = Boolean(other) && own.instructions === counterpart.instructions;
  const isContextKnown =
    Boolean(other) &&
    own.ignoreProjectContext !== undefined &&
    counterpart.ignoreProjectContext !== undefined;
  const sameContext = own.ignoreProjectContext === counterpart.ignoreProjectContext;

  return (
    <Box
      sx={styles.root}
      data-testid={`compare-skill-diff-${skill.skill_id}`}
    >
      <Box sx={styles.section}>
        <Box sx={styles.sectionHeader}>
          <Typography
            variant="labelMedium"
            color="text.primary"
          >
            Instructions
          </Typography>
          {onEdit && (
            <StyledTooltip
              title={editLabel}
              placement="top"
            >
              <Box component="span">
                <Button.BaseBtn
                  variant={BUTTON_VARIANTS.elitea}
                  color={BUTTON_COLORS.tertiary}
                  aria-label={editLabel}
                  sx={compareIconButtonStyles}
                  onClick={onEdit}
                  data-testid={editTestId}
                  startIcon={<EditIcon />}
                />
              </Box>
            </StyledTooltip>
          )}
        </Box>
        {sameInstructions && (
          <Typography
            variant="bodySmall"
            color="text.secondary"
            data-testid={`compare-skill-diff-same-${skill.skill_id}`}
          >
            No differences in the instructions.
          </Typography>
        )}
        <Box sx={styles.diff}>
          <TextDiffHighlight
            original={counterpart.instructions}
            modified={own.instructions}
            mode="modified"
          />
        </Box>
      </Box>
      <CompareSkillProjectContextToggle
        ignoreProjectContext={own.ignoreProjectContext}
        disabled={!editable || own.isLocked}
        note={
          isContextKnown && !sameContext
            ? `${contextLabel(counterpart.ignoreProjectContext)} on the other side`
            : ''
        }
        testId={`compare-skill-diff-context-${skill.skill_id}`}
        onChange={handleProjectContext}
      />
      <CompareSkillFiles
        skill={skill}
        other={other}
        readOnly={!editable || own.isLocked}
      />
    </Box>
  );
});

CompareSkillContentDiff.displayName = 'CompareSkillContentDiff';

/** @type {MuiSx} */
const compareSkillContentDiffStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '0.5rem',
  },
  diff: ({ palette }) => ({
    maxHeight: '12rem',
    overflow: 'auto',
    padding: '0.5rem',
    borderRadius: '0.375rem',
    border: `0.0625rem solid ${palette.border.lines}`,
  }),
});

export default CompareSkillContentDiff;
