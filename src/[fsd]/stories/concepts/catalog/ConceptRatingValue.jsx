// The agent's rating as the Discover row and the side card show it: «★ 4.3», the count in the tooltip; an agent
// nobody rated reads «No ratings yet». The rating is not on dev yet (the issue's «backend» list): the stories pass it
// on the list row (rating.average, rating.count).
import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip';
import StarActiveIcon from '@/components/Icons/StarActiveIcon';

import { plural } from './discover.helpers';

const ConceptRatingValue = memo(props => {
  const { average = 0, count = 0, showCount = false } = props;
  const styles = conceptRatingValueStyles();

  if (!count) {
    return (
      <Typography
        variant="bodySmall"
        sx={styles.none}
      >
        No ratings yet
      </Typography>
    );
  }

  return (
    <StyledTooltip
      title={`${average.toFixed(1)} from ${plural(count, 'rating')}`}
      placement="top"
    >
      <Box
        sx={styles.root}
        data-testid="concept-discover-rating"
      >
        <Box
          component={StarActiveIcon}
          sx={styles.star}
        />
        <Typography
          variant="labelSmall"
          sx={styles.value}
        >
          {average.toFixed(1)}
        </Typography>
        {showCount && (
          <Typography
            variant="bodySmall"
            sx={styles.none}
          >
            ({count})
          </Typography>
        )}
      </Box>
    </StyledTooltip>
  );
});

ConceptRatingValue.displayName = 'ConceptRatingValue';

/** @type {MuiSx} */
const conceptRatingValueStyles = () => ({
  root: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    whiteSpace: 'nowrap',
  },
  star: ({ palette }) => ({
    width: '0.875rem',
    height: '0.875rem',
    fill: palette.icon.warningHigh,
  }),
  value: ({ palette }) => ({
    color: palette.text.secondary,
  }),
  none: ({ palette }) => ({
    color: palette.text.primary,
    whiteSpace: 'nowrap',
  }),
});

export default ConceptRatingValue;
