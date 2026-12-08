import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { ToolItemCard } from '@/[fsd]/entities/edit-entity-with-ai';

import { COMPARE_MESSAGES } from '../../lib/constants/compareVersions.constants';

// A tool, agent or pipeline of one side: read only
const CompareToolCell = memo(props => {
  const { item, side, rowKey, isOnlyHere } = props;
  const styles = compareToolCellStyles();

  return (
    <Box sx={isOnlyHere ? styles.uniqueCard : styles.cardWrapper}>
      <ToolItemCard
        item={item}
        entityType={item.entityType}
      />
      {item.isAvailable === false && (
        <Typography
          variant="bodySmall"
          color="text.warning"
          sx={styles.notAvailable}
          data-testid={`compare-tool-not-available-${side}-${rowKey}`}
        >
          {COMPARE_MESSAGES.toolNotAvailable}
        </Typography>
      )}
    </Box>
  );
});

CompareToolCell.displayName = 'CompareToolCell';

/** @type {MuiSx} */
const compareToolCellStyles = () => ({
  cardWrapper: {
    minHeight: '3.5rem',
  },
  uniqueCard: ({ palette }) => ({
    minHeight: '3.5rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.diff.added,
    padding: '0.25rem',
  }),
  notAvailable: {
    padding: '0.25rem 0.75rem 0',
  },
});

export default CompareToolCell;
