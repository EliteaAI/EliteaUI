// The searched words in a row's name and description, as the team's HighlightQuery marks them in the project lists
// (src/components/HighlightQuery.jsx); the Discover search keeps its words in the page, not in the search slice.
import { memo } from 'react';

import { Box } from '@mui/material';

import { splitStringByKeyword } from '@/common/utils';

const ConceptHighlight = memo(props => {
  const { text = '', query = '' } = props;
  const styles = conceptHighlightStyles();

  return splitStringByKeyword(text, query.trim()).map((part, index) =>
    part.highlight ? (
      <Box
        key={index}
        component="span"
        sx={styles.mark}
      >
        {part.text}
      </Box>
    ) : (
      part.text
    ),
  );
});

ConceptHighlight.displayName = 'ConceptHighlight';

/** @type {MuiSx} */
const conceptHighlightStyles = () => ({
  mark: ({ palette }) => ({
    backgroundColor: palette.components.highlightQuery.background,
    mixBlendMode: palette.mode === 'dark' ? 'lighten' : 'darken',
    color: palette.text.secondary,
  }),
});

export default ConceptHighlight;
