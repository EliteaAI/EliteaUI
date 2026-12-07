// The agents that use a skill, in the top right corner of the concept's skill card: the Agents icon with their number,
// built as the like button of a catalog card is (LikeButton: the toggle button, icon, number in bodySmall). Hover or
// focus lists the agents under «Used by» on a card like the Explore menu's list; a click shows the same list and does
// not open the skill. A skill no agent uses shows nothing. The list comes with the skill (used_by of the list row),
// which dev does not send yet.
import { memo, useCallback, useState } from 'react';

import { Box, ClickAwayListener, Typography } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip';
import { Button } from '@/[fsd]/shared/ui';

import ConceptAgentsLineIcon from './ConceptAgentsLineIcon';
import { plural } from './discover.helpers';
import { conceptHoverCardStyle } from './panelStyles';

const HOVER_CARD_SLOT_PROPS = { tooltip: { sx: conceptHoverCardStyle } };

const ConceptUsedBy = memo(props => {
  const { agents = [], title = 'Used by' } = props;
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const styles = conceptUsedByStyles();

  const onEnter = useCallback(() => setIsHovered(true), []);
  const onLeave = useCallback(() => setIsHovered(false), []);
  const onFocus = useCallback(() => setIsFocused(true), []);
  const onBlur = useCallback(() => setIsFocused(false), []);
  const onUnpin = useCallback(() => setIsPinned(false), []);
  // The card opens the skill on a click; this one only shows the list
  const onClick = useCallback(event => {
    event.preventDefault();
    event.stopPropagation();
    setIsPinned(true);
  }, []);

  if (!agents.length) return null;

  return (
    <ClickAwayListener onClickAway={onUnpin}>
      <Box sx={styles.root}>
        <StyledTooltip
          placement="bottom-end"
          open={isHovered || isFocused || isPinned}
          disableHoverListener
          disableFocusListener
          disableTouchListener
          slotProps={HOVER_CARD_SLOT_PROPS}
          title={
            <Box
              sx={styles.list}
              data-testid="concept-used-by-list"
            >
              <Typography
                variant="bodySmall2"
                sx={styles.title}
              >
                {title}
              </Typography>
              {agents.map(agent => (
                <Typography
                  key={agent.id}
                  variant="bodySmall2"
                >
                  {agent.name}
                </Typography>
              ))}
            </Box>
          }
        >
          <Button.BaseBtn
            variant="toggle"
            startIcon={<ConceptAgentsLineIcon sx={styles.icon} />}
            endIcon={
              <Typography
                component="span"
                variant="bodySmall"
              >
                {agents.length}
              </Typography>
            }
            onClick={onClick}
            onMouseEnter={onEnter}
            onMouseLeave={onLeave}
            onFocus={onFocus}
            onBlur={onBlur}
            aria-label={`${title} ${plural(agents.length, 'agent')}`}
            aria-expanded={isPinned}
            data-testid="concept-used-by"
          />
        </StyledTooltip>
      </Box>
    </ClickAwayListener>
  );
});

ConceptUsedBy.displayName = 'ConceptUsedBy';

/** @type {MuiSx} */
const conceptUsedByStyles = () => ({
  // As EntityCard's likeContainer, which holds the like button in the same corner of a catalog card
  root: {
    display: 'flex',
    minWidth: '3.25rem',
    height: '1.75rem',
    // EntityCard takes the bottom padding off every last child inside it, this button too, and its icon and number sat
    // low on the hover ground: with none at the top either, the button's height centres them
    '& .MuiButton-root': { paddingTop: 0, paddingBottom: 0 },
  },
  icon: {
    fontSize: '1rem',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  title: ({ palette }) => ({
    fontWeight: 700,
    color: palette.text.secondary,
  }),
});

export default ConceptUsedBy;
