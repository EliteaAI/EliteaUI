// The rating by the bookmark of the side card (agents and skills): «★ 4.3», a click opens five stars to vote with, any time, no
// chat first. The vote is not on dev yet (the issue's «backend» list): it lives in the story's memory.
import { memo, useCallback, useState } from 'react';

import { Popover, Rating, Typography } from '@mui/material';

import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button';

import ConceptRatingValue from './ConceptRatingValue';
import { ratingOf } from './discover.helpers';

const ConceptRatingButton = memo(props => {
  const { item, mine, onRate } = props;
  const [anchorEl, setAnchorEl] = useState(null);
  const rating = ratingOf(item, mine);
  const styles = conceptRatingButtonStyles();

  const onOpen = useCallback(event => setAnchorEl(event.currentTarget), []);
  const onClose = useCallback(() => setAnchorEl(null), []);
  const onChange = useCallback((event, value) => value && onRate(item.id, value), [item.id, onRate]);

  return (
    <>
      <Button.BaseBtn
        variant={BUTTON_VARIANTS.tertiary}
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchorEl)}
        sx={styles.button}
        data-testid="concept-discover-rate-button"
      >
        <ConceptRatingValue
          {...rating}
          emptyText="No ratings yet"
        />
      </Button.BaseBtn>
      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={onClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: styles.paper, 'data-testid': 'concept-discover-rate-popover' } }}
      >
        {rating.count > 0 && (
          <ConceptRatingValue
            {...rating}
            showCount
          />
        )}
        <Typography
          variant="bodySmall"
          sx={styles.label}
        >
          {mine ? 'Your rating' : 'Rate it'}
        </Typography>
        <Rating
          name={`concept-rating-${item.id}`}
          value={mine || 0}
          onChange={onChange}
          data-testid="concept-discover-rate-stars"
        />
      </Popover>
    </>
  );
});

ConceptRatingButton.displayName = 'ConceptRatingButton';

/** @type {MuiSx} */
const conceptRatingButtonStyles = () => ({
  button: {
    minWidth: 0,
    padding: '0.25rem 0.5rem',
  },
  paper: ({ palette }) => ({
    marginTop: '0.25rem',
    padding: '0.75rem 0.875rem',
    width: '13.75rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    borderRadius: '0.75rem',
    border: `0.0625rem solid ${palette.border.lines}`,
    backgroundColor: palette.background.default.secondary,
  }),
  label: ({ palette }) => ({
    color: palette.text.primary,
  }),
});

export default ConceptRatingButton;
