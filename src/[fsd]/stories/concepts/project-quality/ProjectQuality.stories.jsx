// Project Quality concept: one Settings page «Project Quality» with the tabs Overview · Monitoring · Complexity ·
// Discoverability in place of the three Settings items. The screen is the app's own (AppLayout on /settings/monitoring)
// on the answers of dev project 406; the page is swapped in through .storybook/main.js (CONCEPT_SWAPS) and the Settings
// menu patched (CONCEPT_PATCHES) inside these stories only. Everything is clickable: tabs, filters, chips, pages,
// the row menu and its dialogs, Auto-discovery, export.
import { Suspense, lazy } from 'react';

import { Box } from '@mui/material';

import '@/[fsd]/app/routes';
import { ToastComponent } from '@/[fsd]/shared/ui';
import { STATE } from '@/[fsd]/stories/lib/sampleApp.data';
import { withStoryApi } from '@/[fsd]/stories/lib/storyApi';

import { QualitySwapProvider } from './conceptSwap';
import { projectQualityRoutes, projectQualityViewerRoutes } from './projectQuality.routes';

// Lazy so the routes module loads before the layout
const AppLayout = lazy(() => import('@/[fsd]/app/layout/AppLayout'));

// Project 406 «Bugs & Features» of dev, as the samples
const QUALITY_STATE = {
  ...STATE,
  settings: { ...STATE.settings, project: { id: 406, name: 'Bugs & Features' } },
};

const screen = (query = '', routes = projectQualityRoutes) => ({
  decorators: [
    withStoryApi({
      routes,
      state: QUALITY_STATE,
      width: '100vw',
      height: '100vh',
      path: `/settings/monitoring${query ? `?${query}` : ''}`,
    }),
  ],
  render: () => (
    <QualitySwapProvider value={{ quality: true }}>
      <Box sx={{ width: '100%' }}>
        <Suspense>
          <AppLayout />
        </Suspense>
        {/* the app's root draws the toasts (app/root.jsx); Storybook's preview only keeps their state, so Run now,
            Run all and Refresh said nothing here */}
        <ToastComponent />
      </Box>
    </QualitySwapProvider>
  ),
});

export default {
  title: 'concepts/project-quality/ProjectQuality',
  // baselines in light and dark next to this file (npm run storybook:shots); Storybook reads tags statically
  tags: ['screenshot'],
  parameters: { layout: 'fullscreen' },
};

export const Overview = screen();

export const Monitoring = screen('tab=monitoring');

// «Score below 50» picked, as from the Overview row «Chats get weak answers»
export const MonitoringScoreBelow50 = screen('tab=monitoring&need=failed');

export const Complexity = screen('tab=complexity');

export const Discoverability = screen('tab=discoverability');

// «Rework pipeline descriptions» picked
export const DiscoverabilityReworkPipelines = screen('tab=discoverability&need=pipeline');

// A project member without the settings rights: no Monitoring actions, the switches read-only by their permissions
export const Viewer = screen('tab=monitoring', projectQualityViewerRoutes);
