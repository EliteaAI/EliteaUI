import { memo } from 'react';

import { Box, Link } from '@mui/material';

import AnalyticsKindIcon from '@/[fsd]/features/settings/ui/analytics/components/AnalyticsKindIcon';

const KIND_WORDS = { agent: 'Agent', pipeline: 'Pipeline' };

// The name with the kind's icon of the Analytics tables; the name opens the entity's detail
const ComplexityNameCell = memo(props => {
  const { row, onOpen } = props;
  const styles = complexityNameCellStyles();

  return (
    <Box sx={styles.root}>
      <AnalyticsKindIcon
        kind={row.entity_kind}
        label={KIND_WORDS[row.entity_kind] ?? row.entity_kind}
        isLinked
      />
      <Link
        component="button"
        variant="bodyMedium"
        underline="hover"
        onClick={() => onOpen(row)}
        sx={styles.link}
        data-testid="quality-complexity-entity-link"
      >
        {row.entity_name}
      </Link>
    </Box>
  );
});

ComplexityNameCell.displayName = 'ComplexityNameCell';

/** @type {MuiSx} */
const complexityNameCellStyles = () => ({
  root: { display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 },
  // a button does not take the page's font by itself; the cell's own size and line, as the numbers beside it
  link: {
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'left',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
});

export default ComplexityNameCell;
