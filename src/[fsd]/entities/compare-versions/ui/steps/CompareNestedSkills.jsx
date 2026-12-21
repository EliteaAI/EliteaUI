import { memo, useMemo } from 'react';

import { Box, Typography } from '@mui/material';

import { COMPARE_MESSAGES } from '../../lib/constants/compareVersions.constants';
import { SKILL_STATUS, getSkillStatus } from '../../lib/helpers/compareSkills.helpers';
import { matchDependencies } from '../../lib/helpers/compareVersions.helpers';

// A skill on one side only is not compared with anything, so it is shown as only there (the side is known per cell)
const statusLabel = status => {
  if (status === SKILL_STATUS.same) return COMPARE_MESSAGES.skillStatus.same;
  if (status === SKILL_STATUS.changed) return COMPARE_MESSAGES.skillStatus.changed;
  return COMPARE_MESSAGES.nestedOnlyHere;
};

// The skills attached to a sub-agent on both sides, paired by name. Each one shows whether its content differs
// (instructions, run settings or files), and the version it is attached at on each side.
const CompareNestedSkills = memo(props => {
  const { leftSkills, rightSkills, comparePinnedVersion = false } = props;
  const styles = compareNestedSkillsStyles;

  const rows = useMemo(
    () =>
      matchDependencies(leftSkills ?? [], rightSkills ?? []).map(row => ({
        ...row,
        status: getSkillStatus(row.left, row.right, { comparePinnedVersion }),
      })),
    [leftSkills, rightSkills, comparePinnedVersion],
  );

  if (rows.length === 0) return null;

  return (
    <Box sx={styles.field}>
      <Typography variant="labelSmall">{COMPARE_MESSAGES.nestedSkills}</Typography>
      {rows.map(row => (
        <Box
          key={row.key}
          sx={styles.columns}
          data-testid={`compare-nested-skill-${row.key}`}
        >
          {[row.left, row.right].map((skill, index) => (
            <Box
              key={index}
              sx={[styles.cell, !skill && styles.cellEmpty]}
            >
              {skill ? (
                <>
                  <Typography
                    variant="bodyMedium"
                    color="text.primary"
                  >
                    {skill.name}
                  </Typography>
                  <Typography
                    variant="bodySmall"
                    color="text.secondary"
                  >
                    {`${COMPARE_MESSAGES.skillVersion}: ${skill.version_name ?? 'unknown'}`}
                  </Typography>
                  <Typography
                    variant="labelSmall"
                    color={row.status === SKILL_STATUS.changed ? 'text.attention' : 'text.secondary'}
                    data-testid={`compare-nested-skill-status-${index === 0 ? 'left' : 'right'}-${row.key}`}
                  >
                    {statusLabel(row.status)}
                  </Typography>
                </>
              ) : (
                <Typography
                  variant="bodySmall2"
                  color="text.primary"
                  sx={styles.muted}
                >
                  {COMPARE_MESSAGES.nestedNotPresent}
                </Typography>
              )}
            </Box>
          ))}
        </Box>
      ))}
    </Box>
  );
});

CompareNestedSkills.displayName = 'CompareNestedSkills';

/** @type {MuiSx} */
const compareNestedSkillsStyles = {
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  columns: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '1rem',
  },
  cell: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
    minHeight: '2.5rem',
    padding: '0.5rem 1rem',
    borderRadius: '0.5rem',
    border: `0.0625rem solid ${palette.border.lines}`,
  }),
  cellEmpty: ({ palette }) => ({
    border: `0.0625rem dashed ${palette.border.lines}`,
  }),
  muted: {
    fontStyle: 'italic',
  },
};

export default CompareNestedSkills;
