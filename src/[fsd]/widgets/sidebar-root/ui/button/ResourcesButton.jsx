import { memo, useCallback } from 'react';

import { useDispatch } from 'react-redux';
import { useLocation, useMatch, useNavigate } from 'react-router-dom';

import { Box } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip';
import { SIDEBAR_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import { AppLink } from '@/[fsd]/shared/ui';
import { SIDEBAR_COLLAPSE_STATE_KEY } from '@/[fsd]/widgets/sidebar-root/lib/constants/sidebar.constants';
import HelpCenterIcon from '@/assets/help-center.svg?react';
import RouteDefinitions from '@/routes';
import { actions as settingsActions } from '@/slices/settings';

const ResourcesButton = memo(props => {
  const { cell = false } = props;
  const isOnResources = useMatch({ path: RouteDefinitions.HelpCenter });
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const location = useLocation();

  const handleResourcesClick = useCallback(
    e => {
      // The link is only a carrier for the href; a plain click keeps the existing navigation with its state
      e.preventDefault();
      e.stopPropagation();
      if (isOnResources) {
        dispatch(settingsActions.setSideBarCollapsed(true));
        return;
      }
      // useToggleSidebarAfterNavigation folds the menu once it lands
      navigate(RouteDefinitions.HelpCenter, {
        state: { from: location.pathname, [SIDEBAR_COLLAPSE_STATE_KEY]: Date.now() },
      });
    },
    [dispatch, isOnResources, navigate, location.pathname],
  );

  // A real link (href) lets the browser offer "Open link in new tab"
  const linkProps = {
    component: AppLink,
    to: RouteDefinitions.HelpCenter,
    'data-tour': SIDEBAR_TOUR_TARGET_IDS.resources,
    onClick: handleResourcesClick,
  };

  const styles = resourcesButtonStyles(!!isOnResources, cell);

  return (
    <StyledTooltip
      placement="top"
      title="Help Center"
      enterDelay={500}
      enterNextDelay={500}
    >
      <Box
        {...linkProps}
        sx={styles.container}
      >
        <Box sx={styles.iconButton}>
          <HelpCenterIcon sx={styles.icon} />
        </Box>
      </Box>
    </StyledTooltip>
  );
});

ResourcesButton.displayName = 'ResourcesButton';

/** @type {MuiSx} */
const resourcesButtonStyles = (isActive, cell) => ({
  container: ({ palette }) => ({
    width: '3.25rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
    color: isActive ? palette.text.secondary : palette.text.metrics,
    ...(cell && { alignSelf: 'stretch' }),
  }),
  // In a footer cell too, hover and the open page light a rounded tab in the cell's middle
  iconButton: ({ palette }) => ({
    width: '2rem',
    height: '2rem',
    borderRadius: '0.5rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: isActive ? palette.components.sidebar.menuItem.selected : 'transparent',
    '&:hover': {
      backgroundColor: palette.components.sidebar.menuItem.hover,
    },
    '&:active': {
      backgroundColor: palette.components.sidebar.menuItem.selected,
    },
  }),
  icon: {
    fontSize: '1.25rem',
  },
});

export default ResourcesButton;
