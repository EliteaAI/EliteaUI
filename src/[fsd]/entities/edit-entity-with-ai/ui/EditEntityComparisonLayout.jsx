import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { useEditEntityLayout } from '../lib/hooks/useEditEntityLayout.hooks';

// bottomContent (optional) scrolls with the columns, below them.
// Labels default to the ones the surrounding EditEntityModal provides (CURRENT / YOUR INPUT).
// In a one-column window only the suggested content is shown.
// independentScroll makes each column scroll on its own (the other column and the bottomContent stay in place)
// instead of the two columns scrolling together.
const EditEntityComparisonLayout = memo(props => {
  const {
    currentLabel,
    suggestedLabel,
    currentContent,
    suggestedContent,
    bottomContent,
    independentScroll = false,
  } = props;

  const layoutValue = useEditEntityLayout();
  const resolvedCurrentLabel = currentLabel ?? layoutValue.currentLabel;
  const resolvedSuggestedLabel = suggestedLabel ?? layoutValue.suggestedLabel;

  if (layoutValue.isSingleLayout) {
    return (
      <Box sx={styles.singleContainer}>
        <Box sx={styles.scrollable}>
          {suggestedContent}
          {bottomContent}
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={styles.container}>
      <Box sx={styles.headerRow}>
        <Box sx={styles.headerCell}>
          <Typography
            component={Box}
            sx={styles.headerText}
          >
            {resolvedCurrentLabel}
          </Typography>
        </Box>
        <Box sx={styles.headerCell}>
          <Typography
            component={Box}
            sx={styles.headerText}
          >
            {resolvedSuggestedLabel}
          </Typography>
        </Box>
      </Box>
      <Box
        sx={independentScroll ? styles.fixedArea : styles.scrollable}
        data-testid="edit-entity-comparison-body"
      >
        <Box sx={[styles.columnsRow, independentScroll && styles.columnsRowIndependent]}>
          <Box
            sx={[styles.column, independentScroll && styles.columnScrollable]}
            data-testid="edit-entity-current-column"
          >
            {currentContent}
          </Box>
          <Box
            sx={[styles.column, independentScroll && styles.columnScrollable]}
            data-testid="edit-entity-suggested-column"
          >
            {suggestedContent}
          </Box>
        </Box>
        {bottomContent}
      </Box>
    </Box>
  );
});

EditEntityComparisonLayout.displayName = 'EditEntityComparisonLayout';

/** @type {MuiSx} */
const styles = {
  container: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    flex: 1,
    minHeight: 0,
    position: 'relative',
    '&::after': {
      content: '""',
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: '50%',
      width: '0.0625rem',
      backgroundColor: palette.border.lines,
      pointerEvents: 'none',
      zIndex: 1,
    },
  }),
  singleContainer: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    flex: 1,
    minHeight: 0,
  },
  headerRow: ({ palette }) => ({
    display: 'flex',
    flexShrink: 0,
    borderBottom: `0.0625rem solid ${palette.border.lines}`,
  }),
  headerCell: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0.75rem 1.5rem',
  },
  headerText: {
    flex: 1,
    fontSize: '0.75rem',
    fontWeight: 500,
    lineHeight: '1rem',
    letterSpacing: '0.045rem',
    textTransform: 'uppercase',
    textAlign: 'center',
    color: 'text.primary',
  },
  scrollable: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
  },
  fixedArea: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
  },
  columnsRow: {
    display: 'flex',
    marginBottom: '1rem',
  },
  columnsRowIndependent: {
    flex: 1,
    minHeight: 0,
    marginBottom: 0,
  },
  column: {
    flex: 1,
    minWidth: 0,
  },
  columnScrollable: {
    overflowY: 'auto',
  },
};

export default EditEntityComparisonLayout;
