import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { StatusDot } from '@/[fsd]/shared/ui';

const StatusOptionLabel = memo(props => {
  const { label, color, hint, hintTitle, testId } = props;

  const styles = statusOptionLabelStyles();

  if (!color && !hint) {
    return <Typography variant="labelMedium">{label}</Typography>;
  }

  return (
    <Box
      sx={styles.root}
      title={hintTitle}
    >
      {color && <StatusDot color={color} />}
      <Typography variant="labelMedium">{label}</Typography>
      {hint && (
        <Typography
          variant="bodySmall"
          color="text.secondary"
          data-testid={testId ? `${testId}-hint` : undefined}
        >
          {hint}
        </Typography>
      )}
    </Box>
  );
});

StatusOptionLabel.displayName = 'StatusOptionLabel';

/** @type {MuiSx} */
const statusOptionLabelStyles = () => ({
  root: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
});

export default StatusOptionLabel;
