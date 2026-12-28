// Chat messages (Figma Alita Project 32167:82475 «✅ Simpified messages»): the chat's messages restyled over
// dev's chat screen — the header, the input field and the Participants panel stay as on dev today. All of it is CSS over
// dev's messages (UserMessage.jsx, ApplicationAnswer.jsx); what to build in the components is listed in the issue.
// - a question on the right, at most 600 px, its background kept; an answer with no background;
// - no «George Smith to gpt-5» over a question and no «to Message» over an answer: the name and the time stay, the
//   name in dev's font (bodySmall, 12 px);
// - the text of questions and answers: dev's colour; weight 500 in the light theme (dev: 400), 400 in the dark;
// - «Thought for N secs» with no line under it, 16 px to the answer; its hover pill starts at the text's edge;
// - the messages 12 px inside the input field's edges, left and right;
// - an answer being generated («Packing its tools…») looks like an answer: on the left, name and time side by side;
// - the actions of a message (dev's buttons) show under the pointer: a question's on the right, an answer's on the left
//   from its text edge; the last answer keeps them in view.
const QUESTION_WIDTH = '37.5rem'; // 600 px
const CHAT_LIST = '& [data-testid="chat-message-list"]';
const QUESTION = `${CHAT_LIST} .MuiListItem-root[data-testid="chat-message-item"]:not(:has([data-testid="chat-answer-content"], [data-testid="skill-test-last-response"], [data-testid="chat-answerless-placeholder"], [data-testid="chat-answer-loading-placeholder"]))`;
// an answer, also one being generated: it has no text block yet, only dev's RotatingMessages
const ANSWER = `${CHAT_LIST} [data-testid="chat-message-item"]:has([data-testid="chat-answer-content"], [data-testid="skill-test-last-response"], [data-testid="chat-answer-loading-placeholder"])`;
const LAST_ANSWER = `${CHAT_LIST} [data-testid="chat-message-item"]:has([data-testid="skill-test-last-response"])`;
// the messages' text, asked by the designer: dev's colour, a heavier weight in the light theme (dev: 400)
const MESSAGE_TEXT = ({ palette }) => ({
  fontWeight: palette.mode === 'dark' ? 400 : 500,
});

const MESSAGE_WIDTH = '46.875rem'; // 750 px
const MESSAGE_INSET = '0.75rem'; // 12 px
// dev's input field (ChatBox › inputWrapper › UserInput): the block that holds it, under the messages
const INPUT_ROW = '& main [data-tour="chat-workspace"] > :has([data-testid="chat-input"])';

// The chat as in Figma: one background behind it (background.default.tertiary), no card frame around it, the messages
// and the input field in one column at most 750 px wide, centred. The Participants panel on the right stays as on dev.
const CHAT_FRAME = {
  // the chat column: NewChat's split wrapper holds ChatBox
  '& main [data-tour="chat-workspace"], & main :has(> [data-tour="chat-workspace"])': ({ palette }) => ({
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
  // with no frame the chat runs from the top to the bottom of the screen, as in Figma
  // no 24 px on the left either: the chat's background meets the sidebar
  '& main > .MuiGrid-container': {
    paddingTop: 0,
    paddingBottom: 0,
    paddingLeft: '0 !important',
    flexWrap: 'nowrap',
  },
  // a narrow window (dev: under 1200 px the chat takes 100% and the panel wraps under it): one row, the chat takes what
  // the panel leaves, the panel stays on the right (with useIsSmallWindow.swap.hooks.js)
  '& main > .MuiGrid-container > .MuiGrid-root:has([data-tour="chat-workspace"])': {
    flex: '1 1 0',
    minWidth: '0 !important',
    maxWidth: 'none !important',
  },
  // the Participants panel keeps dev's 16 px over it: «<<» does not touch the top of the screen;
  // in a narrow window as wide as on a wide one: dev's 5rem collapsed, 288 px open (ParticipantsWrapper.jsx;
  // dev: 100% there). Not «by its content»: the open panel shrank to its labels
  '& main > .MuiGrid-container > .MuiGrid-root:has([data-testid="chat-participants-panel-toggle-button"])': {
    paddingTop: '1rem',
    flex: 'none',
    minWidth: '5rem !important',
    maxWidth: '5rem !important',
    width: '5rem !important',
  },
  '& main > .MuiGrid-container > .MuiGrid-root:has([data-testid="chat-participants-panel-toggle-button"][data-expanded="true"])':
    {
      minWidth: '18rem !important',
      maxWidth: '18rem !important',
      width: '18rem !important',
    },
  // the collapsed panel's icons 10 px under its header, not dev's 8: the users count badge sticks out 9 px over its
  // button, and the list's scroll box cut its top (in the product: participantsContainer
  // paddingTop in Participants.jsx)
  '& [data-tour="chat-participants"] > :has(> [data-testid="chat-participants-panel-toggle-button"][data-expanded="false"]) + *':
    { paddingTop: '0.625rem' },
  // the panel's buttons white on hover, as their style (tertiary, secondary) means: dev sets «<<»'s fill on the svg
  // and the users icon's colour by hand, so the style's hover rule for .MuiSvgIcon-root never reaches them
  '& [data-testid="chat-participants-panel-toggle-button"]:hover svg, & [data-testid="chat-users-access-collapsed-button"]:hover svg':
    ({ palette }) => ({
      fill: palette.icon.secondary,
      color: palette.icon.secondary,
    }),
  '& [data-testid="chat-participants-panel-toggle-button"]:hover svg path, & [data-testid="chat-users-access-collapsed-button"]:hover svg path':
    ({ palette }) => ({
      fill: `${palette.icon.secondary} !important`,
    }),
  // the messages in one column at most 750 px wide, centred (dev's messages inside it)
  [`${CHAT_LIST} > *`]: {
    width: '100%',
    maxWidth: MESSAGE_WIDTH,
    marginLeft: 'auto !important',
    marginRight: 'auto !important',
    // 12 px inside the column on both sides: the input field under them stands out by 12 px
    paddingLeft: `${MESSAGE_INSET} !important`,
    paddingRight: `${MESSAGE_INSET} !important`,
    boxSizing: 'border-box',
  },
  // 24 px left and right of the messages and the input, so a narrow window does not press them to its edges;
  // on a wide window the 750 px column is centred and these never show.
  // 16 px over the first message: scrolled to the top, its header sits below the 32 px fade, not in it
  // (dev: 0). The bottom needs none: the last answer's actions end 36 px over the edge
  [CHAT_LIST]: { paddingTop: '1rem', paddingLeft: '1.5rem', paddingRight: '1.5rem' },
  [INPUT_ROW]: {
    width: '100%',
    maxWidth: `calc(${MESSAGE_WIDTH} + 3rem)`,
    marginLeft: 'auto',
    marginRight: 'auto',
    paddingLeft: '1.5rem',
    paddingRight: '1.5rem',
    boxSizing: 'border-box',
  },
};

export const CHAT_MESSAGES = {
  ...CHAT_FRAME,
  // the text fades out at the top and bottom edges of the scroll area, asked by the designer: a static gradient mask,
  // 32 px each side; a mask, not an overlay of the background colour, so it fits both themes and passes clicks through
  '& [data-testid="chat-messages-scroll-container"]': {
    maskImage:
      'linear-gradient(to bottom, transparent 0, black 2rem, black calc(100% - 2rem), transparent 100%)',
  },
  // the question: on the right, up to 600 px, the background stays; its «name to who» line goes
  [QUESTION]: {
    alignItems: 'flex-end !important',
    paddingLeft: `${MESSAGE_INSET} !important`,
    paddingRight: `${MESSAGE_INSET} !important`,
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
      // the bubble: #181F2A dark, white light — one pair of the palette (dev:
      // background.aiAnswer, #262B34 dark)
      backgroundColor: ({ palette }) => palette.background.default.secondary,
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
    // a question being edited (dev's editContainer, width 100%): the field as wide as a question may be, 600 px, on
    // the right; not the bubble's «by its text», which shrank it to the text, and no bubble background behind it
    '& > .MuiBox-root:not(:first-of-type):has(textarea, [contenteditable="true"])': {
      width: '100% !important',
      backgroundColor: 'transparent',
    },
    '& .actionButtons': {
      position: 'absolute',
      right: 0,
      top: '100%',
      // 8 px under the bubble
      marginTop: '0.5rem',
      paddingLeft: 0,
      background: 'none !important',
      visibility: 'hidden',
      // they stay 0.4 s after the pointer leaves, and show at once
      transition: 'visibility 0s linear 0.4s',
      // over the hover area, so they can be clicked
      zIndex: 1,
    },
    '&:hover .actionButtons, &:focus-within .actionButtons': { visibility: 'visible', transitionDelay: '0s' },
    // the question's text: MESSAGE_TEXT
    '& .MuiTypography-bodyMedium': MESSAGE_TEXT,
  },
  // the answer: no background, no «to Message»
  [ANSWER]: {
    // dev keeps an answer at least a screen part high (room under it); Figma packs the messages one under another
    minHeight: 'auto !important',
    paddingLeft: `${MESSAGE_INSET} !important`,
    paddingRight: `${MESSAGE_INSET} !important`,
    '& [data-testid="chat-answer-content"], & [data-testid="skill-test-last-response"]': {
      background: 'none !important',
      boxShadow: 'none !important',
      // the answer's text at the column's edge, with the avatar, «Thought for…» and the actions,
      // not the frame's 16 px indent
      paddingLeft: '0 !important',
      paddingRight: '0 !important',
      // the answer's text: MESSAGE_TEXT; bold stays bold
      ...MESSAGE_TEXT,
      '& :is(p, li, td, th, span, div):not(strong, b, strong *, b *)': MESSAGE_TEXT,
    },
    // an answer being generated: dev's rotating status, at the text's edge on the left
    '& [data-testid="chat-answer-loading-placeholder"]': {
      paddingLeft: '0 !important',
      paddingRight: '0 !important',
      textAlign: 'left',
    },
    // dev's «Thought for N secs» (ApplicationThinkView) stays as it is, without the line under it
    // and 16 px from «Thought for…» to the answer's first line (dev: 34: the block's 12, 8 over the answer, its 12)
    '& [data-testid="chat-answer-thought-accordion"]': {
      borderBottom: 'none',
      paddingBottom: '0 !important',
      '& .MuiAccordion-heading': { paddingBottom: '0 !important' },
      // the hover pill starts at the text's edge, in line with the avatar: dev's 8 px
      // inside the pill before the arrow stay
      '& .MuiAccordionSummary-root': { marginLeft: 0 },
      // the arrow 4 px closer to «Thought for…»: dev's 8 px before the text
      // (ApplicationThinkView, with !important) → 4
      '& .MuiAccordionSummary-root .MuiAccordionSummary-content': { marginLeft: '0.25rem !important' },
    },
    '& [data-testid="chat-answer-thought-accordion"] + * [data-testid="chat-answer-content"], & [data-testid="chat-answer-thought-accordion"] ~ * [data-testid="skill-test-last-response"], & [data-testid="chat-answer-thought-accordion"] ~ [data-testid="chat-answer-content"], & [data-testid="chat-answer-thought-accordion"] ~ [data-testid="skill-test-last-response"]':
      {
        marginTop: '0 !important',
        // the same gap from «Thought for…» to the answer's text as from the avatar to «Thought for…»:
        // 15.5 px by the glyphs
        paddingTop: '0.5rem !important',
      },
    // the header as in Figma: name and time side by side; «to Message» goes
    // the avatar at the column's edge (dev puts 4 px before it)
    '& > .MuiBox-root:first-of-type': {
      justifyContent: 'flex-start',
      gap: '0.5rem',
      paddingLeft: '0 !important',
    },
    '& > .MuiBox-root:first-of-type > .MuiBox-root:first-of-type': { flex: 'none' },
    '& > .MuiBox-root:first-of-type > .MuiBox-root:first-of-type > .MuiTypography-root ~ .MuiTypography-root':
      {
        display: 'none',
      },
    // paddingLeft 0 (dev puts 32 px before the first button): the first button's hover circle starts at the text's
    // left edge, never past it
    '& .actionButtons': {
      marginLeft: 0,
      visibility: 'hidden',
      paddingLeft: '0 !important',
      paddingRight: '0 !important',
      background: 'none !important',
    },
    '&:hover .actionButtons, &:focus-within .actionButtons': { visibility: 'visible' },
    // actions under an answer on the left, not on the right as in the frame:
    // the same place for every answer
    '& .actionButtons, & :has(> .actionButtons)': { justifyContent: 'flex-start !important' },
  },
  // the last answer keeps its actions in view
  [LAST_ANSWER]: {
    '& .actionButtons': { visibility: 'visible !important' },
  },
};

// The story «2 Chat — actions of a question under the pointer»: a simulated hover does not light CSS :hover, so the
// questions' actions are shown as the pointer would show them
export const QUESTION_ACTIONS_SHOWN = {
  [`${QUESTION} .actionButtons`]: { visibility: 'visible' },
};
