import { memo } from 'react';

import { Box } from '@mui/material';

import { BaseTab, BaseTabs } from '@/[fsd]/shared/ui/tabs';

const ProjectQualityTabs = memo(props => {
  const { tabs, value, onChange } = props;
  const styles = projectQualityTabsStyles();

  return (
    <Box sx={styles.root}>
      <BaseTabs
        value={value}
        onChange={(_, next) => onChange(next)}
        variant="scrollable"
        scrollButtons="auto"
      >
        {tabs.map(item => (
          <BaseTab
            key={item.id}
            value={item.id}
            label={item.label}
            // no ripple: its focus circle stayed on the picked tab; keyboard focus shows as a ground
            disableRipple
            sx={styles.tab}
            data-testid={`project-quality-tab-${item.id}`}
          />
        ))}
      </BaseTabs>
    </Box>
  );
});

ProjectQualityTabs.displayName = 'ProjectQualityTabs';

/** @type {MuiSx} */
const projectQualityTabsStyles = () => ({
  root: ({ palette }) => ({
    padding: '0 1.5rem',
    borderBottom: `0.0625rem solid ${palette.border.default}`,
    backgroundColor: palette.background.default.tertiary,
  }),
  tab: ({ palette }) => ({
    '&.Mui-focusVisible': {
      backgroundColor: palette.background.interactiveItem.hover,
      borderRadius: '0.5rem 0.5rem 0 0',
    },
  }),
});

export default ProjectQualityTabs;
