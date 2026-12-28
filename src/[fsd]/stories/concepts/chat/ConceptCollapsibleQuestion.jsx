// A long question collapsed, with «Show more» / «Show less». Wraps the text of
// dev's UserMessage (CONCEPT_PATCHES in .storybook/main.js); only a story that turns on collapseQuestion
// (ConceptSwapProvider) collapses, every other story gets the text as it is.
// - a question longer than 10 lines collapses to 6 (a 7-line question is not collapsed for one line);
// - the last line shown fades into the bubble's background (a mask: fits both themes);
// - the button as on the agent's welcome message (AgentWelcomeMessage): BaseBtn auxiliary, labelSmall, on the left;
// - «Show less» collapses it and scrolls back so the question's start is in view.
import { memo, useCallback, useLayoutEffect, useRef, useState } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button';

import { useConceptSwap } from './ConceptSwapContext';

const COLLAPSE_OVER_LINES = 10;
const SHOWN_LINES = 6;
// the scroll area fades its top 2rem (chatMessages.styles.js): the question's start lands under the fade
const SCROLL_OFFSET_REM = 2;

const remToPx = rem => parseFloat(rem) * parseFloat(getComputedStyle(document.documentElement).fontSize);

const ConceptCollapsibleQuestion = memo(props => {
  const { children } = props;
  const { collapseQuestion } = useConceptSwap();
  const { typography } = useTheme();
  const textRef = useRef(null);
  const [isLong, setIsLong] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  useLayoutEffect(() => {
    const text = textRef.current;
    if (!collapseQuestion || !text) return undefined;
    const measure = () => {
      const lineHeight = remToPx(typography.bodyMedium.lineHeight);
      // + half a line: rounding of the lines' heights never collapses a 10-line question
      setIsLong(text.scrollHeight > lineHeight * (COLLAPSE_OVER_LINES + 0.5));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(text);
    return () => observer.disconnect();
  }, [collapseQuestion, typography.bodyMedium.lineHeight]);

  const onToggle = useCallback(() => {
    setIsExpanded(prev => {
      if (prev) {
        requestAnimationFrame(() => {
          const item = textRef.current?.closest('[data-testid="chat-message-item"]');
          const scroller = item?.closest('[data-testid="chat-messages-scroll-container"]');
          if (!item || !scroller) return;
          const above = scroller.getBoundingClientRect().top + remToPx(`${SCROLL_OFFSET_REM}rem`);
          const itemTop = item.getBoundingClientRect().top;
          if (itemTop < above) scroller.scrollTop -= above - itemTop;
        });
      }
      return !prev;
    });
  }, []);

  if (!collapseQuestion) return children;

  const collapsed = isLong && !isExpanded;
  const styles = conceptCollapsibleQuestionStyles(collapsed);

  return (
    <>
      <Box
        ref={textRef}
        sx={styles.text}
        data-testid="concept-question-text"
      >
        {children}
      </Box>
      {isLong && (
        <Box sx={styles.buttonRow}>
          <Button.BaseBtn
            variant={BUTTON_VARIANTS.auxiliary}
            onClick={onToggle}
            aria-expanded={isExpanded}
            data-testid="concept-question-show-more"
          >
            <Typography variant="labelSmall">{isExpanded ? 'Show less' : 'Show more'}</Typography>
          </Button.BaseBtn>
        </Box>
      )}
    </>
  );
});

ConceptCollapsibleQuestion.displayName = 'ConceptCollapsibleQuestion';

/** @type {MuiSx} */
const conceptCollapsibleQuestionStyles = collapsed => ({
  text: ({ typography }) =>
    collapsed
      ? {
          maxHeight: `calc(${typography.bodyMedium.lineHeight} * ${SHOWN_LINES})`,
          overflow: 'hidden',
          // the 6th line fades out into the bubble
          maskImage: `linear-gradient(to bottom, black calc(100% - ${typography.bodyMedium.lineHeight}), transparent 100%)`,
        }
      : {},
  buttonRow: {
    display: 'flex',
    justifyContent: 'flex-start',
    marginTop: '0.25rem',
  },
});

export default ConceptCollapsibleQuestion;
