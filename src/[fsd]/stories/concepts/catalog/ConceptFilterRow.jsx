// One line of the Discover filter column: a check box, the name and how many agents it would show, as the Tags rows of
// the concept's Yours panel (ConceptTags of the Yours and Team concept, a copy of src/components/Categories.jsx).
import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import BaseCheckbox from '@/[fsd]/shared/ui/checkbox/BaseCheckbox';

const ConceptFilterRow = memo(props => {
  const { label, count, checked, onToggle, testId } = props;
  const styles = conceptFilterRowStyles();

  return (
    <Box
      component="label"
      sx={styles.row}
      data-testid={testId}
      data-selected={checked ? 'true' : 'false'}
    >
      <BaseCheckbox
        checked={checked}
        onChange={onToggle}
        size="small"
        sx={styles.checkbox}
      />
      <Typography
        variant="labelMedium"
        sx={styles.name}
      >
        {label}
      </Typography>
      <Typography
        variant="labelSmall"
        sx={styles.count}
      >
        {count}
      </Typography>
    </Box>
  );
});

ConceptFilterRow.displayName = 'ConceptFilterRow';

/** @type {MuiSx} */
const conceptFilterRowStyles = () => ({
  row: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    height: '2rem',
    padding: '0 0.5rem 0 0.25rem',
    borderRadius: '0.5rem',
    cursor: 'pointer',
    '&:hover': {
      backgroundColor: palette.background.interactiveItem.hover,
    },
  }),
  checkbox: {
    padding: '0.25rem',
  },
  name: ({ palette }) => ({
    flex: 1,
    minWidth: 0,
    color: palette.text.secondary,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
  count: ({ palette }) => ({
    color: palette.text.primary,
    flexShrink: 0,
  }),
});

export default ConceptFilterRow;
