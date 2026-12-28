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
// access control (ConceptChatHeader, added over the chat column by the patch `concept-new-chat`), and the chat's frame:
// - one background behind the chat: background.default.tertiary, no card frame;
// - messages and the field at most 750 px wide, centred.
// The messages themselves are dev's here; their redesign is the page «5 Chat messages» (chatMessages.styles.js).
// All of it is CSS over dev's chat: what to build in the components is listed in the issue.
const MESSAGE_WIDTH = '46.875rem'; // 750 px
const CHAT_LIST = '& [data-testid="chat-message-list"]';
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

const CONCEPT = { chatInput: true, contextRing: true };
const CONCEPT_WHO_ANSWERS = { ...CONCEPT, whoAnswers: true };

const swapsOf = ({ concept, whoAnswers, chatAccess }) => {
  if (!concept) return {};
  const base = whoAnswers ? CONCEPT_WHO_ANSWERS : CONCEPT;
  return chatAccess ? { ...base, chatAccess: true } : base;
};

// chatAccess: the header, its access control and the chat's background (the page «4 Chat access», over dev's messages)
// sx: more rules over the screen (the restyled messages of «5 Chat messages»: chatMessages.styles.js)
// swaps: more switches of ConceptSwapContext (collapseQuestion: a long question collapses, «5 Chat messages» › 3, 4)
export const screen = ({ concept, whoAnswers = false, chatAccess = false, sx, swaps = {} }) => {
  const value = { ...swapsOf({ concept, whoAnswers, chatAccess }), ...swaps };
  const Screen = () => (
    <ConceptSwapProvider value={value}>
      {/* scrolls as the app's page does: below 1200 px the chats list stands over the chat (NewChat › isSmallWindow) and
          the page scrolls down to it; storyApi's frame is fixed, so without this the chat was out of reach */}
      <Box
        sx={[
          { width: '100%', height: '100%', overflowY: 'auto' },
          concept && (whoAnswers ? HIDE_PARTICIPANTS_PANEL : HIDE_PANEL_RING),
          concept && chatAccess && CHAT_ACCESS_HEADER,
          ...(Array.isArray(sx) ? sx : [sx]),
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
// access: who the chat is shared with (4 Chat access)
// sideBarCollapsed: false — the left menu expanded, as dev opens it (the concept's other pages keep it collapsed)
// longQuestion: the messages chat with its long third question (5 Chat messages › 3, 4)
export const frame = ({
  path,
  context,
  whoAnswers = false,
  access,
  sideBarCollapsed = true,
  longQuestion = false,
}) => {
  const storyApi = withStoryApi({
    routes: routes({ context, whoAnswers, access, longQuestion }),
    state: { ...state, settings: { ...state.settings, sideBarCollapsed } },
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
