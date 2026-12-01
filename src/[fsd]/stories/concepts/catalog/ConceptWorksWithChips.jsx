// The services an agent works with (Jira, Confluence…), as small labels in the Discover row. Not on dev yet: the backend
// keeps them in the latest version's tools (version_details.tools), the list row does not carry them (the issue's
// «backend» list).
import { memo } from 'react';

import { Chip } from '@mui/material';

const ConceptWorksWithChips = memo(props => {
  const { works = [] } = props;
  const styles = conceptWorksWithChipsStyles();

  return works.map(name => (
    <Chip
      key={name}
      label={name}
      size="small"
      sx={styles.chip}
      data-testid="concept-discover-works-chip"
    />
  ));
});

ConceptWorksWithChips.displayName = 'ConceptWorksWithChips';

// The tag chip of the team's import wizard card (IWModalEntityCard.jsx › tagChip), as is
/** @type {MuiSx} */
const conceptWorksWithChipsStyles = () => ({
  chip: ({ palette }) => ({
    backgroundColor: palette.components.styledChip.background.disabled,
    color: palette.text.secondary,
    height: '1.5rem',
    margin: '0 !important',
    '& .MuiChip-label': {
      fontSize: '.75rem',
      padding: '0 .5rem',
    },
  }),
});

export default ConceptWorksWithChips;
