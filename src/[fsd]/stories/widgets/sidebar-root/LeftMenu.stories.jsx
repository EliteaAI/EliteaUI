import { Suspense, lazy } from 'react';

import { userEvent, within } from 'storybook/test';

import { Box } from '@mui/material';

import '@/[fsd]/app/routes';
import { ROUTES, STATE } from '@/[fsd]/stories/lib/sampleApp.data';
import { SCREENSHOT_MODES } from '@/[fsd]/stories/lib/screenshot.constants';
import { withStoryApi } from '@/[fsd]/stories/lib/storyApi';
import { waitForQuietPage } from '@/[fsd]/stories/lib/storyPlay.helpers';

// Lazy so the routes module loads before the layout
const AppLayout = lazy(() => import('@/[fsd]/app/layout/AppLayout'));

const screen = ({ collapsed = false, path = '/chat?create=1' } = {}) =>
  withStoryApi({
    routes: ROUTES,
    state: { ...STATE, settings: { ...STATE.settings, sideBarCollapsed: collapsed } },
    // Fills the pane; screenshots and the compare view open it in a window of SCREENSHOT_SIZE
    width: '100vw',
    height: '100vh',
    path,
  });

// The chats list opens Today only after its sample answer, with a Collapse animation, and the page on the right loads
// after the menu: the story is done once Today has opened and the page is quiet, so a shot never catches it halfway
const TODAY_OPEN = '[data-testid="chat-conversation-group-header-today"] .MuiCollapse-entered';
// The collapsed menu shows no chats list: the chat input on the right is the last thing to come
const CHAT_INPUT = '[data-testid="chat-message-input"]';

const isCompareFrame = globals => globals.screenshot && globals.screenshot !== SCREENSHOT_MODES.live;

const waitForMenu =
  collapsed =>
  async ({ globals }) => {
    if (isCompareFrame(globals)) return;
    await waitForQuietPage({ readySelector: collapsed ? CHAT_INPUT : TODAY_OPEN });
  };

// In the compare modes the screen lives in a frame that runs this on its own
const hoverExplore = collapsed => async context => {
  if (isCompareFrame(context.globals)) return;
  await waitForMenu(collapsed)(context);
  const page = within(document.body);
  await userEvent.hover(await page.findByTestId('sidebar-explore'));
  await page.findByTestId('sidebar-explore-menu');
};

export default {
  title: 'widgets/sidebar-root/Left menu',
  // Storybook reads tags statically, so the literal; see SCREENSHOT_TAG
  tags: ['screenshot'],
  parameters: { layout: 'fullscreen' },
  render: () => (
    <Box sx={{ width: '100%' }}>
      <Suspense>
        <AppLayout />
      </Suspense>
    </Box>
  ),
};

export const Open = {
  decorators: [screen()],
  play: waitForMenu(false),
};

export const ExploreList = {
  name: 'Explore list',
  decorators: [screen()],
  play: hoverExplore(false),
};

// The footer tab of the open page is lit
export const SettingsOpen = {
  name: 'Settings open',
  decorators: [screen({ path: '/settings/project-general' })],
  play: waitForMenu(false),
};

export const HelpCenterOpen = {
  name: 'Help Center open',
  decorators: [screen({ path: '/help-center' })],
  play: waitForMenu(false),
};

export const Collapsed = {
  decorators: [screen({ collapsed: true })],
  play: waitForMenu(true),
};

export const CollapsedExploreList = {
  name: 'Collapsed, Explore list',
  decorators: [screen({ collapsed: true })],
  play: hoverExplore(true),
};
