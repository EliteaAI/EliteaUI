import { memo } from 'react';

import { Box } from '@mui/material';

// Colours as Usage's UsageDeltaChip: a rise of spend is a warning, a fall is success; bad is a rise of errors
const TONES = {
  up: palette => palette.warning.main,
  down: palette => palette.success.main,
  bad: palette => palette.text.errorStrong,
  good: palette => palette.info?.main || palette.primary.main,
  new: palette => palette.info?.main || palette.primary.main,
  flat: palette => palette.text.metrics || palette.text.disabled,
};

const ConceptDelta = memo(props => {
  const { delta, arrow = true } = props;

  if (!delta) return null;

  const styles = conceptDeltaStyles(delta.tone);

  return (
    <>
      <Box
        component="span"
        sx={styles.root}
      >
        {arrow && delta.arrow}
        {delta.text}
      </Box>
      {delta.rest}
    </>
  );
});

ConceptDelta.displayName = 'ConceptDelta';

/** @type {MuiSx} */
const conceptDeltaStyles = tone => ({
  // Only a change in colour is bold; «none in the previous 30 days» is a plain grey note, as «vs $0.36» beside it
  root: ({ palette }) => ({
    color: TONES[tone](palette),
    fontWeight: tone === 'flat' ? 'inherit' : 600,
    whiteSpace: 'nowrap',
  }),
});

export default ConceptDelta;
