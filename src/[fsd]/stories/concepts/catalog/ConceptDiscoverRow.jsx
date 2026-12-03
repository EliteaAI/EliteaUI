// A row of the Discover list, for agents and skills: the icon, name, category (while no category is picked), «New», the
// services an agent works with; two lines of description; the author («Name +1», all of them in the tooltip) and the
// kind's date line; on the right the kind's numbers, under them the bookmark. A click opens the side card.
// Agents: «<version> · updated <date>» («added <date>» when sorted by Newest), the rating and the runs.
// Skills: «added <date>», the agents of yours that have the skill («In your agents») and the rating.
import { memo, useCallback, useMemo } from 'react';

import { Box, Chip, Typography } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip';
import { ELITEA_CATALOG_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import { catalogCardNewBadgeStyles } from '@/[fsd]/shared/lib/helpers';
import { EntityIcon } from '@/[fsd]/shared/ui/icon';
import { PUBLIC_PROJECT_ID } from '@/common/constants';
import { getCardGradientStyles } from '@/utils/cardStyles';

import ConceptFavoriteButton from './ConceptFavoriteButton';
import ConceptHighlight from './ConceptHighlight';
import ConceptWorksWithChips from './ConceptWorksWithChips';

const ConceptDiscoverRow = memo(props => {
  const { kind, item, query, isNew, isSelected, showCategory, sortKey, myRating, isFirst, onSelect } = props;
  const styles = conceptDiscoverRowStyles(isSelected);

  const authors = useMemo(
    () => (item.authors?.length ? item.authors : item.author ? [item.author] : []),
    [item],
  );
  const authorNames = authors.map(author => author.name).join(', ');
  const dateLine = kind.dateLine(item, sortKey);

  const onClick = useCallback(() => onSelect(item), [item, onSelect]);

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
      {...{ [`data-${kind.noun}-id`]: item.id }}
    >
      <EntityIcon
        icon={item.icon_meta}
        entityType={kind.entityType}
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
              text={item.name || 'Untitled'}
              query={query}
            />
          </Typography>
          {showCategory && (
            <Typography
              variant="bodySmall"
              sx={styles.category}
            >
              {item.category}
            </Typography>
          )}
          {isNew && (
            <Chip
              label="New"
              size="small"
              sx={styles.newBadge}
            />
          )}
          <ConceptWorksWithChips works={item.works_with} />
        </Box>
        <Typography
          variant="bodySmall"
          sx={styles.description}
        >
          <ConceptHighlight
            text={item.description || 'No description available.'}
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
        <Box sx={styles.numbers}>{kind.rowNumbers(item, myRating)}</Box>
        <ConceptFavoriteButton
          item={item}
          useFavorite={kind.useFavorite}
          tourId={isFirst ? ELITEA_CATALOG_TOUR_TARGET_IDS.likeButton : undefined}
          testId="concept-discover-fav"
        />
      </Box>
    </Box>
  );
});

ConceptDiscoverRow.displayName = 'ConceptDiscoverRow';

/** @type {MuiSx} */
const conceptDiscoverRowStyles = isSelected => ({
  row: ({ palette }) => ({
    ...getCardGradientStyles(palette),
    display: 'flex',
    alignItems: 'flex-start',
    gap: '1rem',
    padding: '0.875rem 1rem 0.875rem 1.25rem',
    cursor: 'pointer',
    flexShrink: 0,
    outline: 'none',
    // the open item: the team's selected-item ground (the selected row of the tables, background.selectedItem)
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
    backgroundColor: palette.components.tab.background.default,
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

export default ConceptDiscoverRow;
