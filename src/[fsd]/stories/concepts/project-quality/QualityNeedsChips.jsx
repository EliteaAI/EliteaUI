// «What needs you» over a tab's table, as the «Popular tasks» chips over the Agents › Discover list: each chip is one
// reason and narrows the table to it; a second click takes it off. Three or four chips always fit, so there is no
// «+N more».
import { memo } from 'react';

import { Box, Chip, Typography } from '@mui/material';

const QualityNeedsChips = memo(props => {
  const { items, selected, onToggle, testId } = props;
  const styles = qualityNeedsChipsStyles();

  if (!items.length) return null;

  return (
    <Box
      sx={styles.root}
      data-testid={testId}
    >
      <Typography
        variant="labelMedium"
        sx={styles.label}
      >
        What needs you
      </Typography>
      {items.map(item => {
        const isOn = selected === item.id;
        return (
          <Chip
            key={item.id}
            label={item.label}
            clickable
            onClick={() => onToggle(isOn ? null : item.id)}
            sx={isOn ? styles.selectedChip : styles.chip}
            data-selected={isOn ? 'true' : 'false'}
            data-testid={testId ? `${testId}-chip` : undefined}
          />
        );
      })}
    </Box>
  );
});

QualityNeedsChips.displayName = 'QualityNeedsChips';

// The chips of prototype A («What needs you» over a tab's table): outlined round pills, the picked one in the accent —
// border, a light ground of it and its text
/** @type {MuiSx} */
const qualityNeedsChipsStyles = () => ({
  root: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.5rem',
  },
  // the block's title, as a card's title (14 px), above the 13 px chips in weight
  label: ({ palette }) => ({
    color: palette.text.secondary,
    marginRight: '0.25rem',
    whiteSpace: 'nowrap',
  }),
  chip: ({ palette, typography }) => ({
    height: '1.875rem',
    borderRadius: '0.9375rem',
    border: `0.0625rem solid ${palette.border.lines}`,
    backgroundColor: 'transparent',
    color: palette.text.secondary,
    padding: '0 0.875rem',
    '& .MuiChip-label': { padding: 0, ...typography.bodySmall, fontSize: '0.8125rem' },
    '&.MuiChip-clickable:hover': { backgroundColor: palette.background.interactiveItem.rowHover },
  }),
  selectedChip: ({ palette, typography }) => ({
    height: '1.875rem',
    borderRadius: '0.9375rem',
    border: `0.0625rem solid ${palette.primary.main}`,
    backgroundColor: palette.background.interactiveItem.active,
    color: palette.primary.main,
    padding: '0 0.875rem',
    '& .MuiChip-label': { padding: 0, ...typography.bodySmall, fontSize: '0.8125rem' },
    '&.MuiChip-clickable:hover': { backgroundColor: palette.background.selectedItem.default },
  }),
});

export default QualityNeedsChips;
