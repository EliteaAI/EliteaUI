import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import BaseCheckbox from '@/[fsd]/shared/ui/checkbox/BaseCheckbox';

import { useEditEntityLayout } from '../lib/hooks/useEditEntityLayout.hooks';

// "Apply changes" when editing, "Use suggested" when building. Nothing in the one-column window,
// where there is no input of the user to keep or replace. `hidden` hides it for a field the user left
// empty while building (the AI value is used without asking).
const ApplyChangesToggle = memo(props => {
  const { checked, onChange, disabled = false, hidden = false, testId } = props;

  const { isSingleLayout, isBuildMode } = useEditEntityLayout();

  if (isSingleLayout || hidden) return null;

  return (
    <Box sx={styles.root}>
      <Typography sx={styles.label}>{isBuildMode ? 'Use suggested' : 'Apply changes'}</Typography>
      <BaseCheckbox
        size="small"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        sx={styles.checkbox}
        data-testid={testId}
      />
    </Box>
  );
});

ApplyChangesToggle.displayName = 'ApplyChangesToggle';

/** @type {MuiSx} */
const styles = {
  root: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  label: {
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'text.secondary',
  },
  checkbox: {
    padding: '0.25rem',
  },
};

export default ApplyChangesToggle;
