import { memo } from 'react';

import { Box } from '@mui/material';

const SummaryStepLayout = memo(props => {
  const { children, 'data-testid': dataTestId } = props;

  const styles = summaryStepLayoutStyles();

  return (
    <Box
      sx={styles.container}
      data-testid={dataTestId}
    >
      {children}
    </Box>
  );
});

SummaryStepLayout.displayName = 'SummaryStepLayout';

/** @type {MuiSx} */
const summaryStepLayoutStyles = () => ({
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    paddingBlock: '1rem 1.25rem',
    paddingInline: 'max(2rem, calc((100% - 46rem) / 2))',
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
  },
});

export default SummaryStepLayout;
