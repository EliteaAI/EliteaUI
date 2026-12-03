import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { StatusDot } from '@/[fsd]/shared/ui';

const StatusOptionLabel = memo(props => {
  const { label, color, tag, testId } = props;

  const styles = statusOptionLabelStyles();

  if (!color && !tag) {
    return <Typography variant="labelMedium">{label}</Typography>;
  }

  return (
    <Box sx={styles.root}>
      {color && <StatusDot color={color} />}
      <Typography variant="labelMedium">{label}</Typography>
      {tag && (
        <Typography
          variant="bodySmall"
          sx={styles.tag}
          data-testid={testId ? `${testId}-tag` : undefined}
        >
          {tag}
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
  tag: ({ palette }) => ({
    color: palette.text.secondary,
  }),
});

export default StatusOptionLabel;
