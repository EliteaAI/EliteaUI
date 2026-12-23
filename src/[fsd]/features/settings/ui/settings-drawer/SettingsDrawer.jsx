import { memo, useCallback, useMemo } from 'react';

import { useLocation } from 'react-router-dom';

import WebhookIcon from '@mui/icons-material/WebhookOutlined';
import { Box, Divider, Typography } from '@mui/material';

import { SettingsLayoutConstants } from '@/[fsd]/features/settings/lib/constants';
import AnalyticsIcon from '@/assets/analytics-icon.svg?react';
import BrainIcon from '@/assets/brain.svg?react';
import ClockIcon from '@/assets/clock.svg?react';
import CoinIcon from '@/assets/coin-icon.svg?react';
import CompassIcon from '@/assets/compass.svg?react';
import ConfigurationIcon from '@/assets/configuration-icon.svg?react';
import InventorySearchIcon from '@/assets/inventory_search.svg?react';
import KeyIcon from '@/assets/key-icon.svg?react';
import ModelIcon from '@/assets/model-icon.svg?react';
import MonitoringIcon from '@/assets/monitoring.svg?react';
import EnvironmentIcon from '@/assets/new-environment-icon.svg?react';
import PersonalizationIcon from '@/assets/personalization-icon.svg?react';
import PromptIcon from '@/assets/prompt.svg?react';
import ReasonIcon from '@/assets/reason-icon.svg?react';
import BellIcon from '@/components/Icons/BellIcon';
import BriefcaseIcon from '@/components/Icons/BriefcaseIcon';
import Lock from '@/components/Icons/Lock.jsx';
import Person from '@/components/Icons/Person';
import UsersIcon from '@/components/Icons/UsersIcon';
import RouteDefinitions from '@/routes';

const ICON_COMPONENTS = {
  'ai-providers': ModelIcon,
  prompts: PromptIcon,
  environment: EnvironmentIcon,
  tokens: KeyIcon,
  'project-general': BriefcaseIcon,
  'project-context': CompassIcon,
  schedules: ClockIcon,
  // The Admin Features page uses the same webhook icon
  webhooks: WebhookIcon,
  secrets: Lock,
  users: UsersIcon,
  analytics: AnalyticsIcon,
  usage: CoinIcon,
  monitoring: MonitoringIcon,
  discoverability: InventorySearchIcon,
  preferences: PersonalizationIcon,
  'ai-personality': ReasonIcon,
  memory: BrainIcon,
  notifications: BellIcon,
  profile: Person,
};

const getIconComponent = tabId => {
  return ICON_COMPONENTS[tabId] || ConfigurationIcon;
};

const SettingsDrawer = memo(props => {
  const { sections, onItemClick } = props;
  const styles = getStyles();
  const location = useLocation();

  const isActiveTab = useCallback(
    tabId => {
      if (!tabId) return false;

      const pathSegments = location.pathname.split('/');
      const lastSegment = pathSegments[pathSegments.length - 1];
      if (
        tabId === 'ai-providers' &&
        (lastSegment === 'create-ai-provider' ||
          pathSegments[pathSegments.length - 2] === 'edit-ai-provider' ||
          pathSegments[pathSegments.length - 2] === 'create-ai-provider')
      ) {
        return true;
      }
      if (tabId === 'tokens' && lastSegment === 'create-personal-token') {
        return true;
      }
      if (tabId === 'schedules' && location.pathname.startsWith(RouteDefinitions.Schedules)) {
        return true;
      }
      if (tabId === 'webhooks' && location.pathname.startsWith(RouteDefinitions.Webhooks)) {
        return true;
      }
      // The Complexity detail is a page of Project Quality's Complexity tab
      if (
        tabId === 'project-quality' &&
        location.pathname.startsWith(`${RouteDefinitions.Settings}/complexity/`)
      ) {
        return true;
      }
      return lastSegment === tabId;
    },
    [location.pathname],
  );

  const handleItemClick = useCallback(
    tabId => {
      onItemClick?.(tabId);
    },
    [onItemClick],
  );

  const renderedSections = useMemo(
    () =>
      sections.map((section, sectionIndex) => (
        <Box
          key={section.section}
          sx={styles.sectionGroup}
        >
          {sectionIndex > 0 && <Divider sx={styles.sectionDivider} />}
          <Box
            component="span"
            sx={styles.sectionHeader}
          >
            {section.section}
          </Box>
          {section.tabs.map(tab => {
            const IconComponent = getIconComponent(tab.id);
            const isActive = isActiveTab(tab.id);
            return (
              <Box
                key={tab.id}
                onClick={() => handleItemClick(tab.id)}
                data-testid={`settings-tab-${tab.id}`}
                aria-current={isActive ? 'page' : undefined}
                sx={styles.menuItem(isActive)}
              >
                <Box sx={styles.iconWrapper(isActive)}>
                  <IconComponent />
                </Box>
                <Box
                  component="span"
                  sx={styles.menuItemText(isActive)}
                >
                  {tab.label}
                </Box>
              </Box>
            );
          })}
        </Box>
      )),
    [sections, isActiveTab, styles, handleItemClick],
  );

  return (
    <Box sx={styles.drawer}>
      <Box sx={styles.header}>
        <Typography
          variant="headingSmall"
          sx={styles.headerText}
        >
          Settings
        </Typography>
      </Box>

      <Box sx={styles.menuContainer}>{renderedSections}</Box>
    </Box>
  );
});

SettingsDrawer.displayName = 'SettingsDrawer';

/**
 * @type {MuiSx}
 */
const getStyles = () => ({
  drawer: ({ palette }) => ({
    width: SettingsLayoutConstants.SETTINGS_LAYOUT.DRAWER_WIDTH,
    minWidth: SettingsLayoutConstants.SETTINGS_LAYOUT.DRAWER_WIDTH,
    maxWidth: SettingsLayoutConstants.SETTINGS_LAYOUT.DRAWER_WIDTH,
    borderRight: `0.0625rem solid ${palette.border.default}`,
    backgroundColor: palette.background.default.tertiary,
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    boxSizing: 'border-box',
  }),

  header: ({ palette }) => ({
    padding: '1rem 1rem 1.1875rem 1.5rem',
    borderBottom: `0.0625rem solid ${palette.border.default}`,
  }),

  headerText: ({ palette }) => ({
    color: palette.text.secondary,
  }),

  menuContainer: {
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    maxWidth: '100%',
    overflow: 'auto',
  },

  sectionGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    marginBottom: '1rem',
  },

  sectionHeader: ({ palette }) => ({
    display: 'block',
    color: palette.text.metrics,
    fontFamily: 'Montserrat, sans-serif',
    fontWeight: 500,
    fontSize: '0.75rem',
    lineHeight: '1rem',
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    padding: '1rem 1rem 1rem 1.5rem',
  }),

  sectionDivider: ({ palette }) => ({
    borderColor: palette.border.default,
    margin: 0,
  }),

  menuItem:
    isActive =>
    ({ palette }) => ({
      padding: '0.5rem 0.75rem',
      margin: '0 0.75rem',
      gap: '0.5rem',
      display: 'flex',
      alignItems: 'center',
      maxWidth: 'calc(100% - 1.5rem)',
      height: '2rem',
      background: isActive
        ? palette.background.surface.interactive.active
        : palette.components.conversation.background.normal,
      borderRadius: '0.375rem',
      cursor: 'pointer',
      transition: 'all 0.2s ease-in-out',
      boxSizing: 'border-box',
      '&:hover': {
        backgroundColor: palette.components.conversation.background.hover,
      },
    }),

  iconWrapper:
    isActive =>
    ({ palette }) => ({
      display: 'flex',
      alignItems: 'center',
      minWidth: '1rem',
      color: isActive ? palette.icon.secondary : palette.components.button.icon.stateButton.hover,
      '& svg': {
        fill: isActive ? palette.icon.secondary : palette.components.button.icon.stateButton.hover,
        width: '1rem',
        height: '1rem',
      },
    }),

  icon: {
    fontSize: '1rem',
  },

  menuItemText:
    isActive =>
    ({ palette }) => ({
      fontFamily: 'Montserrat, sans-serif',
      fontWeight: 500,
      fontSize: '0.75rem',
      lineHeight: '1rem',
      letterSpacing: 0,
      color: isActive ? palette.text.secondary : palette.text.metrics,
    }),
});

export default SettingsDrawer;
