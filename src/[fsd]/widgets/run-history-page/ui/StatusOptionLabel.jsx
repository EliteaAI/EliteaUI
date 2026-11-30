import { memo } from 'react';

import { Box, Tooltip, Typography } from '@mui/material';

import { StatusDot } from '@/[fsd]/shared/ui';

const StatusOptionLabel = memo(props => {
  const { label, color, hint, hintTitle, testId } = props;

  const styles = statusOptionLabelStyles();

  if (!color && !hint) {
    return <Typography variant="labelMedium">{label}</Typography>;
  }

  return (
    <Box sx={styles.root}>
      {color && <StatusDot color={color} />}
      <Typography variant="labelMedium">{label}</Typography>
      {hint && (
        <Tooltip
          title={hintTitle}
          placement="top"
        >
          <Typography
            variant="bodySmall"
            sx={styles.hint}
            data-testid={testId ? `${testId}-hint` : undefined}
          >
            {hint}
          </Typography>
        </Tooltip>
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
  hint: ({ palette }) => ({
    color: palette.text.secondary,
  }),
});

export default StatusOptionLabel;
