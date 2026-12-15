import { memo } from 'react';

import { Typography, useTheme } from '@mui/material';

const DIRECTION_GLYPH = { up: '▲', down: '▼', good: '▲', bad: '▲', flat: '', new: '', none: '' };

const UsageDeltaChip = memo(props => {
  // component: 'span' sits inside a line of text; plain: a flat note is not bold (Analytics' «none in the previous 30 days»)
  const { delta, testId, component, plain = false, sx = {} } = props;
  const { palette } = useTheme();

  const styles = usageDeltaChipStyles();

  if (!delta || delta.direction === 'none') return null;

  const color =
    delta.direction === 'up'
      ? palette.warning.main
      : delta.direction === 'down'
        ? palette.success.main
        : delta.direction === 'bad'
          ? palette.text.errorStrong
          : delta.direction === 'new' || delta.direction === 'good'
            ? palette.info?.main || palette.primary.main
            : palette.text.metrics || palette.text.disabled;

  const glyph = delta.glyph ?? (DIRECTION_GLYPH[delta.direction] || '');

  return (
    <Typography
      variant="bodySmall"
      component={component}
      sx={[styles.chip, { color }, plain && delta.direction === 'flat' && styles.plain, sx]}
      data-testid={testId}
      title={delta.tip}
    >
      {glyph ? `${glyph} ` : ''}
      {delta.label}
    </Typography>
  );
});

UsageDeltaChip.displayName = 'UsageDeltaChip';

/** @type {MuiSx} */
const usageDeltaChipStyles = () => ({
  chip: {
    fontWeight: 600,
  },
  plain: {
    fontWeight: 'inherit',
    whiteSpace: 'nowrap',
  },
});

export default UsageDeltaChip;
