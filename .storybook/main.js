import path from 'node:path';
import { fileURLToPath } from 'url';

import { screenshotHistory } from './screenshotHistory.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// Concept stories show the team's real chat screen with one part replaced, without editing product files: an import
// listed here is redirected to a switch in src/[fsd]/stories/concepts/chat/swaps/. The switch renders the team's own
// component everywhere, and the concept copy only inside <ConceptSwapProvider> of a concept story, so every other story
// stays as it is. Storybook only; the app's Vite config is not touched.
const CONCEPT_SWAPS = [
  {
    importers: [
      'src/[fsd]/features/chat/ui/chat-box/ChatBox.jsx',
      'src/pages/NewChat/NewConversationView.jsx',
    ],
    source: 'src/[fsd]/features/chat/ui/chat-input/NewChatInput',
    to: 'src/[fsd]/stories/concepts/chat/swaps/NewChatInput.swap.jsx',
  },
  {
    importers: ['src/[fsd]/widgets/context-budget/ui/ContextBudgetInfo.jsx'],
    source: 'src/[fsd]/widgets/context-budget/ui/ContextBudgetRing',
    to: 'src/[fsd]/stories/concepts/chat/swaps/ContextBudgetRing.swap.jsx',
  },
  // a row of the «who answers» list gets ⚙ (version, variables) and «Fix»; the panel's rows stay the team's
  {
    importers: [
      'src/[fsd]/features/chat/participants/ui/expanded-participants/ParticipantNormalCard.jsx',
      'src/[fsd]/features/chat/participants/ui/expanded-participants/ParticipantAttentionCard.jsx',
    ],
    source: 'src/[fsd]/features/chat/participants/ui/participant-actions/ParticipantActions',
    to: 'src/[fsd]/stories/concepts/chat/swaps/ParticipantActions.swap.jsx',
  },
  {
    importers: ['src/[fsd]/features/chat/participants/ui/expanded-participants/ParticipantAttentionCard.jsx'],
    source: 'src/[fsd]/features/chat/participants/ui/expanded-participants/ParticipantWarning',
    to: 'src/[fsd]/stories/concepts/chat/swaps/ParticipantWarning.swap.jsx',
  },
  // the Participants panel stays on the right in a narrow window (keepPanelOnRight), the team's hooks otherwise
  {
    importers: [
      'src/pages/NewChat/NewChat.jsx',
      'src/[fsd]/features/chat/participants/ui/Participants.jsx',
      'src/[fsd]/features/chat/participants/ui/ParticipantsWrapper.jsx',
      'src/[fsd]/features/chat/participants/ui/expanded-participants/ParticipantSection.jsx',
    ],
    source: 'src/[fsd]/shared/lib/hooks',
    to: 'src/[fsd]/stories/concepts/chat/swaps/useIsSmallWindow.swap.hooks.js',
  },
  // in a narrow chat the Participants panel cannot be expanded (lockNarrowPanel), the team's panel otherwise
  {
    importers: ['src/pages/NewChat/NewChat.jsx'],
    source: 'src/[fsd]/features/chat/participants/ui',
    to: 'src/[fsd]/stories/concepts/chat/swaps/ParticipantsWrapper.swap.jsx',
  },
  // analytics: Settings › Analytics with a new Overview and Costs
  {
    importers: ['src/[fsd]/app/routes/ProtectedRoutes.jsx'],
    source: 'src/[fsd]/features/settings/ui/analytics/AnalyticsPage',
    to: 'src/[fsd]/stories/concepts/analytics/swaps/AnalyticsContainer.swap.jsx',
  },
];

// A one-line change to a team file, seen only by the listed importer: the import gets its own patched copy of the
// module (same path plus ?<query>, so its relative imports still resolve); every other importer gets the file as it is.
// If the team changes the line, the concept story shows dev's behaviour and the build prints a warning: these stories
// live on main, where a team change must never break the whole Storybook, which is public.
const CONCEPT_PATCHES = [
  {
    // concept: the field's placeholder stays while the field is empty, also with focus
    importers: ['src/[fsd]/stories/concepts/chat/ConceptChatInput.jsx'],
    source: 'src/ComponentsLib/Chat/UserInput',
    query: 'concept-placeholder',
    from: "placeholder={isFocused ? '' : input?.placeholder}",
    to: 'placeholder={input?.placeholder /* concept: stays with focus (dev hides it) */}',
  },
  {
    // concept: ChatBox hands the field what the concept needs, as two one-line edits: the chat's values for the ring's
    // card (as ParticipantsWrapper gives the ring); onShowToolkitEditor, so the pencil of a toolkit in «who answers» opens
    // its editor, and the page's editingToolkit and selected managers for the rows of that list
    importers: ['src/[fsd]/features/chat/ui/chat-box/index.js'],
    source: 'src/[fsd]/features/chat/ui/chat-box/ChatBox',
    query: 'concept-chat-box',
    edits: [
      {
        from: 'internal_tools={activeConversation?.meta?.internal_tools || []}',
        to: [
          'internal_tools={activeConversation?.meta?.internal_tools || []}',
          'contextStrategy={activeConversation?.meta?.context_strategy || {}}',
          'setActiveConversation={setActiveConversation}',
          "conversationInstructions={activeConversation?.instructions || ''}",
          'persona={activeConversation?.meta?.persona}',
        ].join(' '),
      },
      {
        from: 'onShowParticipantsList={onShowParticipantsList}',
        to: [
          'onShowParticipantsList={onShowParticipantsList}',
          'onShowToolkitEditor={onShowToolkitEditor /* concept */}',
          'editingToolkit={props.editingToolkit}',
          'selectedManager={props.selectedManager}',
          'newConversationSelectedManager={props.newConversationSelectedManager}',
        ].join(' '),
      },
    ],
  },
  {
    // concept: the «who answers» list draws the panel's rows and opens their editors, so the chat page hands ChatBox
    // (a saved chat) and NewConversationView (a new chat) what it hands the panel
    importers: ['src/pages/NewChat/index.jsx'],
    source: 'src/pages/NewChat/NewChat',
    query: 'concept-new-chat',
    edits: [
      {
        from: 'showParticipantsWelcome',
        to: [
          'showParticipantsWelcome',
          'editingToolkit={editingToolkit}',
          'selectedManager={selectedManager}',
          'newConversationSelectedManager={newConversationSelectedManager}',
        ].join(' '),
      },
      {
        // the first one is NewConversationView's
        from: 'onShowAgentEditor={onEditAgent}',
        to: [
          'onShowAgentEditor={onEditAgent}',
          'onShowToolkitEditor={onEditToolkit}',
          'editingToolkit={editingToolkit}',
          'newConversationSelectedManager={newConversationSelectedManager}',
        ].join(' '),
      },
      // concept «chat access»: a header over the chat column — its name and the access control (ConceptChatHeaderSlot
      // draws it only in a story with `chatAccess`; every other story gets nothing here)
      {
        from: "import { ChatBox } from '@/[fsd]/features/chat/ui';",
        to: [
          "import { ChatBox } from '@/[fsd]/features/chat/ui';",
          "import ConceptChatHeaderSlot from '@/[fsd]/stories/concepts/chat/ConceptChatHeaderSlot';",
        ].join(' '),
      },
      {
        from: '<Box sx={styles.splitChatWrapper}>',
        to: [
          '<Box sx={styles.splitChatWrapper}>',
          '<ConceptChatHeaderSlot conversation={activeConversation} onAccessSaved={handleRestrictAccessSuccess} />',
        ].join(' '),
      },
    ],
  },
  {
    // concept «chat access»: dev's Share Chat window as the header's control opens it — the title «Chat Access», the tabs
    // «Teammates» and «External links»; the chats list and the Participants panel keep dev's texts
    importers: ['src/[fsd]/stories/concepts/chat/ConceptShareChatModal.jsx'],
    source: 'src/[fsd]/features/chat/conversation-list/ui/share/ShareChatModal',
    query: 'concept-chat-access',
    edits: [
      { from: '        Share Chat\n', to: '        Chat Access\n' },
      { from: 'label="Team"', to: 'label="Teammates"' },
      { from: '                  Externally\n', to: '                  External links\n' },
      // the Teammates tab's copy button: the library's icon + label button (iconLabel, as ChatImportButton), «Copy team
      // link», in place of dev's round icon-only secondary one; its icon takes the label's colour
      {
        from: 'aria-label="Copy link"\n            variant={BUTTON_VARIANTS.secondary}\n            size="small"',
        to: 'variant={BUTTON_VARIANTS.iconLabel}',
      },
      {
        from: '            onClick={handleCopyChatLink}\n            sx={styles.copyButton}\n          />',
        to: '            onClick={handleCopyChatLink}\n            sx={styles.copyButton}\n          >\n            Copy team link\n          </Button.BaseBtn>',
      },
      {
        from: "  copyButton: ({ palette }) => ({\n    '& svg path': { fill: palette.icon.secondary },",
        to: "  copyButton: ({ palette }) => ({\n    '& svg path': { fill: 'currentColor' },",
      },
    ],
  },
  {
    // concept: NewConversationView takes those three and hands them to the field
    importers: ['src/pages/NewChat/NewChat.jsx'],
    source: 'src/pages/NewChat/NewConversationView',
    query: 'concept-new-conversation',
    edits: [
      {
        from: 'addNewParticipants,',
        to: 'addNewParticipants, onShowToolkitEditor, editingToolkit, newConversationSelectedManager,',
      },
      {
        from: 'onShowParticipantsList={onShowParticipantsList}',
        to: [
          'onShowParticipantsList={onShowParticipantsList}',
          'onShowToolkitEditor={onShowToolkitEditor}',
          'editingToolkit={editingToolkit}',
          'newConversationSelectedManager={newConversationSelectedManager}',
        ].join(' '),
      },
    ],
  },
  {
    // a row's version label gets a class, so the «who answers» list can give it room (the panel caps it at 2.5rem,
    // «v3-strict-review» shows as «v3-s…»); the panel keeps the cap
    importers: ['src/[fsd]/features/chat/participants/ui/expanded-participants/ParticipantItem.jsx'],
    source: 'src/[fsd]/features/chat/participants/ui/expanded-participants/ParticipantNormalCard',
    query: 'concept-version-label',
    from: 'sx={styles.versionLabel}',
    to: 'sx={styles.versionLabel}\n                className="concept-version-label" /* concept */',
  },
  {
    // concept: a long question collapses with «Show more» / «Show less»: the question's text goes into
    // ConceptCollapsibleQuestion, which collapses only in a story that turns collapseQuestion on
    importers: ['src/[fsd]/features/chat/ui/chat-box/index.js'],
    source: 'src/[fsd]/features/chat/ui/chat-box/UserMessage',
    query: 'concept-collapse-question',
    edits: [
      {
        from: "import MessageMentionInput from './MessageMentionInput';",
        to: [
          "import MessageMentionInput from './MessageMentionInput';",
          "import ConceptCollapsibleQuestion from '@/[fsd]/stories/concepts/chat/ConceptCollapsibleQuestion';",
        ].join(' '),
      },
      { from: '{markdown ? (', to: '<ConceptCollapsibleQuestion>{markdown ? (' },
      {
        from: '{/* Also shown as a timeline pin',
        to: '</ConceptCollapsibleQuestion>{/* Also shown as a timeline pin',
      },
    ],
  },
  {
    // concept: the count badge of a collapsed participant sticks out 0.5625rem above it, and the list's .5rem
    // top padding cut its top; 0.625rem shows it whole (a point of the issue for the product code)
    importers: ['src/[fsd]/features/chat/participants/ui/ParticipantsWrapper.jsx'],
    source: 'src/[fsd]/features/chat/participants/ui/Participants',
    query: 'concept-participants-badge',
    from: "paddingTop: !collapsed || isSmallWindow ? '0rem' : '.5rem',",
    to: "paddingTop: !collapsed || isSmallWindow ? '0rem' : '0.625rem', /* concept: the count badge is not cut */",
  },
  {
    // concept: the «+» lists show each kind's total («All agents · 116», «Scroll for more · 20 of 116»), so the
    // concept's copy of useApplicationSubmenu gets the API's totals from the team's useDropdownData
    importers: ['src/[fsd]/stories/concepts/chat/useConceptPlusSubmenu.hooks.js'],
    source: 'src/[fsd]/features/chat/lib/hooks/chat-button/useDropdownData.hooks',
    query: 'concept-totals',
    from: '// Agents (combined regular + public)',
    to: [
      'totals: {',
      'agents: (agentsData?.total || 0) + (publicAgentsData?.total || 0),',
      'pipelines: pipelinesData?.total || 0,',
      'toolkits: toolkitsData?.total || 0,',
      'mcps: mcpsData?.total || 0,',
      '}, // Agents (combined regular + public)',
    ].join(' '),
  },
];

const matches = (list, source, importer) => {
  const file = decodeURIComponent(importer.split('?')[0]);
  // Vite's own alias plugin runs first, so '@/…' arrives here as an absolute path: compare by the path's end
  const raw = decodeURIComponent(source).replace(/\.jsx?$/, '');
  const target = raw.startsWith('.') ? path.posix.join(path.posix.dirname(file), raw) : raw;
  return list.find(
    s =>
      (target === s.source || target.endsWith(`/${s.source}`)) &&
      s.importers.some(i => file.endsWith(`/${i}`)),
  );
};

const conceptSwaps = () => ({
  name: 'concept-swaps',
  enforce: 'pre',
  resolveId(source, importer) {
    if (!importer) return null;
    const swap = matches(CONCEPT_SWAPS, source, importer);
    if (swap) return path.join(ROOT, swap.to);
    const patch = matches(CONCEPT_PATCHES, source, importer);
    return patch ? `${path.join(ROOT, patch.source)}.jsx?${patch.query}` : null;
  },
  async load(id) {
    const [file, query] = id.split('?');
    const patch = query && CONCEPT_PATCHES.find(p => p.query === query);
    if (!patch) return null;
    const { readFile } = await import('node:fs/promises');
    const code = await readFile(file, 'utf8');
    // all edits or none: a later edit may use names an earlier one adds
    const edits = patch.edits ?? [patch];
    const missing = edits.filter(({ from }) => !code.includes(from));
    if (missing.length) {
      missing.forEach(({ from }) =>
        console.warn(
          `concept-swaps: ${patch.source}.jsx no longer has «${from}»; the concept story shows dev's file, update CONCEPT_PATCHES`,
        ),
      );
      return code;
    }
    return edits.reduce((patched, { from, to }) => patched.replace(from, to), code);
  },
});

/** @type { import('@storybook/react-vite').StorybookConfig } */
const config = {
  stories: ['../src/**/*.stories.@(js|jsx|ts|tsx)'],
  addons: [
    {
      name: '@storybook/addon-docs',
      options: {
        configureJSX: true,
        babelOptions: {},
        sourceLoaderOptions: null,
        transcludeMarkdown: true,
      },
    },
    '@chromatic-com/storybook',
  ],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  docs: {
    defaultName: 'Documentation',
  },
  core: {
    // No «what's new» pop-ups in the sidebar
    disableWhatsNewNotifications: true,
  },
  features: {
    // No git-based «new / changed story» markers in the sidebar
    changeDetection: false,
    // No «Get started» onboarding checklist in the sidebar and the menu
    sidebarOnboardingChecklist: false,
    menuOnboardingChecklist: false,
  },
  typescript: {
    check: false,
    reactDocgen: 'react-docgen-typescript',
    reactDocgenTypescriptOptions: {
      shouldExtractLiteralValuesFromEnum: true,
      shouldRemoveUndefinedFromOptional: true,
      propFilter: prop => (prop.parent ? !/node_modules/.test(prop.parent.fileName) : true),
    },
  },
  viteFinal: async viteConfig => {
    // Merge custom configuration into the default config
    const { mergeConfig } = await import('vite');

    return mergeConfig(viteConfig, {
      // Add any custom Vite configuration here if needed
      define: {
        global: 'globalThis',
      },
      plugins: [
        // Versions of the saved story screenshots from git, for the stories' compare view
        screenshotHistory(ROOT),
        conceptSwaps(),
      ],
    });
  },
};

export default config;
