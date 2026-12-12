// Analytics concept: Settings › Analytics with Overview, Costs, and six list pages from the clickable prototype. The screen
// is the app's own (AppLayout on /settings/analytics) on sample data; the page is swapped in through .storybook/main.js
// (CONCEPT_SWAPS) inside these stories only. Everything is clickable: tabs, period, comparison, switches, «Show all».
import { Suspense, lazy } from 'react';

import { Box } from '@mui/material';

import '@/[fsd]/app/routes';
import { STATE } from '@/[fsd]/stories/lib/sampleApp.data';
import { withStoryApi } from '@/[fsd]/stories/lib/storyApi';

import { SAMPLE_NOW, analyticsRoutes } from './analytics.routes';
import { ConceptSwapProvider } from './conceptSwap';

// Lazy so the routes module loads before the layout
const AppLayout = lazy(() => import('@/[fsd]/app/layout/AppLayout'));

const screen = (tab, start = {}, query = '') => {
  const analytics = { now: SAMPLE_NOW, ...start };
  return {
    decorators: [
      withStoryApi({
        routes: analyticsRoutes,
        state: STATE,
        width: '100vw',
        height: '100vh',
        path: `/settings/analytics?tab=${tab}&range=30${query}`,
      }),
    ],
    render: () => (
      <ConceptSwapProvider value={{ analytics }}>
        <Box sx={{ width: '100%' }}>
          <Suspense>
            <AppLayout />
          </Suspense>
        </Box>
      </ConceptSwapProvider>
    ),
  };
};

export default {
  title: 'concepts/analytics/Analytics',
  // baselines in light and dark next to this file (npm run storybook:shots); Storybook reads tags statically
  tags: ['screenshot'],
  parameters: { layout: 'fullscreen' },
};

export const Overview = screen('overview');

export const Costs = screen('costs');

export const CostsInTokens = screen('costs', { initialUnit: 'tokens' });

export const Agents = screen('agents');

export const Skills = screen('skills');

export const Tools = screen('tools');

export const Chats = screen('chats');

export const Users = screen('people');

export const Health = screen('health');

// Cards behind a row (level 2)
export const AgentCard = screen('agents', {}, '&id=562');

export const AgentCardActivation = screen('agents', {}, '&id=990');

export const AgentRunOpen = screen('agents', {}, '&id=562&run=7b935b02-4430-5ea3-aeb8-6c48d41e2af2');

export const ChatCard = screen('chats', {}, '&id=b760f1d4-67a9-444f-b5fb-7f3f7fe22d4a');

export const SkillCard = screen('skills', {}, '&id=406-119');

export const ToolCard = screen('tools', {}, '&id=index_data');

export const UserCard = screen('people', {}, '&id=25');

// The page of one run (Open run in a run box)
const RUN = '&id=562&run=7b935b02-4430-5ea3-aeb8-6c48d41e2af2&page=run';

export const RunCosts = screen('agents', {}, RUN);

export const RunTools = screen('agents', {}, `${RUN}&rtab=tools`);

export const RunHealth = screen('agents', {}, `${RUN}&rtab=health`);

export const RunComplexity = screen('agents', {}, `${RUN}&rtab=complexity`);
