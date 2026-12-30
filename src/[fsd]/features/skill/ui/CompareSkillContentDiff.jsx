import { memo, useCallback, useState } from 'react';

import { Box, CircularProgress, Typography } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip';
import {
  COMPARE_MESSAGES,
  buildSkillModelSettingsRows,
  compareIconButtonStyles,
  isSkillContentChanged,
  sameText,
} from '@/[fsd]/entities/compare-versions';
import { TextDiffHighlight } from '@/[fsd]/entities/edit-entity-with-ai';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import EditIcon from '@/assets/edit.svg?react';

import { buildSkillContentEdit } from '../lib/helpers';
import { useCompareSkillContent } from '../lib/hooks/useCompareSkillContent.hooks';
import { useCompareSkillFiles } from '../lib/hooks/useCompareSkillFiles.hooks';
import CompareSkillFiles from './CompareSkillFiles';
import CompareSkillProjectContextToggle from './CompareSkillProjectContextToggle';

const contextLabel = ignoreProjectContext => (ignoreProjectContext ? 'Not included' : 'Included');

// Whether the two sides of an attached skill differ, by the same rule as the sub-agent status (see isSkillContentChanged)
// A side's content for the status. Its files are unknown when they failed to load, and so is its project context while
// the stored version is loading or when it could not be read: an unknown side is never shown as equal.
const sideForStatus = (content, files, versionId, filesFailed) => ({
  version_id: versionId,
  instructions: content.instructions,
  run_settings: { ...content.runSettings, ignore_project_context: content.ignoreProjectContext },
  files,
  contentUnknown: content.isDetailsUnknown || filesFailed,
});

// A version change counts as a change only when both sides are the same agent's versions. A public skill's version id
// never matches the one on the other side, so it is left out of the rule there (as in the sub-agent status).
const isSkillDiffChanged = (skill, other, own, counterpart, ownFiles, counterpartFiles) => {
  const sameAgent = !skill.isPublic && !other?.isPublic;
  return isSkillContentChanged(
    sideForStatus(own, ownFiles.files, skill.version_id, ownFiles.isError),
    sideForStatus(counterpart, counterpartFiles.files, other?.version_id, counterpartFiles.isError),
    { comparePinnedVersion: sameAgent },
  );
};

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
  const ownFiles = useCompareSkillFiles(skill);
  const counterpartFiles = useCompareSkillFiles(other ?? skill);

  // The status of the skill on the two sides, with the same rule the sub-agent status uses
  const isChanged =
    Boolean(other) && isSkillDiffChanged(skill, other, own, counterpart, ownFiles, counterpartFiles);
  // Changed skills start with their differences shown, the rest with them behind the toggle; the user can flip either.
  // A skill with nothing to compare against always shows its details, as there is no toggle for it.
  const [showDetails, setShowDetails] = useState(null);
  const detailsOpen = !other || (showDetails ?? isChanged);
  const handleToggleDetails = useCallback(() => setShowDetails(prev => !(prev ?? isChanged)), [isChanged]);

  const handleProjectContext = useCallback(
    event => {
      // A side whose details are unknown has no instructions or setting to stage an edit on
      if (own.isDetailsUnknown) return;
      onChange?.(
        buildSkillContentEdit({
          skill,
          instructions: own.instructions,
          ignoreProjectContext: !event.target.checked,
          saved: own.saved,
        }),
      );
    },
    [onChange, skill, own.instructions, own.saved, own.isDetailsUnknown],
  );

  // The status waits for the files too, so an empty list that is only still loading is never shown as "no files"
  if (own.isLoading || counterpart.isLoading || ownFiles.isLoading || counterpartFiles.isLoading) {
    return (
      <Box sx={styles.root}>
        <CircularProgress size={16} />
      </Box>
    );
  }

  const sameInstructions = Boolean(other) && sameText(own.instructions, counterpart.instructions);
  const isContextKnown = Boolean(other) && !own.isDetailsUnknown && !counterpart.isDetailsUnknown;
  const sameContext = own.ignoreProjectContext === counterpart.ignoreProjectContext;

  const modelSettingsLabels = {
    reasoning: COMPARE_MESSAGES.skillRunSettingsReasoning,
    maxTokens: COMPARE_MESSAGES.skillRunSettingsMaxTokens,
    temperature: COMPARE_MESSAGES.skillRunSettingsTemperature,
  };
  const ownModelSettingsRows = buildSkillModelSettingsRows(
    own.runSettings,
    modelSettingsLabels,
    COMPARE_MESSAGES.skillRunSettingsDefault,
  );
  const counterpartModelSettingsRows = buildSkillModelSettingsRows(
    counterpart.runSettings,
    modelSettingsLabels,
    COMPARE_MESSAGES.skillRunSettingsDefault,
  );
  const changedModelSettingKeys = new Set(
    ownModelSettingsRows
      .filter((row, index) => row.value !== counterpartModelSettingsRows[index]?.value)
      .map(row => row.key),
  );
  // Next to a counterpart only the settings that differ are listed; a skill shown alone lists all of them
  const visibleModelSettingsRows = other
    ? ownModelSettingsRows.filter(row => changedModelSettingKeys.has(row.key))
    : ownModelSettingsRows;

  return (
    <Box
      sx={styles.root}
      data-testid={`compare-skill-diff-${skill.skill_id}`}
    >
      {other && (
        <Box sx={styles.statusRow}>
          <Typography
            variant="labelSmall"
            color={isChanged ? 'text.attention' : 'text.secondary'}
            data-testid={`compare-skill-status-${skill.skill_id}`}
          >
            {isChanged ? COMPARE_MESSAGES.skillStatus.changed : COMPARE_MESSAGES.skillStatus.same}
          </Typography>
          <Button.BaseBtn
            variant={BUTTON_VARIANTS.secondary}
            aria-expanded={detailsOpen}
            onClick={handleToggleDetails}
            data-testid={`compare-skill-toggle-details-${skill.skill_id}`}
          >
            {detailsOpen ? COMPARE_MESSAGES.skillHideDifferences : COMPARE_MESSAGES.skillShowDifferences}
          </Button.BaseBtn>
        </Box>
      )}
      {detailsOpen && (
        <>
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
          <Box
            sx={styles.section}
            data-testid={`compare-skill-diff-run-settings-${skill.skill_id}`}
          >
            <Typography
              variant="labelMedium"
              color="text.primary"
            >
              {COMPARE_MESSAGES.skillRunSettingsTitle}
            </Typography>
            <CompareSkillProjectContextToggle
              ignoreProjectContext={own.ignoreProjectContext}
              disabled={!editable || own.isLocked || own.isDetailsUnknown}
              note={
                isContextKnown && !sameContext
                  ? `${contextLabel(counterpart.ignoreProjectContext)} on the other side`
                  : ''
              }
              testId={`compare-skill-diff-context-${skill.skill_id}`}
              onChange={handleProjectContext}
            />
          </Box>
          {visibleModelSettingsRows.length > 0 && (
            <Box
              sx={styles.section}
              data-testid={`compare-skill-diff-model-settings-${skill.skill_id}`}
            >
              <Typography
                variant="labelMedium"
                color="text.primary"
              >
                {COMPARE_MESSAGES.skillModelSettingsTitle}
              </Typography>
              {visibleModelSettingsRows.map(row => (
                <Box
                  key={row.key}
                  sx={styles.settingRow}
                  data-testid={`compare-skill-model-setting-${row.key}-${skill.skill_id}`}
                >
                  <Typography
                    variant="bodySmall"
                    color="text.primary"
                  >
                    {row.label}
                  </Typography>
                  <Typography
                    variant="bodySmall"
                    color={changedModelSettingKeys.has(row.key) ? 'text.attention' : 'text.secondary'}
                  >
                    {row.value}
                  </Typography>
                </Box>
              ))}
            </Box>
          )}
          <CompareSkillFiles
            skill={skill}
            other={other}
            readOnly={!editable || own.isLocked}
          />
        </>
      )}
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
  statusRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '0.5rem',
  },
  settingRow: {
    display: 'flex',
    justifyContent: 'space-between',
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
