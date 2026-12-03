import path from 'node:path';
import { fileURLToPath } from 'url';

import { screenshotHistory } from './screenshotHistory.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// Concept stories show the team's real screen with one part replaced, without editing product files: an import listed
// here is redirected to a switch in src/[fsd]/stories/concepts/<concept>/swaps/. The switch renders the team's own code
// everywhere, and the concept copy only inside the concept's swap provider, so every other story stays as it is.
// Storybook only; the app's Vite config is not touched.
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
  // catalog, Yours and Team: the Agents project list gets cards with a description and the new filter panel
  {
    importers: ['src/[fsd]/pages/agent/AgentsPage.jsx'],
    source: 'src/pages/Applications/PrivateAgentsList',
    to: 'src/[fsd]/stories/concepts/catalog/swaps/PrivateAgentsList.swap.jsx',
  },
  // catalog, Team: the number on the filter button also counts «Created by»
  {
    importers: ['src/[fsd]/widgets/section-page/lib/hooks/index.js'],
    specifier: './useSectionFilterCount.hooks',
    source: 'src/[fsd]/widgets/section-page/lib/hooks/useSectionFilterCount.hooks',
    to: 'src/[fsd]/stories/concepts/catalog/swaps/useSectionFilterCount.swap.hooks.js',
  },
  // catalog, Yours and Team: the filter panel as wide as the Discover rail, the list takes the freed width
  {
    importers: [
      'src/components/CardList.jsx',
      'src/components/RightPanel.jsx',
      'src/components/DataCards.jsx',
      'src/components/EmptyListBox.jsx',
      'src/[fsd]/widgets/data-table/ui/DataTable.jsx',
    ],
    source: 'src/common/constants',
    to: 'src/[fsd]/stories/concepts/catalog/swaps/panelWidth.swap.js',
  },
  // catalog, Discover: the rail on the page's ground, without the vertical line, as the Yours filter panel
  {
    importers: ['src/[fsd]/shared/ui/category/index.js'],
    specifier: './CatalogBody',
    source: 'src/[fsd]/shared/ui/category/CatalogBody',
    to: 'src/[fsd]/stories/concepts/catalog/swaps/CatalogBody.swap.jsx',
  },
  // catalog, Discover: the Agents page's Discover tab becomes one list of rows, a filter column and a side card
  {
    importers: ['src/[fsd]/pages/agent/AgentsPage.jsx'],
    source: 'src/[fsd]/features/agent-hub/ui',
    to: 'src/[fsd]/stories/concepts/catalog/swaps/AgentsTab.swap.jsx',
  },
  // catalog, Discover: the Skills page's Discover tab becomes the agents' list of rows, filter column and side card
  {
    importers: ['src/[fsd]/pages/skills/Skills.jsx'],
    source: 'src/[fsd]/features/skill-hub/ui',
    to: 'src/[fsd]/stories/concepts/catalog/swaps/SkillsTab.swap.jsx',
  },
  // catalog, Skills Yours and Team: the Skills project list gets the shared card, «Used by» and the filter panel
  {
    importers: ['src/[fsd]/features/skill/ui/index.js'],
    specifier: './PrivateSkillsList',
    source: 'src/[fsd]/features/skill/ui/PrivateSkillsList',
    to: 'src/[fsd]/stories/concepts/catalog/swaps/PrivateSkillsList.swap.jsx',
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
  {
    // concept: «Clear all» of the Discover list also empties the search, so the page hands its search setter to the
    // Discover tab (a prop the team's AgentsTab ignores)
    importers: ['src/[fsd]/widgets/section-page/ui/index.js'],
    source: 'src/[fsd]/widgets/section-page/ui/SectionPage',
    query: 'concept-discover-query',
    from: 'onFilterCountChange: setDiscoverFilterCount,',
    to: 'onFilterCountChange: setDiscoverFilterCount, onQueryChange: setDiscoverQuery /* concept */,',
  },
  {
    // concept: … and AgentsPage passes it on to the tab
    importers: ['src/[fsd]/app/routes/ProtectedRoutes.jsx'],
    source: 'src/[fsd]/pages/agent/AgentsPage',
    // its own query: load() finds a patch by it, and a shared one would apply SectionPage's edit here
    query: 'concept-discover-query-page',
    edits: [
      {
        from: '({ query, showFilters, onFilterCountChange }) => (',
        to: '({ query, showFilters, onFilterCountChange, onQueryChange }) => (',
      },
      {
        from: 'onSelectedCategoriesChange={onFilterCountChange}',
        to: 'onSelectedCategoriesChange={onFilterCountChange}\n        onQueryChange={onQueryChange} /* concept */',
      },
    ],
  },
  {
    // concept: … and the Skills page passes it on to its Discover tab, as AgentsPage
    importers: ['src/[fsd]/app/routes/ProtectedRoutes.jsx'],
    source: 'src/[fsd]/pages/skills/Skills',
    query: 'concept-discover-query-skills',
    edits: [
      {
        from: '({ query, showFilters, onFilterCountChange }) => (',
        to: '({ query, showFilters, onFilterCountChange, onQueryChange }) => (',
      },
      {
        from: 'onSelectedCategoriesChange={onFilterCountChange}',
        to: 'onSelectedCategoriesChange={onFilterCountChange}\n        onQueryChange={onQueryChange} /* concept */',
      },
    ],
  },
  {
    // catalog: the card of agents and skills in Yours and Team. Its top right corner takes what the list hands in (a
    // skill: the agents that use it); Published moves to the author row, where Forked was; Forked leaves the card
    importers: ['src/[fsd]/stories/concepts/catalog/ConceptEntityCard.jsx'],
    source: 'src/[fsd]/widgets/entity-card/ui/EntityCard',
    query: 'concept-entity-card',
    edits: [
      {
        from: [
          "                {(((status === 'published' || status === 'embedded') && isApplicationCard(type)) ||",
          '                  (hasPublishedVersion && isSkillCard(type))) && (',
          '                  <StyledTooltip',
          '                    placement="top"',
          "                    title={status === 'embedded' ? 'Embedded' : 'Published'}",
          '                  >',
          '                    <Box sx={styles.publishIconContainer}>',
          "                      <PublishIcon sx={{ fontSize: '1rem' }} />",
          '                    </Box>',
          '                  </StyledTooltip>',
          '                )}',
        ].join('\n'),
        to: '{props.conceptTopRight /* concept */}',
      },
      {
        from: 'const showForkedFromLink = isForked && (isOnApplicationsPage || isOnSkillsPage || isOnPipelinesPage);',
        to: [
          'const showForkedFromLink = /* concept: Published in its place */',
          "((status === 'published' || status === 'embedded') && isApplicationCard(type)) ||",
          '(hasPublishedVersion && isSkillCard(type));',
        ].join(' '),
      },
      {
        from: [
          '                    <IconLinkWithToolTip',
          '                      meta={meta}',
          '                      type={getEntityTypeByCardType(type)}',
          '                      disabled',
          '                    />',
        ].join('\n'),
        to: [
          "<StyledTooltip placement=\"top\" title={status === 'embedded' ? 'Embedded' : 'Published'}>",
          '<Box sx={styles.publishIconContainer}>',
          "<PublishIcon sx={{ fontSize: '1rem' }} />",
          '</Box>',
          '</StyledTooltip>',
        ].join(''),
      },
      {
        // in the author row the dividers space it
        from: "    marginRight: '0.25rem',\n    svg: { path: { fill: `${palette.icon.success} !important` } },",
        to: '    svg: { path: { fill: `${palette.icon.success} !important` } },',
      },
    ],
  },
  {
    // catalog, Skills Yours: the list request also sends «Used by» › Not in any agent (not_in_agents in the address)
    importers: ['src/[fsd]/stories/concepts/catalog/ConceptSkillsList.jsx'],
    source: 'src/[fsd]/features/skill/lib/hooks/useLoadSkills.hooks',
    ext: '.js',
    query: 'concept-not-in-agents',
    edits: [
      {
        from: "import { useAuthorIdFromUrl, usePageQuery } from '@/[fsd]/shared/lib/hooks';",
        to: "import { useAuthorIdFromUrl, usePageQuery } from '@/[fsd]/shared/lib/hooks'; import { useSearchParams } from 'react-router-dom';",
      },
      {
        from: 'const authorId = useAuthorIdFromUrl();',
        to: "const authorId = useAuthorIdFromUrl(); const [searchParams] = useSearchParams(); const notInAgents = searchParams.get('not_in_agents') === 'true' || undefined;",
      },
      {
        from: 'ids: folderEntityIds || undefined,',
        to: 'ids: folderEntityIds || undefined, not_in_agents: notInAgents,',
      },
    ],
  },
  {
    // catalog, Skills Yours and Team, table: «Used by» (the number of agents) after the name, for rows that carry it
    importers: ['src/[fsd]/widgets/data-table/index.js'],
    source: 'src/[fsd]/widgets/data-table/ui/DataTable',
    query: 'concept-used-by-column',
    edits: [
      {
        from: "    baseColumns.push(\n      {\n        id: 'cardType',",
        to: [
          '    if (data.some(row => row?.used_by)) /* concept */',
          "      baseColumns.push({ id: 'used_by', label: 'Used by', width: 84, noSort: true,",
          '        format: value => <Typography variant="bodyMedium" component="span">{value?.length || \'–\'}</Typography> });',
          "    baseColumns.push(\n      {\n        id: 'cardType',",
        ].join('\n'),
      },
      {
        from: '    uniqueAuthorsCount,\n    isSinglePage,\n  ]);',
        to: '    uniqueAuthorsCount,\n    isSinglePage,\n    data,\n  ]);',
      },
    ],
  },
  // catalog, skill delete: the dialog names the agents that use the skill (ConceptUsedByNote in the dialog's
  // extraContent), from the table row's ⋯ › Delete and from «Delete skill» on the skill page; the chat chip stays dev's
  {
    importers: [
      'src/[fsd]/widgets/data-table/ui/DataTableRow.jsx',
      'src/[fsd]/widgets/data-table/ui/DataTableActionsCell.jsx',
    ],
    source: 'src/components/DataRowAction',
    query: 'concept-delete-row',
    from: 'showExportPublish={false}',
    to: 'showExportPublish={false}\n        usedBy={data?.used_by} /* concept */',
  },
  {
    importers: ['src/components/DataRowAction.jsx'],
    source: 'src/[fsd]/features/skill/ui/SkillRowAction',
    query: 'concept-delete-row-menu',
    edits: [
      {
        from: "import { DisabledPublishMenuItem, SkillDeleteActionWithDialog, SkillRowMenuItem } from './skill-row-action';",
        to: "import { DisabledPublishMenuItem, SkillDeleteActionWithDialog, SkillRowMenuItem } from './skill-row-action'; import ConceptUsedByNote from '@/[fsd]/stories/concepts/catalog/ConceptUsedByNote';",
      },
      {
        from: 'name={skillName}',
        to: 'name={skillName}\n            extraContent={<ConceptUsedByNote agents={props.usedBy} /> /* concept */}',
      },
    ],
  },
  {
    importers: ['src/[fsd]/features/skill/ui/skill-row-action/index.js'],
    source: 'src/[fsd]/features/skill/ui/skill-row-action/SkillDeleteActionWithDialog',
    query: 'concept-delete-row-dialog',
    from: 'shouldRequestInputName',
    to: 'shouldRequestInputName\n        extraContent={props.extraContent} /* concept */',
  },
  {
    importers: ['src/[fsd]/app/routes/ProtectedRoutes.jsx'],
    source: 'src/[fsd]/pages/skills/EditSkill',
    query: 'concept-delete-skill-page',
    from: 'skillName={data?.name}',
    to: 'skillName={data?.name}\n                  usedBy={data?.used_by} /* concept */',
  },
  {
    importers: ['src/[fsd]/features/skill/ui/index.js'],
    source: 'src/[fsd]/features/skill/ui/SkillControls',
    query: 'concept-delete-skill-menu',
    edits: [
      {
        from: "import { useDeleteSkillMutation } from '../api';",
        to: "import { useDeleteSkillMutation } from '../api'; import ConceptUsedByNote from '@/[fsd]/stories/concepts/catalog/ConceptUsedByNote';",
      },
      {
        from: "          confirmButtonTitle: 'Delete',\n          onConfirm: onDeleteSkill,",
        to: "          confirmButtonTitle: 'Delete',\n          onConfirm: onDeleteSkill,\n          extraContent: <ConceptUsedByNote agents={props.usedBy} />, // concept",
      },
      {
        from: '      onDeleteSkill,\n      canDeleteVersion,',
        to: '      onDeleteSkill,\n      props.usedBy,\n      canDeleteVersion,',
      },
    ],
  },
];

const matches = (list, source, importer) => {
  const file = decodeURIComponent(importer.split('?')[0]);
  // Vite's own alias plugin runs first, so '@/…' arrives here as an absolute path: compare by the path's end
  const raw = decodeURIComponent(source).replace(/\.jsx?$/, '');
  const target = raw.startsWith('.') ? path.posix.join(path.posix.dirname(file), raw) : raw;
  return list.find(
    s =>
      (target === s.source || target.endsWith(`/${s.source}`) || (s.specifier && raw === s.specifier)) &&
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
    return patch ? `${path.join(ROOT, patch.source)}${patch.ext ?? '.jsx'}?${patch.query}` : null;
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
          `concept-swaps: ${patch.source}${patch.ext ?? '.jsx'} no longer has «${from}»; the concept story shows dev's file, update CONCEPT_PATCHES`,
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
