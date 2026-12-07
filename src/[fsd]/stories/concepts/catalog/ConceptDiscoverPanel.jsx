// The side card of the Discover list, for agents and skills, in place of the team's centred modals (AgentModal,
// SkillHubModal). It sits next to the list and pushes it narrower; the filter column steps aside while it is open.
// The frame is shared: on top the rating by the bookmark, ⋯ and ✕; ✕ and Esc close it, Enter runs the kind's main
// action (agents: Start Chat, as AgentModal; skills: Run) unless a field, button or link has the focus; the body
// scrolls. What is inside comes from the kind (ConceptAgentPanel, ConceptSkillPanel); conceptPanelSectionStyles are
// the sizes both use.
import { memo, useEffect } from 'react';

import { Box } from '@mui/material';

import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import CloseIcon from '@/components/Icons/CloseIcon';

import ConceptDiscoverMenu from './ConceptDiscoverMenu';
import ConceptFavoriteButton from './ConceptFavoriteButton';
import ConceptRatingButton from './ConceptRatingButton';

const ConceptDiscoverPanel = memo(props => {
  const {
    item,
    myRating,
    onRate,
    useFavorite,
    favoriteTestId,
    menuItems,
    menuTestId,
    closeTestId,
    onPrimary,
    onClose,
    children,
  } = props;
  const styles = conceptDiscoverPanelStyles();

  useEffect(() => {
    const onKeyDown = event => {
      if (event.defaultPrevented) return;
      if (
        event.key === 'Escape' &&
        !document.querySelector('.MuiPopover-root, .MuiMenu-root, .MuiDialog-root')
      ) {
        onClose();
        return;
      }
      if (
        event.key === 'Enter' &&
        !document.querySelector('.MuiDialog-root') &&
        !event.target.closest?.('input, textarea, select, button, a, [role="button"], [contenteditable]')
      ) {
        event.preventDefault();
        onPrimary();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onPrimary]);

  return (
    <Box
      component="aside"
      aria-label={item.name}
      sx={styles.panel}
      data-testid="concept-discover-panel"
    >
      <Box sx={styles.top}>
        <ConceptRatingButton
          item={item}
          mine={myRating}
          onRate={onRate}
        />
        <ConceptFavoriteButton
          item={item}
          useFavorite={useFavorite}
          testId={favoriteTestId}
        />
        <ConceptDiscoverMenu
          menuItems={menuItems}
          testId={menuTestId}
        />
        <Button.BaseBtn
          data-testid={closeTestId}
          variant={BUTTON_VARIANTS.tertiary}
          aria-label="close"
          onClick={onClose}
          startIcon={<CloseIcon />}
        />
      </Box>
      <Box
        sx={styles.body}
        data-testid="concept-discover-panel-body"
      >
        {children}
      </Box>
    </Box>
  );
});

ConceptDiscoverPanel.displayName = 'ConceptDiscoverPanel';

/** @type {MuiSx} */
const conceptDiscoverPanelStyles = () => ({
  // As wide as the prototype's card (clamp 400–560 px by the window); the agent modal's ground
  panel: ({ palette }) => ({
    width: 'clamp(25rem, 38vw, 35rem)',
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    backgroundColor: palette.background.default.secondary,
    borderLeft: `0.0625rem solid ${palette.border.lines}`,
    borderTop: `0.0625rem solid ${palette.border.lines}`,
    borderTopLeftRadius: '0.75rem',
  }),
  top: {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.875rem 1rem 0',
  },
  body: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: '0.25rem 1.75rem 1.75rem',
    display: 'flex',
    flexDirection: 'column',
    // one gap between every section of the card, so the sections breathe
    gap: '1.5rem',
  },
});

// The sections inside the card, the same for agents and skills
/** @type {MuiSx} */
export const conceptPanelSectionStyles = () => ({
  head: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.875rem',
  },
  headText: {
    flex: 1,
    minWidth: 0,
  },
  name: ({ palette }) => ({
    color: palette.text.secondary,
  }),
  description: ({ palette }) => ({
    color: palette.text.primary,
  }),
  actions: {
    display: 'flex',
    gap: '0.625rem',
  },
  // the card's two buttons: one width, each half of the row (prototype: flex 1 1 0)
  halfButton: {
    flex: '1 1 0',
    minWidth: 0,
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  stackTitle: ({ palette }) => ({
    color: palette.text.tertiary,
  }),
  // the folds lie on the card's ground: MUI's Accordion paints its own paper colour otherwise
  // the fold's row without the 40 px min height: the gap above «Instructions» is the card's section gap, not 12 px more;
  // no side padding, so «Instructions» and «Versions» start where «Similar agents» does
  // the arrow 12 px in the muted colour, quieter than the title it opens
  fold: ({ palette }) => ({
    backgroundColor: 'transparent',
    backgroundImage: 'none',
    // the same selector as StyledAccordion's 2.5rem row, so this one wins
    '& .MuiButtonBase-root.MuiAccordionSummary-root': { minHeight: 0, padding: '0.375rem 0' },
    '& .MuiAccordionSummary-expandIconWrapper svg': {
      width: '0.75rem',
      height: '0.75rem',
      color: palette.text.muted,
    },
  }),
  // what a fold opens starts under its title
  foldDetails: {
    padding: 0,
  },
  folds: {
    margin: '-0.375rem 0',
  },
  // one row of the Versions fold: the name and the date it was published
  versionRow: ({ palette }) => ({
    display: 'flex',
    justifyContent: 'space-between',
    padding: '0.375rem 0',
    borderBottom: `0.0625rem solid ${palette.border.lines}`,
  }),
  foldHint: ({ palette }) => ({
    color: palette.text.primary,
  }),
  // the instructions in the card's sizes: headings and text 12 px as the greeting (bodySmall2),
  // headings bold in the main text colour
  instructions: ({ palette, typography }) => ({
    color: palette.text.primary,
    '& h1, & h2, & h3, & h4, & h5, & h6': {
      ...typography.bodySmall2,
      fontWeight: 600,
      color: palette.text.secondary,
      margin: '0.75rem 0 0.25rem',
    },
    '& p, & li, & td, & th': {
      ...typography.bodySmall2,
    },
  }),
});

export default ConceptDiscoverPanel;
