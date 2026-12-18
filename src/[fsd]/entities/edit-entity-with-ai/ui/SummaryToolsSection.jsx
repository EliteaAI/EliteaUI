import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import ToolItemCard from './ToolItemCard';

/**
 * "Tools & Skills" list of the Summary step: every kind in ONE list. With no items it shows `emptyText`,
 * or nothing when no `emptyText` is given.
 */
const SummaryToolsSection = memo(props => {
  // renderItem (optional): draws one item, for a host that shows more than the plain card (e.g. its validation error)
  const { items, getKey = item => item.id, emptyText = '', renderItem } = props;

  const styles = summaryToolsSectionStyles();

  if (!items.length && !emptyText) return null;

  return (
    <Box sx={styles.section}>
      <Typography sx={styles.sectionLabel}>Tools & Skills:</Typography>
      {items.length > 0 ? (
        <Box sx={styles.toolsList}>
          {items.map(item => (
            <Box
              key={getKey(item)}
              sx={styles.entry}
            >
              {renderItem ? (
                renderItem(item)
              ) : (
                <ToolItemCard
                  item={item}
                  entityType={item.entityType}
                />
              )}
            </Box>
          ))}
        </Box>
      ) : (
        <Typography sx={styles.emptyText}>{emptyText}</Typography>
      )}
    </Box>
  );
});

SummaryToolsSection.displayName = 'SummaryToolsSection';

/** @type {MuiSx} */
const summaryToolsSectionStyles = () => ({
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    paddingTop: '0.5rem',
  },
  sectionLabel: {
    fontSize: '0.75rem',
    fontWeight: 500,
    lineHeight: '1rem',
    letterSpacing: '0.045rem',
    textTransform: 'uppercase',
    color: 'text.primary',
  },
  toolsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  // A block of its own: a card with a warning under it must not be squeezed by the column of the list
  entry: {
    display: 'block',
    flexShrink: 0,
  },
  emptyText: {
    fontSize: '0.75rem',
    color: 'text.primary',
    fontStyle: 'italic',
  },
});

export default SummaryToolsSection;
