// Catalog concept: the Agents page of a project (Yours in a personal project, Team in a team project) with the
// two changes of the approved prototype, everything else the team's screen as on dev:
// - every card carries the agent's description (three lines; «No description.» when there is none); Published sits in
//   the author row and Forked leaves the card (the agent's page shows it): the card the skills use (ConceptEntityCard);
// - the filter panel on the right: «Created by» (team projects), the team's Folders, Tags as check boxes with the
//   number of agents.
// The screen is the app's own (AppLayout on /agents) on sample data; the list and its panel are swapped in through
// .storybook/main.js (CONCEPT_SWAPS) inside these stories only. Each story opens the filter panel, as the funnel
// button at the end of the search field does.
import { Suspense, lazy } from 'react';

import { Box } from '@mui/material';

import '@/[fsd]/app/routes';
import { withStoryApi } from '@/[fsd]/stories/lib/storyApi';
import { SearchParams, URL_PARAMS_KEY_TAGS, ViewOptions } from '@/common/constants';
import RouteDefinitions from '@/routes';

import { CATALOG_CONCEPT } from './catalog.constants';
import { catalogRoutes } from './catalog.routes';
import { ConceptSwapProvider } from './conceptSwap';
import { ANNA_ID, TEAM_PROJECT, YOURS_PROJECT, state } from './data';
import { useConceptPanelWidth } from './swaps/panelWidth.swap';

// Lazy so the routes module loads before the layout
const AppLayout = lazy(() => import('@/[fsd]/app/layout/AppLayout'));

const path = params => {
  const search = new URLSearchParams(params).toString();
  return `${RouteDefinitions.Applications}${search ? `?${search}` : ''}`;
};

const screen = (projectId, params = []) => ({
  decorators: [
    withStoryApi({
      routes: catalogRoutes,
      state: state(projectId),
      // Fills the pane; screenshots and the compare view open it in a window of SCREENSHOT_SIZE
      width: '100vw',
      height: '100vh',
      path: path(params),
    }),
  ],
});

// The page loads its list after the app's shell: wait for the first card or table row, then open the filter panel
const openFilters = async ({ canvasElement }) => {
  const doc = canvasElement.ownerDocument;
  const started = performance.now();
  while (performance.now() - started < 30000) {
    const button = doc.querySelector('[data-testid$="-filters-button"]');
    const listed = doc.querySelector('[data-testid="entity-card"], tbody tr');
    if (button && listed) {
      if (button.getAttribute('aria-pressed') !== 'true') button.click();
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
};

// The filter panel as wide as the Discover tab's rail (swaps/panelWidth.swap.js), for as long as the story is open
const ConceptScreen = () => {
  useConceptPanelWidth();
  return (
    <ConceptSwapProvider value={CATALOG_CONCEPT}>
      <Box sx={{ width: '100%', height: '100%' }}>
        <Suspense>
          <AppLayout />
        </Suspense>
      </Box>
    </ConceptSwapProvider>
  );
};

export default {
  title: 'concepts/catalog/1 Agents — Yours and Team',
  // Storybook reads tags statically, so the literal; see SCREENSHOT_TAG
  tags: ['screenshot'],
  parameters: { layout: 'fullscreen' },
  render: () => <ConceptScreen />,
  play: openFilters,
};

const TABLE = [[SearchParams.View, ViewOptions.Table]];

export const Yours = { ...screen(YOURS_PROJECT), name: 'Yours — cards' };

export const YoursTable = { ...screen(YOURS_PROJECT, TABLE), name: 'Yours — table' };

export const Team = { ...screen(TEAM_PROJECT), name: 'Team — cards' };

export const TeamTable = { ...screen(TEAM_PROJECT, TABLE), name: 'Team — table' };

// «Created by» one author and a tag: the list narrows to that author's agents with the tag
export const TeamFiltered = {
  ...screen(TEAM_PROJECT, [
    [SearchParams.AuthorId, String(ANNA_ID)],
    [URL_PARAMS_KEY_TAGS, 'support'],
  ]),
  name: 'Team — filtered by author and tag',
};
