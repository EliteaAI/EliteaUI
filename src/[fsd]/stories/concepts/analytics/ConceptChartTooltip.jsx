import { memo } from 'react';

import { Box, Typography } from '@mui/material';

// The bubble over a bar, styled as Usage's UsageTooltip
const ConceptChartTooltip = memo(props => {
  const { active, payload, parts, previousLabel, formatValue } = props;

  const styles = conceptChartTooltipStyles();
  const row = payload?.[0]?.payload;

  if (!active || !row) return null;

  return (
    <Box sx={styles.tooltip}>
      <Typography
        variant="labelSmall"
        sx={styles.label}
      >
        {row.label}
      </Typography>
      {parts.map((part, i) => (
        <Box
          key={part.label}
          sx={styles.row}
        >
          <Box sx={[styles.dot, { backgroundColor: part.color }]} />
          <Typography
            variant="bodySmall"
            sx={styles.name}
          >
            {part.label}
          </Typography>
          <Typography variant="bodySmall">{formatValue(row[`part${i}`])}</Typography>
        </Box>
      ))}
      {parts.length > 1 && (
        <Box sx={styles.row}>
          <Typography
            variant="labelSmall"
            sx={styles.name}
          >
            Total
          </Typography>
          <Typography variant="labelSmall">{formatValue(row.total)}</Typography>
        </Box>
      )}
      {row.previous != null && (
        <Box sx={styles.row}>
          <Typography
            variant="bodySmall"
            sx={styles.name}
          >
            {previousLabel}
          </Typography>
          <Typography variant="bodySmall">{formatValue(row.previous)}</Typography>
        </Box>
      )}
    </Box>
  );
});

ConceptChartTooltip.displayName = 'ConceptChartTooltip';

/** @type {MuiSx} */
const conceptChartTooltipStyles = () => ({
  tooltip: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
    padding: '0.5rem 0.75rem',
    borderRadius: '0.375rem',
    color: palette.text.secondary,
    backgroundColor: palette.background.default.secondary,
    border: `0.0625rem solid ${palette.border.default}`,
  }),
  label: { marginBottom: '0.25rem' },
  row: { display: 'flex', alignItems: 'center', gap: '0.375rem' },
  dot: { width: '0.5rem', height: '0.5rem', borderRadius: '50%', flexShrink: 0 },
  name: { flex: 1, marginRight: '0.75rem' },
});

export default ConceptChartTooltip;
