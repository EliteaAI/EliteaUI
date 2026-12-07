// Catalog concept: Agents · Discover as the concept has it, everything else the team's screen as on dev:
// - one list of rows instead of sections: icon, name, category, «New», the services it works with, two lines of
//   description, author, version and date, rating, runs, a bookmark for favorites; «Sort by:» Most used, Favorites first,
//   Top rated, Recently updated, Newest; pinned agents first; «Popular tasks» over the list; «N agents»; «Clear all»
//   with two or more conditions;
// - the filter column, open on entry: Categories with «All» and numbers, several at once; Works with;
// - a click on a row opens the agent's side card next to the list: rating and bookmark, ⋯ Export / Share, the model,
//   the greeting, Start Chat, Copy to my project, Works with, the agents it calls, chat starters, similar agents,
//   Instructions and Versions.
// The screen is the app's own (AppLayout on /agents/discover) on sample data; the tab is swapped in through
// .storybook/main.js (CONCEPT_SWAPS) inside these stories only. Ratings, the latest version in the row, the tasks and
// works-with are not on dev yet: the sample rows carry them (discover.data.js), the issue lists them for the backend.
import { Suspense, lazy } from 'react';

import { Box } from '@mui/material';

import '@/[fsd]/app/routes';
import { withStoryApi } from '@/[fsd]/stories/lib/storyApi';
import { waitForQuietPage } from '@/[fsd]/stories/lib/storyPlay.helpers';
import RouteDefinitions from '@/routes';

import { CATALOG_CONCEPT } from './catalog.constants';
import { catalogRoutes } from './catalog.routes';
import { ConceptSwapProvider } from './conceptSwap';
import { TEAM_PROJECT, state } from './data';
import { AGENT_IDS } from './discover.data';
import { SORT_KEYS } from './discover.helpers';
import { useConceptPanelWidth } from './swaps/panelWidth.swap';

// Lazy so the routes module loads before the layout
const AppLayout = lazy(() => import('@/[fsd]/app/layout/AppLayout'));

const screen = (discover = {}, extra = {}) => ({
  decorators: [
    withStoryApi({
      routes: catalogRoutes,
      state: state(TEAM_PROJECT),
      // Fills the pane; screenshots and the compare view open it in a window of SCREENSHOT_SIZE
      width: '100vw',
      height: '100vh',
      path: RouteDefinitions.AgentsDiscover,
    }),
  ],
  args: { discover },
  ...extra,
});

// The page loads its list after the app's shell: wait for the first row, then open the filter column, as it is on entry
const openFilters = async ({ canvasElement }) => {
  const doc = canvasElement.ownerDocument;
  const started = performance.now();
  while (performance.now() - started < 30000) {
    const button = doc.querySelector('[data-testid$="-filters-button"]');
    // a row, not «No agents found»: the empty state also shows while the list is still loading
    const listed = doc.querySelector('[data-testid="concept-discover-row"]');
    if (button && listed) {
      if (button.getAttribute('aria-pressed') !== 'true') button.click();
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
};

const typeSearch = text => async context => {
  await openFilters(context);
  const input = context.canvasElement.ownerDocument.querySelector(
    'input[data-testid="catalog-search-input"]',
  );
  if (!input) return;
  const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setValue.call(input, text);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await waitForQuietPage({ readySelector: '[data-testid="concept-discover-count"]' });
};

const clickAfterOpen = selector => async context => {
  await openFilters(context);
  await waitForQuietPage({ readySelector: '[data-testid="concept-discover-panel"]' });
  context.canvasElement.ownerDocument.querySelector(selector)?.click();
  await waitForQuietPage();
};

// The filter panel of Yours and Team as wide as Discover's, as in their own stories
const ConceptScreen = ({ discover }) => {
  useConceptPanelWidth();
  return (
    <ConceptSwapProvider value={{ ...CATALOG_CONCEPT, agentsDiscover: discover }}>
      <Box sx={{ width: '100%', height: '100%' }}>
        <Suspense>
          <AppLayout />
        </Suspense>
      </Box>
    </ConceptSwapProvider>
  );
};

export default {
  title: 'concepts/catalog/2 Agents — Discover',
  // Storybook reads tags statically, so the literal; see SCREENSHOT_TAG
  tags: ['screenshot'],
  parameters: { layout: 'fullscreen' },
  render: args => <ConceptScreen {...args} />,
  play: openFilters,
};

export const List = { ...screen(), name: 'List — most used, filters open' };

export const SortMenu = {
  ...screen(),
  name: 'List — sort menu open',
  play: async context => {
    await openFilters(context);
    context.canvasElement.ownerDocument
      .querySelector('[data-testid="concept-discover-sort-combobox"]')
      ?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await waitForQuietPage({ readySelector: '[role="listbox"]' });
  },
};

export const TopRated = { ...screen({ initialSort: SORT_KEYS.rated }), name: 'List — top rated' };

export const Newest = {
  ...screen({ initialSort: SORT_KEYS.newest }),
  name: 'List — newest («added <date>»)',
};

export const FiltersClosed = {
  ...screen({ initialCategories: ['Quality Assurance'] }),
  name: 'List — filter column closed, one category kept',
  play: async ({ canvasElement }) => {
    await openFilters({ canvasElement });
    canvasElement.ownerDocument.querySelector('[data-testid$="-filters-button"]')?.click();
  },
};

export const TaskChip = {
  ...screen({ initialTask: 'Write test cases' }),
  name: 'List — a popular task on',
};

export const ClearAll = {
  ...screen({ initialCategories: ['Quality Assurance', 'Development'], initialWorks: ['Jira'] }),
  name: 'List — two categories and a service, «Clear all»',
};

export const SearchHit = { ...screen(), name: 'List — search finds agents', play: typeSearch('review') };

export const SearchEmpty = { ...screen(), name: 'List — search finds nothing', play: typeSearch('zzzz') };

export const Card = {
  ...screen({ initialAgentId: AGENT_IDS.architect }),
  name: 'Side card — greeting, works with, calls another agent',
};

export const CardNoGreeting = {
  ...screen({ initialAgentId: AGENT_IDS.codeReview }),
  name: 'Side card — no greeting: the description',
};

export const CardGreetingOpen = {
  ...screen({ initialAgentId: AGENT_IDS.presentation }),
  name: 'Side card — long greeting opened',
  play: clickAfterOpen('[data-testid="concept-discover-welcome-toggle"]'),
};

export const CardFolds = {
  ...screen({ initialAgentId: AGENT_IDS.testCasesCreator }),
  name: 'Side card — Instructions and Versions open',
  play: async context => {
    await clickAfterOpen('[data-testid="concept-discover-fold-instructions"]')(context);
    context.canvasElement.ownerDocument
      .querySelector('[data-testid="concept-discover-fold-versions"]')
      ?.click();
    await waitForQuietPage();
  },
};

export const CardRating = {
  ...screen({ initialAgentId: AGENT_IDS.architect, initialRating: { [AGENT_IDS.architect]: 4 } }),
  name: 'Side card — rating popover, my vote 4',
  play: clickAfterOpen('[data-testid="concept-discover-rate-button"]'),
};

export const CardTasksMore = {
  ...screen({ initialAgentId: AGENT_IDS.architect }),
  name: 'Side card — the tasks that did not fit, under «+N more»',
  play: clickAfterOpen('[data-testid="concept-discover-tasks-more"]'),
};

export const CardMenu = {
  ...screen({ initialAgentId: AGENT_IDS.architect }),
  name: 'Side card — ⋯ Export and Share',
  play: clickAfterOpen('[data-testid="agent-hub-modal-menu-button"]'),
};
