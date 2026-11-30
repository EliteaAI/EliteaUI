// Switch for the width of the list pages' right panel (imported as '@/common/constants' by CardList, RightPanel,
// DataCards, DataTable and EmptyListBox in Storybook, see .storybook/main.js): the team's 328 px everywhere; in the
// catalog concept the filter panel is as wide as the Discover tab's rail (CategoryRail, 16rem = 256 px), and the
// cards or the table take the freed width. Those components read the values while they render, so the exports below
// are live: the concept story sets them before its screen renders and puts the team's back when it unmounts.
import { useEffect } from 'react';

import * as team from '@/common/constants';

export * from '@/common/constants';

export const CONCEPT_PANEL_WIDTH = 256;

export let RIGHT_PANEL_WIDTH = team.RIGHT_PANEL_WIDTH;
export let RIGHT_PANEL_WIDTH_OF_CARD_LIST_PAGE = team.RIGHT_PANEL_WIDTH_OF_CARD_LIST_PAGE;
export let CARD_LIST_WIDTH = team.CARD_LIST_WIDTH;

const setPanelWidth = width => {
  RIGHT_PANEL_WIDTH = width ?? team.RIGHT_PANEL_WIDTH;
  RIGHT_PANEL_WIDTH_OF_CARD_LIST_PAGE = width ?? team.RIGHT_PANEL_WIDTH_OF_CARD_LIST_PAGE;
  CARD_LIST_WIDTH = width ? `calc(100% - ${width}px)` : team.CARD_LIST_WIDTH;
};

// Called in the concept story's render: set at once, so the first frame already has the narrow panel
export const useConceptPanelWidth = () => {
  setPanelWidth(CONCEPT_PANEL_WIDTH);
  useEffect(() => () => setPanelWidth(), []);
};
