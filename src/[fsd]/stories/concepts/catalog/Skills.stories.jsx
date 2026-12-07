// Catalog concept: the Skills page of a project (Yours in a personal project, Team in a team project) as the Agents
// page of the concept has it, plus what only skills have; everything else the team's screen as on dev:
// - the card the agents use (ConceptEntityCard): the description in three lines, Published in the author row;
// - the Agents icon with the number of agents that use the skill in the card's top right corner; hover or focus lists
//   them under «Used by»; a skill no agent uses shows nothing. The table has a «Used by» column;
// - the filter panel of the agents: «Created by» (team projects), Folders, Tags with numbers; in a personal project
//   «Used by» last: All, or Not in any agent;
// - the delete dialog of a skill that agents use names them: the table row's ⋯ › Delete and «Delete skill» on the
//   skill page.
// The screen is the app's own (AppLayout on /skills/all) on sample data; the list, its panel and the dialogs are
// swapped in or patched through .storybook/main.js inside these stories only. Which agents use a skill (used_by) and
// the «Not in any agent» filter are not on dev yet: the sample rows carry them (skills.data.js), the issue lists them
// for the backend.
import { Suspense, lazy } from 'react';

import { Box } from '@mui/material';

import '@/[fsd]/app/routes';
import { withStoryApi } from '@/[fsd]/stories/lib/storyApi';
import { waitForQuietPage } from '@/[fsd]/stories/lib/storyPlay.helpers';
import { SearchParams, SkillsTabs, ViewOptions } from '@/common/constants';
import RouteDefinitions from '@/routes';

import { CATALOG_CONCEPT, NOT_IN_AGENTS_PARAM } from './catalog.constants';
import { catalogRoutes } from './catalog.routes';
import { ConceptSwapProvider } from './conceptSwap';
import { TEAM_PROJECT, YOURS_PROJECT, state } from './data';
import { SKILL_IDS } from './skills.data';
import { useConceptPanelWidth } from './swaps/panelWidth.swap';

// Lazy so the routes module loads before the layout
const AppLayout = lazy(() => import('@/[fsd]/app/layout/AppLayout'));

const LIST_PATH = `${RouteDefinitions.Skills}/${SkillsTabs[0]}`;

const path = (params, page = LIST_PATH) => {
  const search = new URLSearchParams(params).toString();
  return `${page}${search ? `?${search}` : ''}`;
};

const screen = (projectId, params = [], page = LIST_PATH) => ({
  decorators: [
    withStoryApi({
      routes: catalogRoutes,
      state: state(projectId),
      // Fills the pane; screenshots and the compare view open it in a window of SCREENSHOT_SIZE
      width: '100vw',
      height: '100vh',
      path: path(params, page),
    }),
  ],
});

const waitFor = async (doc, find) => {
  const started = performance.now();
  while (performance.now() - started < 30000) {
    const found = find();
    if (found) return found;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  return null;
};

// The page loads its list after the app's shell: wait for the first card or table row, then open the filter panel
const openFilters = async ({ canvasElement }) => {
  const doc = canvasElement.ownerDocument;
  const button = await waitFor(doc, () => {
    const filters = doc.querySelector('[data-testid$="-filters-button"]');
    return filters && doc.querySelector('[data-testid="entity-card"], tbody tr') && filters;
  });
  if (button && button.getAttribute('aria-pressed') !== 'true') button.click();
};

// The card of a skill by its name
const cardOf = (doc, name) =>
  [...doc.querySelectorAll('[data-testid="entity-card"]')].find(card => card.textContent.includes(name));

// Hover or focus on the agents' number lists them: the story focuses the one of the first card
const showUsedBy = async context => {
  await openFilters(context);
  // the cards move when the panel opens: the list is placed by its button, so it opens after they stop
  await waitForQuietPage({ readySelector: '[data-testid="concept-used-by"]' });
  const doc = context.canvasElement.ownerDocument;
  const button = await waitFor(doc, () =>
    cardOf(doc, 'design-review')?.querySelector('[data-testid="concept-used-by"]'),
  );
  button?.focus();
};

// The table row's ⋯ › Delete of one skill
const deleteFromRow = skillId => async context => {
  const doc = context.canvasElement.ownerDocument;
  const button = await waitFor(doc, () => doc.getElementById(`${skillId}-skill-action`));
  button?.click();
  const item = await waitFor(doc, () =>
    [...(doc.getElementById(`${skillId}-skill-dots-menu`)?.querySelectorAll('[role="menuitem"]') || [])].find(
      menuItem => menuItem.textContent.trim() === 'Delete',
    ),
  );
  item?.click();
};

// The skill page's ⋯ › Delete skill
const deleteFromPage = async ({ canvasElement }) => {
  const doc = canvasElement.ownerDocument;
  const button = await waitFor(doc, () => doc.querySelector('[data-testid="skill-controls-menu-button"]'));
  button?.click();
  const item = await waitFor(doc, () => doc.querySelector('[data-testid="skill-delete-menu-item"]'));
  item?.click();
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
  title: 'concepts/catalog/3 Skills — Yours and Team',
  // Storybook reads tags statically, so the literal; see SCREENSHOT_TAG
  tags: ['screenshot'],
  parameters: { layout: 'fullscreen' },
  render: () => <ConceptScreen />,
  play: openFilters,
};

const TABLE = [[SearchParams.View, ViewOptions.Table]];

export const Yours = { ...screen(YOURS_PROJECT), name: 'Yours — cards' };

export const YoursNotInAgents = {
  ...screen(YOURS_PROJECT, [[NOT_IN_AGENTS_PARAM, 'true']]),
  name: 'Yours — not in any agent',
};

export const YoursTable = { ...screen(YOURS_PROJECT, TABLE), name: 'Yours — table' };

export const Team = { ...screen(TEAM_PROJECT), name: 'Team — cards' };

export const TeamTable = { ...screen(TEAM_PROJECT, TABLE), name: 'Team — table' };

export const UsedByList = {
  ...screen(YOURS_PROJECT),
  name: 'Used by — the agents of a skill',
  play: showUsedBy,
};

export const DeleteUsedByOne = {
  ...screen(YOURS_PROJECT, TABLE),
  name: 'Delete — used by one agent',
  play: deleteFromRow(SKILL_IDS.usedByOne),
};

export const DeleteUsedByMany = {
  ...screen(YOURS_PROJECT, TABLE),
  name: 'Delete — used by seven agents',
  play: deleteFromRow(SKILL_IDS.usedBySeven),
};

export const DeleteUnused = {
  ...screen(YOURS_PROJECT, TABLE),
  name: 'Delete — used by no agent',
  play: deleteFromRow(SKILL_IDS.unused),
};

export const DeleteFromSkillPage = {
  ...screen(YOURS_PROJECT, [], `${LIST_PATH}/${SKILL_IDS.usedByThree}`),
  name: 'Delete — from the skill page',
  play: deleteFromPage,
};
