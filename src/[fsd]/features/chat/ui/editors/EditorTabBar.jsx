import { memo } from 'react';

import { Box, Tab, Tabs } from '@mui/material';

import { StyledTabBar } from '@/components/StyledTabs.jsx';

/**
 * The tabs under a chat editor's header (Configuration | Flow editor of a pipeline, Configuration | Files of a
 * skill): each tab is `{ label, icon, testId }`, `value` is the index of the open one.
 */
const EditorTabBar = memo(props => {
  const { tabs, value, onChange, ariaLabel } = props;
  const styles = editorTabBarStyles();

  return (
    <StyledTabBar sx={styles.tabBar}>
      <Box sx={styles.tabsContainer}>
        <Tabs
          value={value}
          onChange={onChange}
          aria-label={ariaLabel}
          sx={styles.tabs}
        >
          {tabs.map(tab => (
            <Tab
              key={tab.testId}
              sx={styles.tab}
              icon={tab.icon}
              label={tab.label}
              iconPosition="start"
              data-testid={tab.testId}
            />
          ))}
        </Tabs>
      </Box>
    </StyledTabBar>
  );
});

EditorTabBar.displayName = 'EditorTabBar';

/** @type {MuiSx} */
const editorTabBarStyles = () => ({
  tabBar: theme => ({
    boxSizing: 'border-box',
    padding: '0 1.5rem',
    background: `${theme.palette.background.default.tertiary} !important`,
  }),
  tabsContainer: {
    display: 'flex',
  },
  tabs: theme => ({
    [theme.breakpoints.up('lg')]: {
      width: 'auto',
    },
    marginRight: '2rem',
    marginTop: '1rem',
    minHeight: '2rem',
    fontSize: '0.875rem',
    fontWeight: '500',
    '& button': {
      minHeight: '1.875rem',
      textTransform: 'capitalize',
    },
    '& button>svg': {
      fontSize: '1rem',
    },
  }),
  tab: {
    padding: '0.25rem 1.25rem',
    flex: '0 0 auto',
  },
});

export default EditorTabBar;
