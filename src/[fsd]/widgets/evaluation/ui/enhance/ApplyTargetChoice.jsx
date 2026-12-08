import { memo, useMemo } from 'react';

import { Box, Typography } from '@mui/material';

import { Checkbox } from '@/[fsd]/shared/ui';

import { APPLY_TARGET } from '../../lib/constants';

// Where accepted instruction edits go: a new version (the default, which keeps the evaluated
// version as it was so the next evaluation can compare the two) or the version itself. A published
// version can only be forked: a published version is never edited in place.
const ApplyTargetChoice = memo(props => {
  const { value, onChange, versionName, isPublished = false, disabled = false } = props;

  const styles = applyTargetChoiceStyles();

  const items = useMemo(
    () => [
      {
        value: APPLY_TARGET.fork,
        label: 'Create a new version',
        description: versionName
          ? `"${versionName}" stays as it is; the edits go into a new draft version.`
          : 'The current version stays as it is; the edits go into a new draft version.',
      },
      {
        value: APPLY_TARGET.inPlace,
        label: versionName ? `Update "${versionName}" in place` : 'Update this version in place',
        description: isPublished
          ? 'Not available: this version is published, and a published version is never edited.'
          : 'Rewrites this version; a later evaluation has no earlier text to compare with.',
        disabled: isPublished,
      },
    ],
    [versionName, isPublished],
  );

  return (
    <Box
      sx={styles.root}
      data-testid="apply-target-choice"
    >
      <Typography
        variant="labelMedium"
        color="text.secondary"
      >
        Save instruction edits to
      </Typography>
      <Checkbox.RadioButtonGroup
        value={value}
        onChange={onChange}
        items={items}
        direction="column"
        disabled={disabled}
        testId="apply-target"
      />
    </Box>
  );
});

ApplyTargetChoice.displayName = 'ApplyTargetChoice';

/** @type {MuiSx} */
const applyTargetChoiceStyles = () => ({
  // The same side padding as the agent updates list above it in the instructions step
  root: { display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '0.5rem 2rem 0.75rem' },
});

export default ApplyTargetChoice;
