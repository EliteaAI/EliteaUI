// Switch for the catalog body of the Discover tabs (re-exported by shared/ui/category in Storybook, see
// .storybook/main.js): the team's CatalogBody, and in the catalog concept the same body with its rail as the Yours
// filter panel — on the page's ground, with no vertical line before it. The rail keeps its width (16rem), which the
// concept's Yours panel takes too.
import { memo } from 'react';

import { Box } from '@mui/material';

import TeamCatalogBody from '@/[fsd]/shared/ui/category/CatalogBody';

import { useConceptSwap } from '../conceptSwap';

const CatalogBodySwap = memo(props => {
  const { catalog } = useConceptSwap();
  if (!catalog) return <TeamCatalogBody {...props} />;
  return (
    <Box sx={styles.concept}>
      <TeamCatalogBody {...props} />
    </Box>
  );
});

CatalogBodySwap.displayName = 'CatalogBodySwap';

/** @type {MuiSx} */
const styles = {
  // display: contents keeps the team's layout as is; the rules reach into CatalogBody's row (left column, divider, rail)
  concept: {
    display: 'contents',
    '& > .MuiBox-root > .MuiDivider-vertical': { display: 'none' },
    '& > .MuiBox-root > .MuiBox-root:last-of-type': { background: 'transparent' },
  },
};

export default CatalogBodySwap;
