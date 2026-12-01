// «Popular tasks» over the Discover list: the six tasks used in the most projects, each a chip that narrows the list to
// the agents for it; a second click takes it off. Two rows at most: the tasks that do not fit go
// under a «+N more» chip at the end of the second row, which lists them in a popover — the team's «+N more» of the chat
// starters (ChatConversationStarters.jsx, ChatConversationStartersPopover.jsx); it is drawn on while a task it holds is
// on (the count line names the task). Not on dev yet: the backend has no tasks
// and no link of an agent to a task (the issue's «backend» list); the stories carry them on the row (tasks).
import { memo, useCallback, useLayoutEffect, useRef, useState } from 'react';

import { Box, Chip, Popover, Typography } from '@mui/material';

const MAX_ROWS = 2;
const GAP_PX = 8; // the root's gap, 0.5rem

// How many chips fit in two rows, keeping room for «+N more» after the last one when some are left over. Read from a
// hidden copy that shows every chip, so the count does not depend on what is shown now.
const countFitting = measure => {
  const chips = [...measure.querySelectorAll('[data-measure="chip"]')];
  const more = measure.querySelector('[data-measure="more"]');
  if (!chips.length) return 0;
  // rows by the chips' tops only: the label is centred on the first row, so its own top is a few pixels lower
  const rowTops = [...new Set(chips.map(el => el.offsetTop))].sort((a, b) => a - b);
  const lastRowTop = rowTops[MAX_ROWS - 1];
  if (rowTops.length <= MAX_ROWS) return chips.length;
  let fit = chips.filter(chip => chip.offsetTop <= lastRowTop).length;
  const width = measure.clientWidth;
  while (fit > 0) {
    const last = chips[fit - 1];
    if (last.offsetTop < lastRowTop) break;
    if (last.offsetLeft + last.offsetWidth + GAP_PX + more.offsetWidth <= width) break;
    fit -= 1;
  }
  return fit;
};

const ConceptTaskChips = memo(props => {
  const { tasks, selected, onToggle } = props;
  const styles = conceptTaskChipsStyles();
  const measureRef = useRef(null);
  const [fitCount, setFitCount] = useState(tasks.length);
  const [popoverAnchor, setPopoverAnchor] = useState(null);

  useLayoutEffect(() => {
    const measure = measureRef.current;
    if (!measure) return undefined;
    const update = () => setFitCount(countFitting(measure));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(measure);
    return () => observer.disconnect();
  }, [tasks]);

  const shown = tasks.slice(0, fitCount);
  const hidden = tasks.slice(fitCount);
  const isHiddenSelected = hidden.includes(selected);

  const onOpenMore = useCallback(event => setPopoverAnchor(event.currentTarget), []);
  const onCloseMore = useCallback(() => setPopoverAnchor(null), []);
  const onPickHidden = useCallback(
    task => {
      setPopoverAnchor(null);
      onToggle(task);
    },
    [onToggle],
  );

  const renderChip = (task, onClick) => {
    const isOn = selected === task;
    return (
      <Chip
        key={task}
        label={task}
        clickable
        onClick={onClick}
        sx={isOn ? styles.selectedChip : styles.chip}
        data-selected={isOn ? 'true' : 'false'}
        data-testid="concept-discover-task"
      />
    );
  };

  return (
    <Box sx={styles.frame}>
      <Box
        ref={measureRef}
        sx={[styles.root, styles.measure]}
        aria-hidden="true"
      >
        <Typography
          variant="bodySmall"
          sx={styles.label}
        >
          Popular tasks
        </Typography>
        {tasks.map(task => (
          <Chip
            key={task}
            label={task}
            sx={styles.chip}
            data-measure="chip"
          />
        ))}
        <Chip
          label={`+${tasks.length} more`}
          sx={styles.chip}
          data-measure="more"
        />
      </Box>
      <Box
        sx={styles.root}
        data-testid="concept-discover-tasks"
      >
        <Typography
          variant="bodySmall"
          sx={styles.label}
        >
          Popular tasks
        </Typography>
        {shown.map(task => renderChip(task, () => onToggle(task)))}
        {hidden.length > 0 && (
          <Chip
            label={`+${hidden.length} more`}
            clickable
            onClick={onOpenMore}
            aria-haspopup="dialog"
            aria-expanded={Boolean(popoverAnchor)}
            sx={isHiddenSelected ? styles.selectedChip : styles.chip}
            data-selected={isHiddenSelected ? 'true' : 'false'}
            data-testid="concept-discover-tasks-more"
          />
        )}
      </Box>
      <Popover
        open={Boolean(popoverAnchor)}
        anchorEl={popoverAnchor}
        onClose={onCloseMore}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: styles.popoverPaper,
            role: 'dialog',
            'aria-label': 'More popular tasks',
            'data-testid': 'concept-discover-tasks-popover',
          },
        }}
      >
        {hidden.map(task => renderChip(task, () => onPickHidden(task)))}
      </Popover>
    </Box>
  );
});

ConceptTaskChips.displayName = 'ConceptTaskChips';

// The chips of the team's category rail, as is (CategoryRail.jsx › categoryRailStyles: chip, selectedChip); the popover
// as the chat starters' one (border lines, the secondary ground, 0.75rem corners)
/** @type {MuiSx} */
const conceptTaskChipsStyles = () => ({
  frame: {
    position: 'relative',
  },
  root: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.5rem',
  },
  // the hidden copy every chip is measured in: as wide as the shown row, out of the flow and out of sight
  measure: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    visibility: 'hidden',
    pointerEvents: 'none',
  },
  label: ({ palette }) => ({
    color: palette.text.primary,
    marginRight: '0.25rem',
  }),
  chip: ({ palette, typography }) => ({
    height: '2rem',
    borderRadius: '0.625rem',
    border: 'none',
    backgroundColor: palette.components.categoryTag.background.default,
    color: palette.text.secondary,
    ...typography.labelSmall,
    padding: '0.5rem 1rem',
    boxShadow: palette.components.categoryTag.shadow,
    transition: 'all 0.2s ease-in-out',
    '& .MuiChip-label': {
      padding: '0',
      ...typography.labelSmall,
    },
    '&.MuiChip-clickable:hover': {
      backgroundColor: palette.components.categoryTag.background.hover,
      transform: 'none',
    },
  }),
  selectedChip: ({ palette, typography }) => ({
    height: '2rem',
    borderRadius: '0.625rem',
    border: 'none',
    backgroundColor: palette.components.categoryTag.background.selected,
    color: palette.components.categoryTag.text.selected,
    ...typography.labelSmall,
    padding: '0.5rem 1rem',
    boxShadow: 'none',
    transition: 'all 0.2s ease-in-out',
    '& .MuiChip-label': {
      padding: '0',
      ...typography.labelSmall,
    },
    '&.MuiChip-clickable:hover': {
      backgroundColor: palette.components.categoryTag.background.hoverSelected,
      transform: 'none',
    },
  }),
  popoverPaper: ({ palette }) => ({
    marginTop: '0.5rem',
    padding: '0.5rem',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '0.5rem',
    borderRadius: '0.75rem',
    border: `0.0625rem solid ${palette.border.lines}`,
    backgroundColor: palette.background.default.secondary,
  }),
});

export default ConceptTaskChips;
