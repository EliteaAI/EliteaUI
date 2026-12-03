// The agent's greeting under its name, as the chat will show it: four lines, the arrow or a
// click on the bubble opens the rest. An agent without a greeting shows its description instead, with «Show more» as the
// team's AgentDescriptionText.
import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { useTextTruncation } from '@/[fsd]/shared/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button';
import ArrowDownIcon from '@/components/Icons/ArrowDownIcon';

const ConceptWelcomeBubble = memo(props => {
  const { text } = props;
  const { ref, isExpanded, isTruncated, toggle } = useTextTruncation({ text });
  const styles = conceptWelcomeBubbleStyles(isExpanded, isTruncated || isExpanded);

  return (
    <Box
      sx={styles.bubble}
      onClick={() => (isTruncated || isExpanded) && !String(window.getSelection()) && toggle()}
      data-testid="concept-discover-welcome"
    >
      <Typography
        ref={ref}
        variant="bodySmall2"
        sx={styles.text}
      >
        {text}
      </Typography>
      {(isTruncated || isExpanded) && (
        <Button.BaseBtn
          variant={BUTTON_VARIANTS.tertiary}
          aria-label={isExpanded ? 'Show less' : 'Show more'}
          aria-expanded={isExpanded}
          onClick={event => {
            event.stopPropagation();
            toggle();
          }}
          sx={styles.toggle}
          data-testid="concept-discover-welcome-toggle"
          startIcon={<ArrowDownIcon />}
        />
      )}
    </Box>
  );
});

ConceptWelcomeBubble.displayName = 'ConceptWelcomeBubble';

/** @type {MuiSx} */
const conceptWelcomeBubbleStyles = (isExpanded, canToggle) => ({
  // the answer bubble of the chat (UserMessage.jsx › messageVertical: background.aiAnswer), its first corner sharp
  bubble: ({ palette }) => ({
    position: 'relative',
    backgroundColor: palette.background.aiAnswer,
    borderRadius: '0.25rem 0.875rem 0.875rem 0.875rem',
    padding: canToggle ? '0.625rem 2.5rem 0.625rem 0.875rem' : '0.625rem 0.875rem',
    cursor: canToggle ? 'pointer' : 'default',
  }),
  text: ({ palette }) => ({
    color: palette.text.secondary,
    whiteSpace: 'pre-line',
    ...(!isExpanded && {
      display: '-webkit-box',
      WebkitLineClamp: 4,
      WebkitBoxOrient: 'vertical',
      overflow: 'hidden',
    }),
  }),
  toggle: {
    position: 'absolute',
    right: '0.375rem',
    bottom: '0.375rem',
    transform: isExpanded ? 'rotate(180deg)' : 'none',
  },
});

export default ConceptWelcomeBubble;
