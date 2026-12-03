import { memo } from 'react';

import { Box } from '@mui/material';

import Tooltip from '@/ComponentsLib/Tooltip';
import { useTextOverflow } from '@/[fsd]/shared/lib/hooks';

// A cell that holds a node, such as a link. A value the cell cuts shows in full in a tooltip.
const RunHistoryNodeCell = memo(props => {
  const { children, tooltipText = '' } = props;

  const { textRef, isOverflowing } = useTextOverflow(tooltipText);
  const styles = runHistoryNodeCellStyles();

  return (
    <Tooltip
      title={isOverflowing ? tooltipText : ''}
      placement="top"
    >
      <Box
        ref={textRef}
        sx={styles.root}
      >
        {children}
      </Box>
    </Tooltip>
  );
});

RunHistoryNodeCell.displayName = 'RunHistoryNodeCell';

/** @type {MuiSx} */
const runHistoryNodeCellStyles = () => ({
  root: {
    minWidth: 0,
    padding: '0 1rem',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
});

export default RunHistoryNodeCell;
