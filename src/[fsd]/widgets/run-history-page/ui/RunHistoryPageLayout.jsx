import { memo } from 'react';

import { Box } from '@mui/material';

import { DrawerPageHeader } from '@/[fsd]/features/settings';
import Breadcrumbs from '@/[fsd]/shared/ui/breadcrumbs';

// The frame every Run History page shares: the breadcrumb header over a padded content area
const RunHistoryPageLayout = memo(props => {
  const { entityName, currentLabel, children } = props;
  const styles = runHistoryPageLayoutStyles();

  return (
    <Box sx={styles.wrapper}>
      <DrawerPageHeader
        showBorder
        title={
          <Breadcrumbs
            entityName={entityName}
            currentLabel={currentLabel}
          />
        }
      />
      <Box sx={styles.content}>{children}</Box>
    </Box>
  );
});

RunHistoryPageLayout.displayName = 'RunHistoryPageLayout';

/** @type {MuiSx} */
const runHistoryPageLayoutStyles = () => ({
  wrapper: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    overflow: 'hidden',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
    padding: '1rem 1.5rem',
    gap: '1rem',
    overflow: 'hidden',
  },
});

export default RunHistoryPageLayout;
