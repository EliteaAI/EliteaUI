// One of the side card's «Similar agents» or «Similar skills»: icon, name, one line of description and the kind's last
// line (agents: category and runs; skills: category and rating); a click opens it in the same card.
import { memo, useCallback } from 'react';

import { Box, Typography } from '@mui/material';

import { EntityIcon } from '@/[fsd]/shared/ui/icon';
import { PUBLIC_PROJECT_ID } from '@/common/constants';

const ConceptSimilarItem = memo(props => {
  const { item, entityType, line, onSelect } = props;
  const styles = conceptSimilarItemStyles();
  const onClick = useCallback(() => onSelect(item), [item, onSelect]);

  return (
    <Box
      role="button"
      tabIndex={0}
      sx={styles.item}
      onClick={onClick}
      onKeyDown={event => event.key === 'Enter' && onClick()}
      data-testid="concept-discover-similar"
    >
      <EntityIcon
        icon={item.icon_meta}
        entityType={entityType}
        projectId={PUBLIC_PROJECT_ID}
        editable={false}
      />
      <Box sx={styles.text}>
        <Typography
          variant="labelMedium"
          sx={styles.name}
        >
          {item.name}
        </Typography>
        <Typography
          variant="bodySmall"
          sx={styles.line}
        >
          {item.description}
        </Typography>
        <Typography
          component={typeof line === 'string' ? undefined : 'div'}
          variant="bodySmall"
          sx={[styles.line, typeof line !== 'string' && styles.lastLine]}
        >
          {line}
        </Typography>
      </Box>
    </Box>
  );
});

ConceptSimilarItem.displayName = 'ConceptSimilarItem';

/** @type {MuiSx} */
const conceptSimilarItemStyles = () => ({
  item: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.625rem 0.75rem',
    borderRadius: '0.625rem',
    border: `0.0625rem solid ${palette.border.lines}`,
    cursor: 'pointer',
    '&:hover': { borderColor: palette.border.hover },
  }),
  text: {
    flex: 1,
    minWidth: 0,
  },
  name: ({ palette }) => ({
    display: 'block',
    color: palette.text.secondary,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }),
  line: ({ palette }) => ({
    display: 'block',
    color: palette.text.primary,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }),
  // a skill's line holds the rating («★ 4.5»), so it lays its parts out in a row
  lastLine: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
  },
});

export default ConceptSimilarItem;
