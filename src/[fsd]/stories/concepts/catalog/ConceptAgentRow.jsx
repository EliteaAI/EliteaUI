// A row of the Discover list: the agent's icon, name,
// category (while no category is picked), «New», the services it works with; two lines of description; the author
// («Name +1», all of them in the tooltip), the latest version and its date («added <date>» when sorted by Newest);
// on the right the rating and the runs, under them the bookmark. A click opens the side card.
import { memo, useCallback, useMemo } from 'react';

import { Box, Chip, Typography } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip';
import { ELITEA_CATALOG_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import { catalogCardNewBadgeStyles } from '@/[fsd]/shared/lib/helpers';
import { EntityIcon } from '@/[fsd]/shared/ui/icon';
import { ChatParticipantType, PUBLIC_PROJECT_ID } from '@/common/constants';
import { getCardGradientStyles } from '@/utils/cardStyles';

import ConceptFavoriteButton from './ConceptFavoriteButton';
import ConceptHighlight from './ConceptHighlight';
import ConceptRatingValue from './ConceptRatingValue';
import ConceptRuns from './ConceptRuns';
import ConceptWorksWithChips from './ConceptWorksWithChips';
import { SORT_KEYS, formatDate, ratingOf, runsOf } from './discover.helpers';

const ConceptAgentRow = memo(props => {
  const { agent, query, isNew, isSelected, showCategory, sortKey, myRating, isFirst, onSelect } = props;
  const styles = conceptAgentRowStyles(isSelected);

  const authors = useMemo(
    () => (agent.authors?.length ? agent.authors : agent.author ? [agent.author] : []),
    [agent],
  );
  const authorNames = authors.map(author => author.name).join(', ');
  const rating = ratingOf(agent, myRating);
  const dateLine =
    sortKey === SORT_KEYS.newest
      ? `added ${formatDate(agent.created_at)}`
      : `${agent.latest_version?.name || 'latest'} · updated ${formatDate(agent.latest_version?.published_at || agent.created_at)}`;

  const onClick = useCallback(() => onSelect(agent), [agent, onSelect]);

  return (
    <Box
      role="button"
      tabIndex={0}
      sx={styles.row}
      onClick={onClick}
      onKeyDown={event => event.key === 'Enter' && event.target === event.currentTarget && onClick()}
      aria-current={isSelected || undefined}
      data-tour={isFirst ? ELITEA_CATALOG_TOUR_TARGET_IDS.entityCard : undefined}
      data-testid="concept-discover-row"
      data-agent-id={agent.id}
    >
      <EntityIcon
        icon={agent.icon_meta}
        entityType={ChatParticipantType.Applications}
        projectId={PUBLIC_PROJECT_ID}
        editable={false}
      />
      <Box sx={styles.middle}>
        <Box sx={styles.top}>
          <Typography
            variant="headingSmall"
            sx={styles.name}
          >
            <ConceptHighlight
              text={agent.name || 'Untitled'}
              query={query}
            />
          </Typography>
          {showCategory && (
            <Typography
              variant="bodySmall"
              sx={styles.category}
            >
              {agent.category}
            </Typography>
          )}
          {isNew && (
            <Chip
              label="New"
              size="small"
              sx={styles.newBadge}
            />
          )}
          <ConceptWorksWithChips works={agent.works_with} />
        </Box>
        <Typography
          variant="bodySmall"
          sx={styles.description}
        >
          <ConceptHighlight
            text={agent.description || 'No description available.'}
            query={query}
          />
        </Typography>
        <Box sx={styles.meta}>
          {authors.length > 1 ? (
            <StyledTooltip
              title={authorNames}
              placement="top"
            >
              <Typography
                variant="bodySmall"
                sx={styles.metaText}
              >
                {authors[0].name} +{authors.length - 1}
              </Typography>
            </StyledTooltip>
          ) : (
            <Typography
              variant="bodySmall"
              sx={styles.metaText}
            >
              {authors[0]?.name || 'Author'}
            </Typography>
          )}
          <Box sx={styles.dot} />
          <Typography
            variant="bodySmall"
            sx={styles.metaText}
          >
            {dateLine}
          </Typography>
        </Box>
      </Box>
      <Box sx={styles.right}>
        <Box sx={styles.numbers}>
          <ConceptRatingValue {...rating} />
          <ConceptRuns runs={runsOf(agent)} />
        </Box>
        <ConceptFavoriteButton
          agent={agent}
          tourId={isFirst ? ELITEA_CATALOG_TOUR_TARGET_IDS.likeButton : undefined}
          testId="concept-discover-fav"
        />
      </Box>
    </Box>
  );
});

ConceptAgentRow.displayName = 'ConceptAgentRow';

/** @type {MuiSx} */
const conceptAgentRowStyles = isSelected => ({
  row: ({ palette }) => ({
    ...getCardGradientStyles(palette),
    display: 'flex',
    alignItems: 'flex-start',
    gap: '1rem',
    padding: '0.875rem 1rem 0.875rem 1.25rem',
    cursor: 'pointer',
    flexShrink: 0,
    outline: 'none',
    // the open agent: the team's selected-item ground (the selected row of the tables, background.selectedItem)
    // 'none' clears the card gradient (a background image) so the selected ground shows
    ...(isSelected && {
      background: 'none',
      backgroundColor: palette.background.selectedItem.default,
      '&:hover': { background: 'none', backgroundColor: palette.background.selectedItem.hover },
    }),
    '&:focus-visible': { background: 'none', backgroundColor: palette.background.selectedItem.default },
  }),
  middle: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  top: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.5rem',
  },
  name: ({ palette }) => ({
    color: palette.text.secondary,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
  }),
  category: ({ palette }) => ({
    color: palette.text.primary,
    whiteSpace: 'nowrap',
  }),
  newBadge: ({ palette }) => ({
    ...catalogCardNewBadgeStyles({ palette }),
    marginLeft: 0,
    height: '1.25rem',
  }),
  description: ({ palette }) => ({
    color: palette.text.primary,
    overflow: 'hidden',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
  }),
  meta: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.375rem',
  },
  metaText: ({ palette }) => ({
    color: palette.text.primary,
    whiteSpace: 'nowrap',
  }),
  dot: ({ palette }) => ({
    width: '0.1875rem',
    height: '0.1875rem',
    borderRadius: '50%',
    backgroundColor: palette.border.hover,
  }),
  right: {
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '0.375rem',
  },
  numbers: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
});

export default ConceptAgentRow;
