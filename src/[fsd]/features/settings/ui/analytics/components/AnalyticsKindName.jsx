import { memo } from 'react';

import { Box } from '@mui/material';

import { Text } from '@/[fsd]/shared/ui';

import AnalyticsKindIcon from './AnalyticsKindIcon';

// A name with the icon of what it names (agent, pipeline, skill, direct model) before it
const AnalyticsKindName = memo(props => {
  const { kind, isLinked, children } = props;

  const styles = analyticsKindNameStyles();

  return (
    <Box
      component="span"
      sx={styles.root}
    >
      <AnalyticsKindIcon
        kind={kind}
        isLinked={isLinked}
      />
      <Text.EllipsisTypography
        variant="inherit"
        color="inherit"
        sx={styles.text}
      >
        {children}
      </Text.EllipsisTypography>
    </Box>
  );
});

AnalyticsKindName.displayName = 'AnalyticsKindName';

/** @type {MuiSx} */
const analyticsKindNameStyles = () => ({
  root: { display: 'flex', alignItems: 'center', gap: '0.375rem', minWidth: 0 },
  text: { marginRight: 0, width: 'auto', minWidth: 0 },
});

export default AnalyticsKindName;
