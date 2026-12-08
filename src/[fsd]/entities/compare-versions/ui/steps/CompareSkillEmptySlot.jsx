import { memo, useCallback } from 'react';

import { Box, Typography } from '@mui/material';

import BaseBtn, { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';

import { COMPARE_MESSAGES } from '../../lib/constants/compareVersions.constants';

// Where a skill is missing on one side: empty, or, on a side that can be changed, with a way to bring it back
const CompareSkillEmptySlot = memo(props => {
  const { skill, side, rowKey, isDetached = false, onRestore } = props;
  const styles = compareSkillEmptySlotStyles();

  const handleRestore = useCallback(() => onRestore?.(skill), [onRestore, skill]);

  return (
    <Box
      sx={styles.slot}
      data-testid={`compare-skill-slot-${side}-${rowKey}`}
    >
      {skill && onRestore && (
        <>
          <Typography
            variant="bodySmall"
            color="text.primary"
          >
            {isDetached ? COMPARE_MESSAGES.skillDetachedHere : COMPARE_MESSAGES.skillOnlyOtherSide}
          </Typography>
          <BaseBtn
            variant={BUTTON_VARIANTS.secondary}
            size="small"
            onClick={handleRestore}
            data-testid={`compare-skill-${isDetached ? 'undo' : 'attach'}-${side}-${rowKey}`}
          >
            {isDetached
              ? COMPARE_MESSAGES.skillUndo
              : `${COMPARE_MESSAGES.skillAttach} ${skill.version_name ?? ''}`.trim()}
          </BaseBtn>
        </>
      )}
    </Box>
  );
});

CompareSkillEmptySlot.displayName = 'CompareSkillEmptySlot';

/** @type {MuiSx} */
const compareSkillEmptySlotStyles = () => ({
  slot: ({ palette }) => ({
    minHeight: '3.5rem',
    borderRadius: '0.5rem',
    border: `0.0625rem dashed ${palette.border.lines}`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '0.75rem',
    padding: '0.5rem 1rem',
    boxSizing: 'border-box',
  }),
});

export default CompareSkillEmptySlot;
