import { memo, useCallback, useState } from 'react';

import { Box, Typography } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip';
import { ToolItemCard } from '@/[fsd]/entities/edit-entity-with-ai';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import DeleteIcon from '@/assets/delete.svg?react';

import { COMPARE_MESSAGES } from '../../lib/constants/compareVersions.constants';
import { useCompareSkillControls } from '../../lib/context';
import { compareIconButtonStyles } from '../../lib/styles';
import CompareSkillContentModal from './CompareSkillContentModal';

// A skill attached on one side. On a side that can be changed it can be detached, moved to another skill version
// and have its content edited; the skill-specific controls come from the host (render props)
const CompareSkillCell = memo(props => {
  const {
    skill,
    agentVersionName,
    side,
    rowKey,
    editable = false,
    isOnlyHere = false,
    versionDiffers = false,
    other,
    contentEdit,
    otherContentEdit,
    onDetach,
    onSwitchVersion,
    onContentChange,
  } = props;
  const { renderSkillVersionSelect, renderSkillContentEditor, renderSkillContentDiff } =
    useCompareSkillControls();
  const [isEditingContent, setIsEditingContent] = useState(false);
  const styles = compareSkillCellStyles();
  // The version select already shows the attached version
  const showVersionSelect = editable && Boolean(renderSkillVersionSelect);

  const handleDetach = useCallback(() => onDetach?.(skill), [onDetach, skill]);
  const handleOpenContent = useCallback(() => setIsEditingContent(true), []);
  const handleCloseContent = useCallback(() => setIsEditingContent(false), []);
  const handleSelectVersion = useCallback(
    version => onSwitchVersion?.(skill, version),
    [onSwitchVersion, skill],
  );

  return (
    <Box
      sx={isOnlyHere ? styles.uniqueCard : styles.cardWrapper}
      data-testid={`compare-skill-${side}-${rowKey}`}
    >
      <ToolItemCard
        item={skill}
        entityType="skill"
        // A skill of a published version is a copy in the public project: no page to open, as on the agent page
        openDisabled={Boolean(skill.isPublic) || !skill.skill_id}
        footer={
          <>
            {!showVersionSelect && (
              <Box sx={styles.versionRow}>
                <Typography
                  variant="bodySmall"
                  color="text.primary"
                  data-testid={`compare-skill-version-${side}-${rowKey}`}
                >
                  {`Version: ${skill.version_name ?? 'unknown'}`}
                </Typography>
              </Box>
            )}
            {versionDiffers && (
              <Typography
                variant="bodySmall"
                color="text.warning"
              >
                {COMPARE_MESSAGES.skillVersionsDiffer}
              </Typography>
            )}
            {editable && (
              <Box sx={styles.controlsRow}>
                <Box sx={styles.versionSelect}>
                  {renderSkillVersionSelect?.({ skill, onSelect: handleSelectVersion })}
                </Box>
                <Box sx={styles.actions}>
                  <StyledTooltip
                    title={COMPARE_MESSAGES.skillDetach}
                    placement="top"
                  >
                    <Box component="span">
                      <Button.BaseBtn
                        variant={BUTTON_VARIANTS.elitea}
                        color={BUTTON_COLORS.tertiary}
                        aria-label={COMPARE_MESSAGES.skillDetach}
                        sx={compareIconButtonStyles}
                        onClick={handleDetach}
                        data-testid={`compare-skill-detach-${side}-${rowKey}`}
                        startIcon={<DeleteIcon />}
                      />
                    </Box>
                  </StyledTooltip>
                </Box>
              </Box>
            )}
            {renderSkillContentDiff?.({
              skill,
              other,
              edit: contentEdit,
              otherEdit: otherContentEdit,
              editable,
              onChange: onContentChange,
              // The Edit button sits in the instructions section of the diff
              onEdit: editable && renderSkillContentEditor ? handleOpenContent : undefined,
              editLabel: COMPARE_MESSAGES.skillEditContent,
              editTestId: `compare-skill-edit-content-${side}-${rowKey}`,
            })}
          </>
        }
      />
      {editable && renderSkillContentEditor && (
        <CompareSkillContentModal
          open={isEditingContent}
          skill={skill}
          agentVersionName={agentVersionName}
          side={side}
          rowKey={rowKey}
          onClose={handleCloseContent}
        >
          {renderSkillContentEditor({ skill, edit: contentEdit, onChange: onContentChange })}
        </CompareSkillContentModal>
      )}
    </Box>
  );
});

CompareSkillCell.displayName = 'CompareSkillCell';

/** @type {MuiSx} */
const compareSkillCellStyles = () => ({
  cardWrapper: {
    minHeight: '3.5rem',
  },
  uniqueCard: ({ palette }) => ({
    minHeight: '3.5rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.diff.added,
    padding: '0.75rem',
  }),
  versionRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.75rem',
  },
  controlsRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '0.75rem',
  },
  versionSelect: {
    flex: '0 1 14rem',
    minWidth: 0,
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    flexShrink: 0,
    gap: '0.5rem',
  },
});

export default CompareSkillCell;
