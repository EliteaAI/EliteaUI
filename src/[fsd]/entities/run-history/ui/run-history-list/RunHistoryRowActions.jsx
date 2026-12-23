import { memo } from 'react';

import { Box } from '@mui/material';

import DotMenu from '@/components/DotMenu';

import { useRunHistoryRowMenu } from '../../lib/hooks/useRunHistoryRowMenu.hooks';
import RunHistoryDeleteModal from './RunHistoryDeleteModal';

const ANCHOR_ORIGIN = { vertical: 'bottom', horizontal: 'right' };
const TRANSFORM_ORIGIN = { vertical: 'top', horizontal: 'right' };
const ANCHOR_BUTTON_PROPS = { 'aria-label': 'Run actions' };
const stopPropagation = event => event.stopPropagation();

const RunHistoryRowActions = memo(props => {
  const menu = useRunHistoryRowMenu(props);
  const { menuItems, slotProps, menuOpened, openMenu, closeMenu, deleteModal } = menu;

  const styles = runHistoryRowActionsStyles();

  if (!menuItems.length) return null;

  return (
    <>
      <Box
        id="actions-block"
        sx={[styles.actions, menuOpened && styles.actionsRevealed]}
        onClick={stopPropagation}
      >
        <DotMenu
          id="run-history-menu"
          slotProps={slotProps}
          onClose={closeMenu}
          onShowMenuList={openMenu}
          anchorButtonProps={ANCHOR_BUTTON_PROPS}
          anchorOrigin={ANCHOR_ORIGIN}
          transformOrigin={TRANSFORM_ORIGIN}
        >
          {menuItems}
        </DotMenu>
        <RunHistoryDeleteModal {...deleteModal} />
      </Box>
    </>
  );
});

RunHistoryRowActions.displayName = 'RunHistoryRowActions';

/** @type {MuiSx} */
const runHistoryRowActionsStyles = () => ({
  // Hidden with opacity, not display: none, so the menu button stays focusable. A display: none block would
  // vanish in the instant focus moves from the open button to the menu button, and Tab would drop to the page.
  actions: ({ palette }) => ({
    display: 'flex',
    opacity: 0,
    pointerEvents: 'none',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    right: '0rem',
    top: '50%',
    transform: 'translateY(-50%)',
    gap: '0.25rem',
    padding: '0.5rem',
    borderRadius: '0.25rem',

    svg: {
      fontSize: '.9rem',

      path: {
        fill: palette.secondary.main,
      },
    },
  }),
  actionsRevealed: {
    opacity: 1,
    pointerEvents: 'auto',
  },
});

export default RunHistoryRowActions;
