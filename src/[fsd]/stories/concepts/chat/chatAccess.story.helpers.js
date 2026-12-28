// Shared by the pages «4 Chat access» (the chat's header, its access control, the chat's background) and
// «5 Chat messages» (the restyled messages and field over the same header). Each page is one issue for the developers.
import { userEvent, within } from 'storybook/test';

import { SCREENSHOT_MODES } from '@/[fsd]/stories/lib/screenshot.constants';
import { wait, waitForQuietPage } from '@/[fsd]/stories/lib/storyPlay.helpers';

import { frame } from './conceptScreen';

const CONTROL = 'concept-chat-access-control';

export const at = (path, access) => [frame({ path, whoAnswers: true, access })];

// Waits for the control; in the compare modes the screen runs in its own frame: nothing to do then (returns null)
export const control = async ({ canvasElement, globals }) => {
  if (globals?.screenshot && globals.screenshot !== SCREENSHOT_MODES.live) return null;
  const page = within(canvasElement.ownerDocument.body);
  await waitForQuietPage({ quietMs: 2000, timeoutMs: 30000, readySelector: `[data-testid="${CONTROL}"]` });
  return { page, button: await page.findByTestId(CONTROL, {}, { timeout: 15000 }) };
};

export const openWindow = async context => {
  const found = await control(context);
  if (!found) return;
  await userEvent.click(found.button);
  await found.page.findByRole('dialog', {}, { timeout: 5000 });
  // the window grows in and loads its list
  await wait(800);
};
