// Chat concept — page «5 Chat messages»: the chat's messages restyled, the rest of the screen as on dev
// today (the left menu, the header, the input field, the Participants panel). Figma: Alita Project 32167:82475.
// What changes: chatMessages.styles.js; a long question collapses (ConceptCollapsibleQuestion, stories 3, 4).
// Sample data, not wired to the API.
import { userEvent, within } from 'storybook/test';

import { SCREENSHOT_MODES } from '@/[fsd]/stories/lib/screenshot.constants';
import { waitForQuietPage } from '@/[fsd]/stories/lib/storyPlay.helpers';

import { MESSAGES_CHAT_ID } from './chat.data';
import { CHAT_MESSAGES, QUESTION_ACTIONS_SHOWN } from './chatMessages.styles';
import { frame, freshChat, screen } from './conceptScreen';

export default {
  title: 'concepts/Chat/5 Chat messages',
  tags: ['screenshot'],
  parameters: { layout: 'fullscreen' },
  beforeEach: freshChat,
};

const MESSAGES_CHAT = `/chat?conversation=${MESSAGES_CHAT_ID}`;
// the Participants panel stays on the right in a narrow window: useIsSmallWindow.swap.hooks.js
const PANEL_SWAPS = { keepPanelOnRight: true };
const render = screen({ concept: false, sx: CHAT_MESSAGES, swaps: PANEL_SWAPS });
const decorators = [frame({ path: MESSAGES_CHAT, sideBarCollapsed: false })];

// Waits for the messages; in the compare modes the screen runs in its own frame: nothing to do then (returns null)
const messages = async ({ canvasElement, globals }) => {
  if (globals?.screenshot && globals.screenshot !== SCREENSHOT_MODES.live) return null;
  const page = within(canvasElement.ownerDocument.body);
  await waitForQuietPage({
    quietMs: 2000,
    timeoutMs: 30000,
    readySelector: '[data-testid="skill-test-last-response"]',
  });
  return page;
};

// Two questions and two answers: questions on the right, answers with no background, the last answer's actions in view.
export const Chat = {
  name: '1 Chat — questions and answers',
  render,
  decorators,
  play: messages,
};

// The pointer on the last question (the one in view, the chat opens scrolled down): its actions show under it, on the right.
export const QuestionHover = {
  name: '2 Chat — actions of a question under the pointer',
  render: screen({ concept: false, sx: [CHAT_MESSAGES, QUESTION_ACTIONS_SHOWN], swaps: PANEL_SWAPS }),
  decorators,
  play: async context => {
    const page = await messages(context);
    if (!page) return;
    const question = await page.findByText(/^Draft a short note/, {}, { timeout: 5000 });
    await userEvent.hover(question);
  },
};

// A long question (16 lines) collapsed to 6 lines, its last line fading, «Show more» under it on the left;
// the two short questions stay as they are. ConceptCollapsibleQuestion, over dev's UserMessage.
const LONG_QUESTION_SWAPS = { ...PANEL_SWAPS, collapseQuestion: true };
const longDecorators = [frame({ path: MESSAGES_CHAT, sideBarCollapsed: false, longQuestion: true })];
const showMore = async context => {
  const page = await messages(context);
  if (!page) return null;
  return page.findByTestId('concept-question-show-more', {}, { timeout: 5000 });
};

export const LongQuestionCollapsed = {
  name: '3 Chat — a long question collapsed',
  render: screen({ concept: false, sx: CHAT_MESSAGES, swaps: LONG_QUESTION_SWAPS }),
  decorators: longDecorators,
  play: async context => {
    const button = await showMore(context);
    button?.scrollIntoView({ block: 'center' });
  },
};

// The same question after «Show more»: the whole text, «Show less» under it.
export const LongQuestionExpanded = {
  name: '4 Chat — a long question expanded',
  render: screen({ concept: false, sx: CHAT_MESSAGES, swaps: LONG_QUESTION_SWAPS }),
  decorators: longDecorators,
  play: async context => {
    const button = await showMore(context);
    if (!button) return;
    await userEvent.click(button);
    await within(context.canvasElement.ownerDocument.body).findByText('Show less');
  },
};

// A narrow window: where an expanded panel would leave the input under 480px, the panel stays
// collapsed and its expand button is hidden; the collapsed icons still open each list. ParticipantsWrapper.swap.jsx.
// The rule reads the window: in a window under 1140px with the left menu open (916px with it closed) the button goes.
export const NarrowPanelLocked = {
  name: '5 Chat — a narrow window, the panel cannot be expanded',
  render: screen({ concept: false, sx: CHAT_MESSAGES, swaps: { ...PANEL_SWAPS, lockNarrowPanel: true } }),
  decorators,
  play: messages,
};
