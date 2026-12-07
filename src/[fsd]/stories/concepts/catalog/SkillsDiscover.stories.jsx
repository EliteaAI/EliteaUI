// Catalog concept: Skills · Discover built from the agents' Discover (stories «2 Agents — Discover»), the same list,
// filter column and side card, with only what the prototype decided for skills; everything else the team's screen as
// on dev:
// - one list of rows: icon, name, category, «New», two lines of description, «Author · added <date>»; on the right the
//   agents of yours that have the skill («In your agents», hover or focus lists them) left of the rating, under them
//   the bookmark; sort Top rated (first), Favorites first, Newest; «Popular tasks»; «N skills»; «Clear all» with two or
//   more conditions; the filter column with Categories only (skills have no «Works with»);
// - a click on a row opens the skill's side card: rating and bookmark, ⋯ Export / Copy to my project / Share / Run
//   History, the name and the description, Run (main, first) and Add to Agent (outlined, one width; opens the team's
//   «Add a skill to your agent(s)» dialog), «Already in your agents», Similar skills, Instructions and Versions as
//   folds, as on the agents' card (no version select by Run).
// The screen is the app's own (AppLayout on /skills/discover) in the personal project, on the approved prototype's six
// public skills; the tab is swapped in through .storybook/main.js (CONCEPT_SWAPS) inside these stories only. Ratings,
// the tasks and «In your agents» are not on dev yet: the sample rows carry them (discover.skills.js), the issue lists
// them for the backend.
import { Suspense, lazy } from 'react';

import { Box } from '@mui/material';

import '@/[fsd]/app/routes';
import { withStoryApi } from '@/[fsd]/stories/lib/storyApi';
import { waitForQuietPage } from '@/[fsd]/stories/lib/storyPlay.helpers';
import RouteDefinitions from '@/routes';

import { CATALOG_CONCEPT } from './catalog.constants';
import { catalogRoutes } from './catalog.routes';
import { ConceptSwapProvider } from './conceptSwap';
import { YOURS_PROJECT, state } from './data';
import { SORT_KEYS } from './discover.helpers';
import { CATALOG_SKILL_IDS } from './skills.data';
import { useConceptPanelWidth } from './swaps/panelWidth.swap';

// Lazy so the routes module loads before the layout
const AppLayout = lazy(() => import('@/[fsd]/app/layout/AppLayout'));

const screen = (discover = {}, extra = {}) => ({
  decorators: [
    withStoryApi({
      routes: catalogRoutes,
      state: state(YOURS_PROJECT),
      // Fills the pane; screenshots and the compare view open it in a window of SCREENSHOT_SIZE
      width: '100vw',
      height: '100vh',
      path: RouteDefinitions.SkillsDiscover,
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
    // a row, not «No skills found»: the empty state also shows while the list is still loading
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

// The side card asks for the skill's details when it opens: wait for Run, which waits for them
const afterCardOpens = async context => {
  await openFilters(context);
  await waitForQuietPage({ readySelector: '[data-testid="catalog-skill-modal-run-button"]:not([disabled])' });
};

const clickAfterOpen = (selector, readySelector) => async context => {
  await afterCardOpens(context);
  const target = context.canvasElement.ownerDocument.querySelector(selector);
  // MUI selects open on mousedown, buttons on click
  target?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  target?.click();
  await waitForQuietPage(readySelector ? { readySelector } : undefined);
};

// The filter panel of Yours and Team as wide as Discover's, as in their own stories
const ConceptScreen = ({ discover }) => {
  useConceptPanelWidth();
  return (
    <ConceptSwapProvider value={{ ...CATALOG_CONCEPT, skillsDiscover: discover }}>
      <Box sx={{ width: '100%', height: '100%' }}>
        <Suspense>
          <AppLayout />
        </Suspense>
      </Box>
    </ConceptSwapProvider>
  );
};

export default {
  title: 'concepts/catalog/4 Skills — Discover',
  // Storybook reads tags statically, so the literal; see SCREENSHOT_TAG
  tags: ['screenshot'],
  parameters: { layout: 'fullscreen' },
  render: args => <ConceptScreen {...args} />,
  play: openFilters,
};

export const List = { ...screen(), name: 'List — top rated, filters open' };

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

export const Newest = { ...screen({ initialSort: SORT_KEYS.newest }), name: 'List — newest' };

export const InYourAgents = {
  ...screen(),
  name: 'List — «In your agents» on hover or focus',
  play: async context => {
    await openFilters(context);
    context.canvasElement.ownerDocument.querySelector('[data-testid="concept-used-by"]')?.focus();
    await waitForQuietPage({ readySelector: '[data-testid="concept-used-by-list"]' });
  },
};

export const TaskChip = {
  ...screen({ initialTask: 'Make a presentation' }),
  name: 'List — a popular task on',
};

export const ClearAll = {
  ...screen({ initialCategories: ['Quality Assurance', 'Project Management'] }),
  name: 'List — two categories, «Clear all»',
};

export const SearchHit = {
  ...screen(),
  name: 'List — search finds skills',
  play: typeSearch('presentation'),
};

export const SearchEmpty = { ...screen(), name: 'List — search finds nothing', play: typeSearch('zzzz') };

export const Card = {
  ...screen({ initialSkillId: CATALOG_SKILL_IDS.bugReport }),
  name: 'Side card — two versions, already in one of your agents',
  play: afterCardOpens,
};

export const CardVersions = {
  ...screen({ initialSkillId: CATALOG_SKILL_IDS.bugReport }),
  name: 'Side card — Versions open',
  play: clickAfterOpen('[data-testid="concept-discover-fold-versions"]'),
};

export const CardAddToAgent = {
  ...screen({ initialSkillId: CATALOG_SKILL_IDS.bugReport }),
  name: 'Side card — Add to Agent opens the team’s dialog',
  play: clickAfterOpen('[data-testid="concept-discover-add-to-agent"]', '[role="dialog"]'),
};

export const CardMenu = {
  ...screen({ initialSkillId: CATALOG_SKILL_IDS.brander }),
  name: 'Side card — ⋯ Export, Copy to my project, Share, Run History',
  play: clickAfterOpen('[data-testid="skill-hub-modal-menu-button"]', '[role="menu"]'),
};

export const CardInstructions = {
  ...screen({ initialSkillId: CATALOG_SKILL_IDS.brander }),
  name: 'Side card — one version, Instructions open',
  play: clickAfterOpen('[data-testid="concept-discover-fold-instructions"]'),
};

export const CardRating = {
  ...screen({ initialSkillId: CATALOG_SKILL_IDS.performanceReview }),
  name: 'Side card — no ratings yet, the rating popover',
  play: clickAfterOpen(
    '[data-testid="concept-discover-rate-button"]',
    '[data-testid="concept-discover-rate-popover"]',
  ),
};
