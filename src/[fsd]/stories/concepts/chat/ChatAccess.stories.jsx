// Chat concept — «chat access», issue 1 of 2: the header row over the chat and the chat's background.
// Figma: Alita Project 31851:28727, 31851:28611; the control: 31849:20541, 31880:2441. What this page changes against dev:
// - a header row over the chat: its name on the left, the access control on the right, no divider (ConceptChatHeader),
//   24 px on both sides, the whole width of the chat column;
// - the control: «Private» with a lock / the faces of the people (+N) / «Whole team (N)», « · 🔗 N» with working
//   external links; a click opens dev's Share Chat window, named «Chat Access», its tabs «Teammates» and «External
//   links» (ConceptShareChatModal);
// - one background behind the chat (background.default.tertiary), no frame around the chat window, the chat column from
//   the top of the screen to its bottom;
// - the messages and the input field in one column at most 750 px wide, centred, 24 px from the window's edges on a
//   narrow one.
// The messages themselves stay as on dev here: their restyle is the page «5 Chat messages» (issue 2 of 2).
// Sample data, not wired to the API: the window's Save and links answer as dev's do against the sample server.
import { userEvent } from 'storybook/test';

import { SCREENSHOT_MODES } from '@/[fsd]/stories/lib/screenshot.constants';
import { wait } from '@/[fsd]/stories/lib/storyPlay.helpers';

import { ACCESS_CHAT_ID } from './chat.data';
import { at, control, openWindow } from './chatAccess.story.helpers';
import { freshChat, screen } from './conceptScreen';
import { NEW_CHAT } from './conceptScreen.constants';

export default {
  title: 'concepts/Chat/4 Chat access',
  tags: ['screenshot'],
  parameters: { layout: 'fullscreen' },
  beforeEach: freshChat,
};

const ACCESS_CHAT = `/chat?conversation=${ACCESS_CHAT_ID}`;
const render = screen({ concept: true, whoAnswers: true, chatAccess: true });

// A new chat: «New chat» and «Private» — nobody else can open it yet.
export const NewChat = {
  name: '1 New chat — Private',
  render,
  decorators: at(NEW_CHAT),
  play: control,
};

// A chat nobody else can open: «Private» with a lock. The messages are dev's.
export const PrivateChat = {
  name: '2 Chat — Private',
  render,
  decorators: at(ACCESS_CHAT, 'private'),
  play: control,
};

// Shared with five teammates and two working external links: four faces, «+1», « · 🔗 2».
export const SharedWithPeople = {
  name: '3 Chat — shared with teammates, 2 external links',
  render,
  decorators: at(ACCESS_CHAT, 'people'),
  play: control,
};

// Open to the whole project: «Whole team (26)».
export const WholeTeam = {
  name: '4 Chat — the whole team',
  render,
  decorators: at(ACCESS_CHAT, 'team'),
  play: control,
};

// The click on the control: dev's Share Chat window, named «Chat Access», on «Teammates».
export const AccessWindow = {
  name: '5 Chat Access — Teammates',
  render,
  decorators: at(ACCESS_CHAT, 'people'),
  play: openWindow,
};

// The same window on «External links»: the two links, Revoke, Copy, Create Link.
export const AccessWindowLinks = {
  name: '6 Chat Access — External links',
  render,
  decorators: at(ACCESS_CHAT, 'people'),
  play: async context => {
    await openWindow(context);
    if (context.globals?.screenshot && context.globals.screenshot !== SCREENSHOT_MODES.live) return;
    const { page } = await control(context);
    await userEvent.click(await page.findByTestId('share-tab-externally', {}, { timeout: 5000 }));
    await wait(800);
  },
};

// A new chat's window: Teammates only, External links locked until the first message.
export const NewChatWindow = {
  name: '7 New chat — Chat Access before the first message',
  render,
  decorators: at(NEW_CHAT),
  play: openWindow,
};
