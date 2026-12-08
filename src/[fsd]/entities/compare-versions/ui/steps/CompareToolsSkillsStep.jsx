import { memo, useCallback, useMemo } from 'react';

import { Box, Typography } from '@mui/material';

import { EditEntityComparisonLayout } from '@/[fsd]/entities/edit-entity-with-ai';

import { COMPARE_MESSAGES } from '../../lib/constants/compareVersions.constants';
import { useCompareSkillControls } from '../../lib/context';
import {
  SKILLS_EDIT_KEY,
  attachSkillItem,
  buildEditedToolRows,
  detachSkillItem,
  getSavedSkillItems,
  isSkillSelectionEdit,
  restoreSkillItem,
  skillContentEditKey,
  switchSkillItemVersion,
} from '../../lib/helpers/compareSkills.helpers';
import CompareVersionHeader from '../CompareVersionHeader';
import CompareSkillCell from './CompareSkillCell';
import CompareSkillEmptySlot from './CompareSkillEmptySlot';
import CompareToolCell from './CompareToolCell';

const isLockedVersion = version => version?.status === 'published' || version?.status === 'embedded';

const selectionOf = (data, staged) =>
  isSkillSelectionEdit(staged) ? staged.items : getSavedSkillItems(data);

// Agents list tools and skills; pipelines pass their own empty text (they have no skills).
// With `skillsEditable`, the skills of a side that can be changed are attached, detached, moved to another skill
// version and edited here; the tools, agents and pipelines stay read only.
const CompareToolsSkillsStep = memo(props => {
  const {
    leftVersion,
    rightVersion,
    leftData,
    rightData,
    leftEdits = {},
    rightEdits = {},
    onLeftEdit,
    onRightEdit,
    leftReadOnly = false,
    rightReadOnly = false,
    skillsEditable = false,
    // Compared with a public version, a skill is known by its name: its version is never the same one
    compareSkillVersions = true,
    leftSkillsSave,
    rightSkillsSave,
    emptyText = COMPARE_MESSAGES.noAgentTools,
    // Shown under the right column, e.g. what the comparison leaves out
    rightNote,
  } = props;
  // Finds the skill of this project to attach in place of a skill of the other side (public comparison)
  const { resolveSkillToAttach } = useCompareSkillControls();

  const rows = useMemo(
    () => buildEditedToolRows({ leftData, rightData, leftEdits, rightEdits }),
    [leftData, rightData, leftEdits, rightEdits],
  );

  const noDiff = useMemo(
    () =>
      rows.length > 0 &&
      rows.every(
        row =>
          row.left &&
          row.right &&
          (row.left.entityType !== 'skill' ||
            !compareSkillVersions ||
            row.left.version_id === row.right.version_id),
      ),
    [rows, compareSkillVersions],
  );

  const canEditLeft = skillsEditable && !leftReadOnly && !isLockedVersion(leftVersion);
  const canEditRight = skillsEditable && !rightReadOnly && !isLockedVersion(rightVersion);
  const hasLockedSide = skillsEditable && (isLockedVersion(leftVersion) || isLockedVersion(rightVersion));

  // The selection is worked out from the edit staged at the time it is applied, so that two changes in a row
  // (e.g. two attaches that each wait for a lookup) both stay
  const changeSelection = useCallback(
    (data, onEdit, change) =>
      onEdit(SKILLS_EDIT_KEY, staged => ({ items: change(selectionOf(data, staged)) })),
    [],
  );

  const sideHandlers = useCallback(
    (data, onEdit) => ({
      attach: skill => {
        const add = resolved => {
          if (resolved) changeSelection(data, onEdit, items => attachSkillItem(items, resolved));
        };
        if (resolveSkillToAttach) resolveSkillToAttach(skill).then(add);
        else add(skill);
      },
      restore: skill => changeSelection(data, onEdit, items => restoreSkillItem(items, skill)),
      detach: skill => {
        changeSelection(data, onEdit, items => detachSkillItem(items, skill.skill_id));
        onEdit(skillContentEditKey(skill.skill_id), undefined);
      },
      switchVersion: (skill, version) => {
        changeSelection(data, onEdit, items => switchSkillItemVersion(items, skill.skill_id, version));
        onEdit(skillContentEditKey(skill.skill_id), undefined);
      },
    }),
    [changeSelection, resolveSkillToAttach],
  );

  const left = useMemo(() => sideHandlers(leftData, onLeftEdit), [sideHandlers, leftData, onLeftEdit]);
  const right = useMemo(() => sideHandlers(rightData, onRightEdit), [sideHandlers, rightData, onRightEdit]);

  const renderCell = ({
    row,
    side,
    item,
    other,
    saved,
    editable,
    handlers,
    edits,
    otherEdits,
    onEdit,
    versionName,
  }) => {
    const isSkillRow = (item ?? other ?? saved)?.entityType === 'skill';

    if (!item) {
      if (!isSkillRow) {
        return (
          <CompareSkillEmptySlot
            side={side}
            rowKey={row.key}
          />
        );
      }
      const isDetached = Boolean(saved);
      const restorable = saved ?? other;
      return (
        <CompareSkillEmptySlot
          skill={restorable}
          side={side}
          rowKey={row.key}
          isDetached={isDetached}
          onRestore={editable ? (isDetached ? handlers.restore : handlers.attach) : undefined}
        />
      );
    }

    if (!isSkillRow) {
      return (
        <CompareToolCell
          item={item}
          side={side}
          rowKey={row.key}
          isOnlyHere={!other}
        />
      );
    }

    return (
      <CompareSkillCell
        skill={item}
        agentVersionName={versionName}
        side={side}
        rowKey={row.key}
        editable={editable}
        isOnlyHere={!other}
        versionDiffers={compareSkillVersions && Boolean(other) && other.version_id !== item.version_id}
        other={other}
        contentEdit={edits[skillContentEditKey(item.skill_id)]}
        otherContentEdit={other ? otherEdits[skillContentEditKey(other.skill_id)] : undefined}
        onDetach={handlers.detach}
        onSwitchVersion={handlers.switchVersion}
        onContentChange={value => onEdit(skillContentEditKey(item.skill_id), value)}
      />
    );
  };

  const renderColumn = side => {
    const isLeft = side === 'left';
    const showRightNote = !isLeft && rightNote;
    return (
      <Box sx={compareToolsSkillsStepStyles.column}>
        {noDiff && (
          <Typography
            variant="bodySmall"
            color="text.primary"
            sx={compareToolsSkillsStepStyles.noDiffNote}
          >
            {COMPARE_MESSAGES.noDifferences}
          </Typography>
        )}
        {rows.map(row => (
          <Box key={row.key}>
            {renderCell({
              row,
              side,
              item: isLeft ? row.left : row.right,
              other: isLeft ? row.right : row.left,
              saved: isLeft ? row.savedLeft : row.savedRight,
              editable: isLeft ? canEditLeft : canEditRight,
              handlers: isLeft ? left : right,
              edits: isLeft ? leftEdits : rightEdits,
              otherEdits: isLeft ? rightEdits : leftEdits,
              onEdit: isLeft ? onLeftEdit : onRightEdit,
              versionName: (isLeft ? leftVersion : rightVersion)?.name,
            })}
          </Box>
        ))}
        {rows.length === 0 && (
          <Typography
            variant="bodySmall"
            color="text.primary"
            sx={compareToolsSkillsStepStyles.emptyText}
          >
            {emptyText}
          </Typography>
        )}
        {showRightNote && (
          <Typography
            variant="bodySmall"
            color="text.primary"
            sx={compareToolsSkillsStepStyles.emptyText}
            data-testid="compare-tools-right-note"
          >
            {rightNote}
          </Typography>
        )}
        {isLeft && hasLockedSide && (
          <Typography
            variant="bodySmall"
            color="text.primary"
            sx={compareToolsSkillsStepStyles.emptyText}
            data-testid="compare-skills-locked-note"
          >
            {COMPARE_MESSAGES.skillsLockedVersion}
          </Typography>
        )}
      </Box>
    );
  };

  return (
    <EditEntityComparisonLayout
      currentLabel={
        <CompareVersionHeader
          version={leftVersion}
          save={canEditLeft ? leftSkillsSave : undefined}
          saveLabel="Save skills"
          saveTestId="compare-skills-save-left"
        />
      }
      suggestedLabel={
        <CompareVersionHeader
          version={rightVersion}
          save={canEditRight ? rightSkillsSave : undefined}
          saveLabel="Save skills"
          saveTestId="compare-skills-save-right"
        />
      }
      currentContent={renderColumn('left')}
      suggestedContent={renderColumn('right')}
    />
  );
});

CompareToolsSkillsStep.displayName = 'CompareToolsSkillsStep';

/** @type {MuiSx} */
const compareToolsSkillsStepStyles = {
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    padding: '1.5rem 2rem',
  },
  emptyText: {
    fontStyle: 'italic',
  },
  noDiffNote: {
    fontStyle: 'italic',
    marginBottom: '0.5rem',
  },
};

export default CompareToolsSkillsStep;
