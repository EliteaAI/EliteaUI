// The chat concept's screen for its stories: the team's real chat screen (AppLayout on /chat) on sample data, with the
// concept's parts swapped in (ConceptSwapProvider; CONCEPT_SWAPS in .storybook/main.js). The right Participants panel
// stays as it is today, without its context ring: the ring has moved into the field. With «who answers» (stories 3.x:
// screen({ whoAnswers: true })) the panel is hidden: its list has become the «who answers» list under the field.
import { Suspense, lazy } from 'react';

import { Box } from '@mui/material';

import '@/[fsd]/app/routes';
import { withStoryApi } from '@/[fsd]/stories/lib/storyApi';

import { ConceptSwapProvider } from './ConceptSwapContext';
import { STATUS_MARK, routes, state } from './chat.data';

// Lazy so the routes module loads before the layout
const AppLayout = lazy(() => import('@/[fsd]/app/layout/AppLayout'));

// The panel's context block (Participants.jsx, `{conversationId && (` … ContextBudgetInfo) is hidden here; in the product
// that block is removed from the panel. The field's ring carries the same tour target, so the rule skips the field.
const HIDE_PANEL_RING = {
  '& [data-tour="chat-context-budget"]:not([data-testid="concept-chat-input"] *)': { display: 'none' },
};

// the chat page (src/pages/NewChat/NewChat.jsx) is a Grid: chats column (lg 3), conversation (xs 12), right
// panel (lg 0.5) — the panel goes, its list is «who answers» now
const HIDE_PARTICIPANTS_PANEL = {
  '& main .MuiGrid-container > .MuiGrid-grid-lg-0\\.5': { display: 'none' },
};

// Chat access (screen({ chatAccess: true }), Figma 31851:28727 and 31851:28611): the chat's header with its name and the
// access control (ConceptChatHeader, added over the chat column by the patch `concept-new-chat`), and the chat restyled:
// - one background behind the chat: background.default.tertiary, no card frame;
// - messages and the field at most 750 px wide, centred;
// - a question on the right, at most 600 px, its background kept; an answer with no background;
// - no «George Smith to gpt-5» over a question and no «to Message» over an answer: the name and the time stay;
// - the actions of a message (dev's: copy, regenerate, delete…) show under the pointer; the last answer keeps them in
//   view, on the left.
// All of it is CSS over dev's chat: what to build in the components is listed in the issue.
const MESSAGE_WIDTH = '46.875rem'; // 750 px
const QUESTION_WIDTH = '37.5rem'; // 600 px
const CHAT_LIST = '& [data-testid="chat-message-list"]';
const QUESTION = `${CHAT_LIST} .MuiListItem-root[data-testid="chat-message-item"]:not(:has([data-testid="chat-answer-content"], [data-testid="skill-test-last-response"], [data-testid="chat-answerless-placeholder"]))`;
const ANSWER = `${CHAT_LIST} [data-testid="chat-message-item"]:has([data-testid="chat-answer-content"], [data-testid="skill-test-last-response"])`;
const LAST_ANSWER = `${CHAT_LIST} [data-testid="chat-message-item"]:has([data-testid="skill-test-last-response"])`;
// the messages' text, asked by the designer: the brightest text of the theme, a heavier weight in the light one
const MESSAGE_TEXT = ({ palette }) => ({
  color: palette.text.secondary,
  fontWeight: palette.mode === 'dark' ? 400 : 500,
});
// the header: the chat's background, no card frame, the column from the top to the bottom of the screen,
// the messages and the field in a 750 px column
const CHAT_ACCESS_HEADER = {
  // the chat column: NewChat's split wrapper holds the header and ChatBox / the new chat
  '& main [data-tour="chat-workspace"], & main [data-testid="new-conversation-view"], & main :has(> [data-tour="chat-workspace"])':
    ({ palette }) => ({
      border: 'none',
      borderRadius: 0,
      backgroundColor: palette.background.default.tertiary,
      backgroundImage: 'none',
    }),
  '& main .gutter + *, & main > .MuiGrid-container': ({ palette }) => ({
    backgroundColor: palette.background.default.tertiary,
    // dev's light theme lays a gradient over this column
    backgroundImage: 'none',
  }),
  // NewChat keeps 16 px over the chat's frame; with no frame the header starts at the top, as in Figma (y 0, 64 high)
  // and 16 px under it: the chat (the model selector under the field) reaches the bottom of the screen, asked by the designer
  '& main > .MuiGrid-container': { paddingTop: 0, paddingBottom: 0 },
  // the chat column spans the whole screen: NewChat keeps 24 px left of it and 80 px right of it for the Participants
  // panel, which «who answers» hides; so the header has its own 24 px on both sides and the scrollbar is at the edge
  '& main > .MuiGrid-container.MuiGrid-container': { paddingLeft: 0, paddingRight: 0 },
  '& main > .MuiGrid-container > .MuiGrid-grid-xs-12': {
    maxWidth: '100% !important',
    minWidth: '100% !important',
    // below 1200 px NewChat moves the column 32 px down and adds 10 px under it, room for the chats list it stacks above;
    // the concept has no list there, so the header dropped and the input went under the window's edge, asked by the designer
    marginTop: 0,
    paddingBottom: 0,
  },
  // and ChatBox is at least the window's height below 1200 px, under the 72 px header: the input went under the edge
  '& main [data-tour="chat-workspace"]': {
    minHeight: '0 !important',
  },
  // the messages and the input field in one column at most 750 px wide, centred (dev's messages inside it)
  [`${CHAT_LIST} > *`]: {
    width: '100%',
    maxWidth: MESSAGE_WIDTH,
    marginLeft: 'auto !important',
    marginRight: 'auto !important',
    boxSizing: 'border-box',
  },
  // 24 px left and right of the messages and the input, so a narrow window does not press them to its edges, asked
  // by the designer; on a wide window the 750 px column is centred and these never show
  [CHAT_LIST]: { paddingLeft: '1.5rem', paddingRight: '1.5rem' },
  '& :has(> [data-testid="concept-chat-input"])': { paddingLeft: '1.5rem', paddingRight: '1.5rem' },
  '& [data-testid="concept-chat-input"]': {
    width: '100%',
    maxWidth: MESSAGE_WIDTH,
    marginLeft: 'auto',
    marginRight: 'auto',
  },
};

// the messages: questions and answers, 16 px over the field, the text fade
const CHAT_ACCESS_MESSAGES = {
  // the text fades out at the top and bottom edges of the scroll area, asked by the designer: a static gradient mask,
  // 32 px each side; a mask, not an overlay of the background colour, so it fits both themes and passes clicks through
  '& [data-testid="chat-messages-scroll-container"]': {
    maskImage:
      'linear-gradient(to bottom, transparent 0, black 2rem, black calc(100% - 2rem), transparent 100%)',
  },
  // the author's name over a message 14 px (bodyMedium's size and line), asked by the designer; the name is the first
  // text of the header's first block, the time sits in another block and stays 12 px
  [`${CHAT_LIST} [data-testid="chat-message-item"] > :first-child > :first-child > .MuiTypography-bodySmall:first-of-type`]:
    ({ typography }) => ({
      fontSize: typography.bodyMedium.fontSize,
      lineHeight: typography.bodyMedium.lineHeight,
    }),
  // 16 px between the scrolled messages and the input: the scroll area ends above it, the text is not cut at its edge
  '& :has(> [data-testid="concept-chat-input"])': { paddingTop: '1rem' },
  // the question: on the right, up to 600 px, the background stays; its «name to who» line goes
  [QUESTION]: {
    alignItems: 'flex-end !important',
    paddingLeft: '0 !important',
    paddingRight: '0 !important',
    // the header as in Figma: time, name, avatar on the right; «to <model>» goes
    '& > .MuiBox-root:first-of-type:has(.MuiListItemAvatar-root)': {
      flexDirection: 'row-reverse',
      justifyContent: 'flex-start',
      gap: '0.5rem',
      width: 'fit-content',
      marginLeft: 'auto',
    },
    '& .MuiListItemAvatar-root': { flex: 'none', flexDirection: 'row-reverse' },
    '& .MuiListItemAvatar-root > .MuiTypography-root ~ .MuiTypography-root': { display: 'none' },
    '& > .MuiBox-root:not(:first-of-type), & > .MuiBox-root:only-child': {
      position: 'relative',
      width: 'fit-content !important',
      maxWidth: QUESTION_WIDTH,
      marginLeft: 'auto',
      // a wider hover area: the bubble reaches down over its actions (they hang under the message), so the pointer
      // moving down to them stays on the message
      '&::after': {
        content: '""',
        position: 'absolute',
        left: 0,
        right: 0,
        top: '100%',
        height: '3.25rem',
      },
    },
    '& .actionButtons': {
      position: 'absolute',
      right: 0,
      top: '100%',
      marginTop: '0.25rem',
      paddingLeft: 0,
      background: 'none !important',
      visibility: 'hidden',
      // they stay 0.4 s after the pointer leaves, and show at once
      transition: 'visibility 0s linear 0.4s',
      // over the hover area, so they can be clicked
      zIndex: 1,
    },
    '&:hover .actionButtons, &:focus-within .actionButtons': { visibility: 'visible', transitionDelay: '0s' },
    // the question's text: MESSAGE_TEXT (asked by the designer; dev: weight 400)
    '& .MuiTypography-bodyMedium': MESSAGE_TEXT,
  },
  // the answer: no background, no «to Message»
  [ANSWER]: {
    // dev keeps an answer at least a screen part high (room under it); Figma packs the messages one under another
    minHeight: 'auto !important',
    paddingLeft: '0 !important',
    paddingRight: '0 !important',
    '& [data-testid="chat-answer-content"], & [data-testid="skill-test-last-response"]': {
      background: 'none !important',
      boxShadow: 'none !important',
      paddingLeft: '0 !important',
      paddingRight: '0 !important',
      // the answer's text: MESSAGE_TEXT (asked by the designer; dev: weight 400); bold stays bold
      ...MESSAGE_TEXT,
      '& :is(p, li, td, th, span, div):not(strong, b, strong *, b *)': MESSAGE_TEXT,
    },
    // dev's «Thought for N secs» (ApplicationThinkView) stays as it is, without the line under it
    // and 16 px from «Thought for…» to the answer's first line (dev: 34: the block's 12, 8 over the answer, its 12)
    '& [data-testid="chat-answer-thought-accordion"]': {
      borderBottom: 'none',
      paddingBottom: '0 !important',
      '& .MuiAccordion-heading': { paddingBottom: '0 !important' },
    },
    '& [data-testid="chat-answer-thought-accordion"] + * [data-testid="chat-answer-content"], & [data-testid="chat-answer-thought-accordion"] ~ * [data-testid="skill-test-last-response"], & [data-testid="chat-answer-thought-accordion"] ~ [data-testid="chat-answer-content"], & [data-testid="chat-answer-thought-accordion"] ~ [data-testid="skill-test-last-response"]':
      {
        marginTop: '0 !important',
        paddingTop: '0.6875rem !important', // + the block's 3 px under its title and the line's 2 = 16
      },
    // the header as in Figma: name and time side by side; «to Message» goes
    '& > .MuiBox-root:first-of-type': { justifyContent: 'flex-start', gap: '0.5rem' },
    '& > .MuiBox-root:first-of-type > .MuiBox-root:first-of-type': { flex: 'none' },
    '& > .MuiBox-root:first-of-type > .MuiBox-root:first-of-type > .MuiTypography-root ~ .MuiTypography-root':
      {
        display: 'none',
      },
    '& .actionButtons': { visibility: 'hidden', paddingLeft: '0 !important', background: 'none !important' },
    '&:hover .actionButtons, &:focus-within .actionButtons': { visibility: 'visible' },
    // actions under an answer on the left, as in Figma, the same place for every answer
    '& .actionButtons, & :has(> .actionButtons)': { justifyContent: 'flex-start !important' },
  },
  // the last answer keeps its actions in view
  [LAST_ANSWER]: {
    '& .actionButtons': { visibility: 'visible !important' },
  },
};

const CONCEPT = { chatInput: true, contextRing: true };
const CONCEPT_WHO_ANSWERS = { ...CONCEPT, whoAnswers: true };

const swapsOf = ({ concept, whoAnswers, chatAccess }) => {
  if (!concept) return {};
  const base = whoAnswers ? CONCEPT_WHO_ANSWERS : CONCEPT;
  return chatAccess ? { ...base, chatAccess: true } : base;
};

// chatAccess: the header, its access control and the chat's background; chatMessages: the restyled messages and
// field — the page «4 Chat access» shows the header over dev's messages, «5 Chat messages» both
export const screen = ({ concept, whoAnswers = false, chatAccess = false, chatMessages = false }) => {
  const swaps = swapsOf({ concept, whoAnswers, chatAccess });
  const Screen = () => (
    <ConceptSwapProvider value={swaps}>
      {/* scrolls as the app's page does: below 1200 px the chats list stands over the chat (NewChat › isSmallWindow) and
          the page scrolls down to it; storyApi's frame is fixed, so without this the chat was out of reach */}
      <Box
        sx={[
          { width: '100%', height: '100%', overflowY: 'auto' },
          concept && (whoAnswers ? HIDE_PARTICIPANTS_PANEL : HIDE_PANEL_RING),
          concept && chatAccess && CHAT_ACCESS_HEADER,
          concept && chatMessages && CHAT_ACCESS_MESSAGES,
        ]}
      >
        <Suspense>
          <AppLayout />
        </Suspense>
      </Box>
    </ConceptSwapProvider>
  );
  return Screen;
};

// The team's storyApi answers 200 to everything; an answer marked with STATUS_MARK (data.js › withStatus) goes out with
// its own status instead, so the app's validators see a 400 (the misconfigured GitHub toolkit of the full chat). Installed once,
// over storyApi's fetch; storyApi.jsx is the team's file and is not edited.
const withStatuses = () => {
  if (window.__conceptStatusesInstalled) return;
  window.__conceptStatusesInstalled = true;
  const storyFetch = window.fetch;
  window.fetch = async (input, init) => {
    const response = await storyFetch(input, init);
    const url = typeof input === 'string' ? input : input.url;
    if (!url.includes('/api/v2/') || !response.headers.get('Content-Type')?.includes('json')) return response;
    const answer = await response.clone().json();
    if (!answer || typeof answer !== 'object' || !(STATUS_MARK in answer)) return response;
    return new Response(JSON.stringify(answer.body), {
      status: answer[STATUS_MARK],
      headers: { 'Content-Type': 'application/json' },
    });
  };
};

// Every story starts from its own data: the chat keeps the one who answers in localStorage (ActiveConversationParticipantKey),
// so after «an agent answers» the next story opened with Jira Helper answering. The stories' meta runs it (beforeEach).
export const freshChat = () => {
  window.localStorage.removeItem('ActiveConversationParticipantKey');
};

// The screen fills the Storybook pane (storyApi's frame sized 100vw × 100vh, as the team's screen stories): the app lays
// itself out for the window (isSmallWindow reads window.innerWidth); screenshots and the compare view open it at 1366×768.
export const frame = ({ path, context, whoAnswers = false, access }) => {
  const storyApi = withStoryApi({
    routes: routes({ context, whoAnswers, access }),
    state,
    width: '100vw',
    height: '100vh',
    path,
  });
  const ConceptFrame = Story => {
    // storyApi installs its fetch while it renders, so the status layer goes on after it
    const element = storyApi(Story);
    withStatuses();
    return element;
  };
  return ConceptFrame;
};
