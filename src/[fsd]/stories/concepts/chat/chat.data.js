// Sample answers for the chat concept stories: a project with agents, pipelines, toolkits and models, the chat list, one
// chat with a question and an answer, its context status. Not wired to the backend; the shapes are the API's.
import { PERMISSIONS, PUBLIC_PROJECT_ID } from '@/common/constants';

const PROJECT_ID = 42;
const USER = {
  id: 1,
  name: 'George Smith',
  email: 'george_smith@example.com',
  personal_project_id: 7,
};

const flatten = value => (typeof value === 'string' ? [value] : Object.values(value).flatMap(flatten));
const ALL_PERMISSIONS = flatten(PERMISSIONS);

const entity = (id, name, project_id, description = '') => ({
  id,
  name,
  description,
  icon_meta: {},
  project_id,
  versions: [],
});

// what the chat's panels ask about each participant (its details, versions, variables). An agent's first
// version id is id * 100 + 1 («latest»); Jira Helper has four, and the chat pins v3-strict-review
const version = (id, name, status = 'draft') => ({ id, name, status, created_at: '2026-11-04T10:00:00Z' });
const VERSIONS = {
  11: [
    version(1101, 'latest', 'published'),
    version(1104, 'v3-strict-review'),
    version(1103, 'v3'),
    version(1102, 'v2'),
  ],
};
const versionsOf = id => VERSIONS[id] || [version(id * 100 + 1, 'latest', 'published')];
const VARIABLES = [{ name: 'project_key', value: 'BUGS' }];
const pinnedVersion = id => (id === 11 ? 1104 : id * 100 + 1);
const details = (row, { agent_type = 'chat', variables = VARIABLES } = {}) => {
  const versions = versionsOf(row.id);
  const pinned = versions.find(v => v.id === pinnedVersion(row.id)) || versions[0];
  return {
    ...row,
    versions,
    version_details: {
      ...pinned,
      agent_type,
      variables,
      tools: [],
      llm_settings: { model_name: 'gpt-5', model_project_id: PROJECT_ID },
    },
  };
};

// A project's real volume (up to ~100 items of a kind): a few named items, then generated ones, so the «+» lists load by 20
const AREAS = [
  'Release',
  'Sprint',
  'Incident',
  'Onboarding',
  'Security',
  'API',
  'Docs',
  'Backlog',
  'Customer',
];
const ROLES = {
  Helper: 'Answers questions about % work',
  Reviewer: 'Reviews % changes against the team rules',
  Analyst: 'Finds trends in % data',
  Planner: 'Plans % work for the sprint',
  Assistant: 'Drafts % messages and updates',
};
const FLOWS = {
  Flow: 'Runs the % checklist step by step',
  Sync: 'Keeps % items in sync between Jira and Confluence',
  'Weekly Report': 'Builds the weekly % report',
};
const generated = (firstId, roles, count, make) =>
  Array.from({ length: count }, (_, i) => {
    const area = AREAS[i % AREAS.length];
    const role = Object.keys(roles)[Math.floor(i / AREAS.length) % Object.keys(roles).length];
    const words = area === area.toUpperCase() ? area : area.toLowerCase();
    return make(firstId + i, `${area} ${role}`, roles[role].replaceAll('%', words));
  });

const PROJECT_AGENTS = [
  entity(11, 'Jira Helper', PROJECT_ID, 'Creates and updates Jira tickets from the chat'),
  entity(12, 'Release Notes Writer', PROJECT_ID, 'Turns merged pull requests into release notes'),
  entity(13, 'UX Design Analyst', PROJECT_ID, 'Reviews screens against the design rules'),
  ...generated(200, ROLES, 40, (id, name, description) => entity(id, name, PROJECT_ID, description)),
];
const PIPELINES = [
  entity(31, 'Design Review Flow', PROJECT_ID, 'Checks a Figma frame, then files issues'),
  entity(32, 'Release Flow', PROJECT_ID, 'Runs the release checklist step by step'),
  ...generated(300, FLOWS, 12, (id, name, description) => entity(id, name, PROJECT_ID, description)),
];
const toolkit = (id, name, type, description = '', meta) => ({
  id,
  name,
  toolkit_name: name,
  type,
  description,
  settings: {},
  project_id: PROJECT_ID,
  ...(meta && { meta }),
});
const TOOLKITS = [
  toolkit(41, 'Jira', 'jira', 'Search, create and update issues in BUGS'),
  toolkit(42, 'Confluence', 'confluence', 'Read and write pages of the team space'),
  toolkit(43, 'GitHub', 'github', 'Read pull requests and files of EliteaUI'),
  toolkit(44, 'Slack', 'slack', 'Post to and read the team channels'),
  toolkit(45, 'SharePoint', 'sharepoint', 'Read documents of the project site'),
  toolkit(46, 'Figma', 'figma', 'Read frames and comments of the design files'),
  toolkit(47, 'GitLab', 'gitlab', 'Read merge requests of the platform repos'),
  toolkit(48, 'Billing API', 'openapi', 'Reads invoices and plans through the billing OpenAPI'),
];
// SharePoint (45) and Billing API (48) sign in with OAuth, and the user has not signed in in this browser: their
// rows in «Toolkits & MCP» ask to log in. SharePoint keeps a reference
// to a saved credential (answered by /configurations/configurations/), the OpenAPI toolkit keeps the endpoint inline.
const SHAREPOINT_ID = 45;
const OPENAPI_ID = 48;
const OAUTH_ENDPOINT = 'https://login.example.com/.well-known/openid-configuration';
const SHAREPOINT_CREDENTIAL = {
  uuid: 'sp-project-site',
  elitea_title: 'project-site',
  data: {
    site_url: 'https://example.sharepoint.com/sites/project',
    oauth_discovery_endpoint: OAUTH_ENDPOINT,
  },
};
const MCPS = [
  toolkit(51, 'Playwright', 'mcp', 'Opens pages in a browser and checks them', { mcp: true }),
  toolkit(52, 'Sentry', 'mcp', 'Reads errors and releases of the app', { mcp: true }),
];
const PUBLIC_AGENTS = [
  entity(21, 'Code Review Assistant', PUBLIC_PROJECT_ID, 'Comments on a pull request diff'),
  entity(22, 'UX Design Analyst', PUBLIC_PROJECT_ID, 'Design review for any AI platform, generic rules'),
  entity(23, 'SQL Query Helper', PUBLIC_PROJECT_ID, 'Writes and explains SQL for the analytics warehouse'),
];
const OWN_SKILLS = [
  entity(
    61,
    'design-review',
    PROJECT_ID,
    'Checks a screen or a pull request against the ELITEA design rules',
  ),
  entity(62, 'release-notes', PROJECT_ID, 'Turns merged pull requests into release notes'),
  entity(63, 'bug-triage', PROJECT_ID, 'Sorts new bugs by component and priority'),
];
const CATALOG_SKILLS = [
  entity(71, 'test-cases', PUBLIC_PROJECT_ID, 'Builds test cases from a user story'),
  entity(72, 'meeting-notes', PUBLIC_PROJECT_ID, 'Writes notes and action items from a transcript'),
];

const byQuery = (url, rows) => {
  const q = (new URL(url, 'http://x').searchParams.get('query') || '').toLowerCase();
  return q ? rows.filter(r => r.name.toLowerCase().includes(q)) : rows;
};
// one page of a list, as the API pages it (limit, offset); total counts every matching row
const list = (rows, url) => {
  const params = url ? new URL(url, 'http://x').searchParams : new URLSearchParams();
  const offset = Number(params.get('offset') || 0);
  const limit = Number(params.get('limit') || rows.length);
  return { rows: rows.slice(offset, offset + limit), total: rows.length };
};

// A shared model with a 400K window: the Context management card reads Balanced 272K / Full 400K, as in the prototype.
// display_name = name: the answer's header shows the model's name, the button its display name — one word on screen
const MODEL = {
  id: 1,
  name: 'gpt-5',
  display_name: 'gpt-5',
  project_id: PROJECT_ID,
  default: true,
  shared: true,
  context_window: 400000,
  supports_reasoning: true,
  supports_vision: true,
};
// the model list — Auto (auto routing on, as on dev) and a few models with their capabilities
const model = (id, name, extra = {}) => ({
  id,
  name,
  display_name: name,
  project_id: PROJECT_ID,
  shared: true,
  context_window: 200000,
  ...extra,
});
const MODELS = [
  MODEL,
  model(2, 'gpt-5-mini', { supports_vision: true }),
  model(3, 'claude-sonnet-4-5', { supports_reasoning: true, supports_vision: true }),
  model(4, 'gemini-2.5-pro', { supports_reasoning: true, supports_vision: true, context_window: 1000000 }),
];
const AUTO_ROUTING = {
  enabled: true,
  readiness: { ready: true },
  profile_ref: 'default',
  limits: { context_window: 200000 },
};

// The chat of the stories: one question, one answer from the model (the prototype's «chat after one message»)
export const CHAT_ID = 101;
export const MESSAGES_CHAT_ID = 105;
const QUESTION = 'find the latest news about the Jira API';
const ANSWER =
  'I can’t search the Internet in this chat, so this answer comes from what I already know and may be out of date. ' +
  'The Jira Cloud REST API v3 is the current version; v2 endpoints still work but new features land in v3 first.';

const minutesAgo = minutes =>
  new Date(Date.now() - minutes * 60 * 1000).toISOString().replace('T', ' ').replace(/\..+$/, '');

const conversation = (id, name, daysAgo, is_private = true) => {
  const date = new Date(Date.now() - daysAgo * 24 * 3600 * 1000).toISOString();
  return {
    id,
    uuid: `conv-${id}`,
    name,
    is_private,
    participants: [],
    owner_id: USER.id,
    created_at: date,
    updated_at: date,
  };
};

const FOLDERS = {
  date_groups: [
    {
      name: 'today',
      conversations: [
        // different times (0, ~1 h, ~2 h ago): with one time for all, the list order changed from story to story
        conversation(MESSAGES_CHAT_ID, 'Bug triage', 0.02),
        conversation(CHAT_ID, QUESTION, 0),
        conversation(102, 'Release planning', 0.04),
        conversation(103, 'Review the MCP page', 0.08, false),
      ],
      total: 4,
    },
    { name: 'this_week', conversations: [conversation(104, 'Sprint 42 bugs', 1)], total: 1 },
  ],
  folders: [],
  pinned: { conversations: [] },
};

const USER_PARTICIPANT = {
  id: 1,
  entity_name: 'user',
  entity_meta: { id: USER.id, email: USER.email },
  meta: { user_name: USER.name },
};
const MODEL_PARTICIPANT = {
  id: 2,
  entity_name: 'llm',
  entity_meta: { model_name: MODEL.name, project_id: PROJECT_ID },
  entity_settings: { model_name: MODEL.name, model_project_id: PROJECT_ID },
  meta: { name: MODEL.display_name },
};

// The chat «Sprint 42 bugs» with something of every kind, as the prototype's full chat (?state=full): 3 agents (one
// from Catalog), 1 pipeline, 2 skills, 5 toolkits, 1 MCP; the modules Web Search and Elitea Builder are on
export const FULL_CHAT_ID = 104;
const participant = (id, entity_name, row, extra = {}) => ({
  id,
  entity_name,
  entity_meta: { id: row.id, project_id: row.project_id },
  // an agent, pipeline or skill is pinned to a version (as on dev); toolkits have none
  entity_settings: entity_name === 'toolkit' ? {} : { version_id: pinnedVersion(row.id) },
  meta: { name: row.name },
  ...extra,
});
const FULL_PARTICIPANTS = [
  participant(3, 'application', PROJECT_AGENTS[0]),
  participant(4, 'application', PROJECT_AGENTS[2]),
  participant(5, 'application', PUBLIC_AGENTS[0]),
  participant(6, 'application', PIPELINES[0], {
    entity_settings: { agent_type: 'pipeline', version_id: pinnedVersion(PIPELINES[0].id) },
  }),
  participant(7, 'skill', OWN_SKILLS[0]),
  participant(8, 'skill', CATALOG_SKILLS[0]),
  participant(9, 'toolkit', TOOLKITS[0]),
  participant(10, 'toolkit', TOOLKITS[1]),
  participant(11, 'toolkit', TOOLKITS[2]),
  participant(13, 'toolkit', TOOLKITS[4], { entity_settings: { toolkit_type: 'sharepoint' } }),
  participant(14, 'toolkit', TOOLKITS[7], { entity_settings: { toolkit_type: 'openapi' } }),
  // a remote MCP carries toolkit_type «mcp», as on dev: the chat then knows the user is logged out of it (no token in
  // this browser) and the row asks to log in — «Log in» on the row in the «who answers» list
  participant(12, 'toolkit', MCPS[0], {
    entity_settings: { toolkit_type: 'mcp' },
    meta: { name: MCPS[0].name, mcp: true },
  }),
];

const textItem = (id, content) => ({
  id,
  uuid: `item-${id}`,
  order_index: 0,
  item_type: 'text_message',
  item_details: { id, content, item_type: 'text_message' },
  meta: {},
});

const CHAT_DETAILS = {
  ...conversation(CHAT_ID, QUESTION, 0),
  participants: [USER_PARTICIPANT, MODEL_PARTICIPANT],
  instructions: '',
  meta: { context_strategy: { context_window_mode: 'balanced' } },
  message_groups: [
    {
      id: 1001,
      uuid: 'msg-1001',
      created_at: minutesAgo(3),
      author_participant_id: USER_PARTICIPANT.id,
      sent_to_id: MODEL_PARTICIPANT.id,
      message_items: [textItem(5001, QUESTION)],
      meta: {},
    },
    {
      id: 1002,
      uuid: 'msg-1002',
      created_at: minutesAgo(2),
      author_participant_id: MODEL_PARTICIPANT.id,
      reply_to_id: 1001,
      message_items: [textItem(5002, ANSWER)],
      meta: {},
    },
  ],
  total_message_groups: 2,
};

const FULL_QUESTION = 'File the new bugs from the sprint 42 triage in Jira';
const FULL_ANSWER =
  'Created 3 tickets in BUGS: BUGS-1412 “Export drops the last row”, BUGS-1413 “Date filter ignores the time ' +
  'zone”, BUGS-1414 “Empty state flickers on load”. All three are linked to release 0.4.26.';
const FULL_CHAT_DETAILS = {
  ...conversation(FULL_CHAT_ID, 'Sprint 42 bugs', 1),
  participants: [USER_PARTICIPANT, MODEL_PARTICIPANT, ...FULL_PARTICIPANTS],
  instructions: '',
  meta: {
    context_strategy: { context_window_mode: 'balanced' },
    internal_tools: ['web_search', 'elitea_builder'],
  },
  message_groups: [
    { ...CHAT_DETAILS.message_groups[0], message_items: [textItem(5101, FULL_QUESTION)] },
    { ...CHAT_DETAILS.message_groups[1], message_items: [textItem(5102, FULL_ANSWER)] },
  ],
  total_message_groups: 2,
};

// «Bug triage»: two questions and two answers, as the Figma frames 32167:82475 (5 Chat messages) and
// 31851:28727 / 28611 (4 Chat access) — a question on the right, the last answer with its actions in view.
// Who can open it: `access` of frame() — private, people (five teammates, two working external links) or team (the
// whole project, 26 people)
export const ACCESS_CHAT_ID = MESSAGES_CHAT_ID;
export const ACCESS_KINDS = { private: 'private', people: 'people', team: 'team' };
const TEAMMATES = [
  ['Olga Koval', 'olga_koval'],
  ['Pavel Moroz', 'pavel_moroz'],
  ['Marian Petru', 'marian_petru'],
  ['Anna Belova', 'anna_belova'],
  ['Dmitry Sokol', 'dmitry_sokol'],
  ['Elena Grin', 'elena_grin'],
  ['Igor Lis', 'igor_lis'],
  ['Kira Novak', 'kira_novak'],
  ['Maxim Orlov', 'maxim_orlov'],
  ['Nina Rudak', 'nina_rudak'],
  ['Oleg Tarasov', 'oleg_tarasov'],
  ['Sofia Volk', 'sofia_volk'],
  ['Andrei Lukin', 'andrei_lukin'],
  ['Bogdan Hrytsenko', 'bogdan_hrytsenko'],
  ['Clara Novikova', 'clara_novikova'],
  ['Denis Zhuk', 'denis_zhuk'],
  ['Eva Stern', 'eva_stern'],
  ['Fedor Kim', 'fedor_kim'],
  ['Galina Ross', 'galina_ross'],
  ['Hanna Lee', 'hanna_lee'],
  ['Ivan Petrov', 'ivan_petrov'],
  ['Julia Marsh', 'julia_marsh'],
  ['Kirill Volkov', 'kirill_volkov'],
  ['Lena Ford', 'lena_ford'],
  ['Mark Zaitsev', 'mark_zaitsev'],
].map(([name, login], index) => ({ id: 201 + index, name, email: `${login}@example.com` }));
// the project's people, the owner first (the users list of the window's search and of Whole team)
export const PROJECT_MEMBERS = [{ id: USER.id, name: USER.name, email: USER.email }, ...TEAMMATES];
const MESSAGES_QUESTIONS = [
  'Find the bugs from the sprint 42 triage that block the release',
  'Draft a short note for the release channel about these three',
];
// stories 5.3 and 5.4: a third question, a long one pasted from the triage notes (16 lines in a 600 px bubble), to show
// it collapsed and expanded; the answer is short, so the question stays in view when the chat opens scrolled down
const LONG_QUESTION = [
  'Here are my notes from the triage call, please turn them into a checklist for the QA team:',
  '',
  '1. BUGS-1412 Export drops the last row. Reproduce on a project with more than 100 rows, export as CSV and as XLSX, ' +
    'compare the row count with the table. Check both the personal and a team project.',
  '2. BUGS-1413 Date filter ignores the time zone. Set the browser to US Pacific, filter «yesterday», the report must ' +
    'start at midnight local time, not UTC. Also check the weekly report and the scheduled e-mail.',
  '3. BUGS-1414 Empty state flickers on load. Only on the first screen after login, slow 3G in DevTools shows it best.',
  '4. Regression: the release notes page, the export history and the audit log must still open after the fix.',
  '5. Ask Ilya whether the fix for 1413 also needs a migration for saved filters, and if it does, add a step to check ' +
    'that an old saved filter still opens with the same dates.',
  '',
  'Keep it short, one line per check, and mark which ones block the release.',
].join('\n');
const LONG_ANSWER =
  'Here is the checklist, the first five block the release:\n\n- Export of 100+ rows keeps the last row (CSV, XLSX)\n' +
  '- Date filter uses the local time zone (report, weekly, e-mail)\n- Saved filters open with the same dates\n' +
  '- Release notes, export history, audit log open\n- Empty state does not flicker on slow 3G';
const MESSAGES_ANSWERS = [
  'Three bugs block release 0.4.26:\n\n- **BUGS-1412** Export drops the last row — data loss, every export of more ' +
    'than 100 rows.\n- **BUGS-1413** Date filter ignores the time zone — reports for the US team are off by a day.\n' +
    '- **BUGS-1414** Empty state flickers on load — cosmetic, but on the first screen.\n\nThe first two need a fix ' +
    'before the release; the third can go to 0.4.27 if the team agrees.',
  'Release 0.4.26 waits for two fixes: exports of more than 100 rows drop their last row (BUGS-1412), and the date ' +
    'filter ignores the time zone (BUGS-1413). Both are in review today. The empty-state flicker (BUGS-1414) moves to ' +
    '0.4.27. We will post here when the release is out.',
];
const memberParticipant = (member, index) => ({
  id: 301 + index,
  entity_name: 'user',
  entity_meta: { id: member.id, email: member.email },
  meta: { user_name: member.name },
});
// access: who can open it (4 Chat access); longQuestion: a third, long question (5 Chat messages › 3, 4)
export const messagesChatDetails = ({ access = ACCESS_KINDS.private, longQuestion = false } = {}) => {
  const questions = longQuestion ? [...MESSAGES_QUESTIONS, LONG_QUESTION] : MESSAGES_QUESTIONS;
  const answers = longQuestion ? [...MESSAGES_ANSWERS, LONG_ANSWER] : MESSAGES_ANSWERS;
  return {
    ...conversation(MESSAGES_CHAT_ID, 'Bug triage', 0.02, access !== ACCESS_KINDS.team),
    author_id: USER.id,
    participants: [
      USER_PARTICIPANT,
      MODEL_PARTICIPANT,
      ...(access === ACCESS_KINDS.people ? TEAMMATES.slice(0, 5).map(memberParticipant) : []),
    ],
    instructions: '',
    meta: { context_strategy: { context_window_mode: 'balanced' } },
    message_groups: questions.flatMap((question, index) => [
      {
        id: 1101 + index * 2,
        uuid: `msg-${1101 + index * 2}`,
        created_at: minutesAgo(8 - index * 4),
        author_participant_id: USER_PARTICIPANT.id,
        sent_to_id: MODEL_PARTICIPANT.id,
        message_items: [textItem(5201 + index * 2, question)],
        meta: {},
      },
      {
        id: 1102 + index * 2,
        uuid: `msg-${1102 + index * 2}`,
        created_at: minutesAgo(7 - index * 4),
        author_participant_id: MODEL_PARTICIPANT.id,
        reply_to_id: 1101 + index * 2,
        message_items: [textItem(5202 + index * 2, answers[index])],
        meta: {},
      },
    ]),
    total_message_groups: questions.length * 2,
  };
};
// the answers' thinking steps, as dev's /message_traces/ lists them (convertChatConversationMessages › traceRowToStep):
// a thinking step and a tool call each, so dev's ApplicationThinkView shows «Thought for 4 secs» / «… 6 secs»
// (the first two answers; the long question's answer has none)
const SECONDS = 1000;
const traceAt = (minutes, seconds) =>
  new Date(Date.now() - minutes * 60 * 1000 + seconds * SECONDS).toISOString();
export const messagesChatTraces = () => {
  const rows = [0, 1].flatMap(index => {
    const groupId = 1102 + index * 2;
    const minutes = 7 - index * 4;
    const total = index ? 6 : 4;
    return [
      {
        id: 7001 + index * 2,
        message_group_id: groupId,
        kind: 'thinking_step',
        model_name: 'gpt-5',
        started_at: traceAt(minutes, -total),
        finished_at: traceAt(minutes, -total + 1),
        attrs: {},
      },
      {
        id: 7002 + index * 2,
        message_group_id: groupId,
        kind: 'tool',
        tool_name: index ? 'get_issue' : 'search_issues',
        started_at: traceAt(minutes, -total + 1),
        finished_at: traceAt(minutes, 0),
        attrs: { metadata: { toolkit_name: 'jira', toolkit_type: 'jira' } },
      },
    ];
  });
  return { rows, total: rows.length };
};
const daysFromNow = days =>
  new Date(Date.now() + days * 24 * 3600 * 1000).toISOString().replace(/\.\d+Z$/, 'Z');
// two working links (dev's shared_chat_links answer: token, scope, expiry, access count)
export const accessChatLinks = access =>
  access === ACCESS_KINDS.people
    ? [
        {
          token: 'link-a1',
          include_messages: true,
          include_attachments: true,
          message_group_ids: [1101, 1102],
          expires_at: daysFromNow(7),
          access_count: 2,
          created_at: daysFromNow(-1),
        },
        {
          token: 'link-b2',
          include_messages: true,
          include_attachments: true,
          message_group_ids: null,
          expires_at: daysFromNow(12),
          access_count: 5,
          created_at: daysFromNow(-4),
        },
      ]
    : [];

// Context of that chat: 7 300 of 269 280 input tokens, Balanced (the prototype's numbers after one message); the chat's
// usage totals grow with it, so a chat near the limit does not show 7 300 tokens used next to 250 000 in context
export const contextStatus = (current_tokens = 7300) => ({
  utilization: current_tokens / 269280,
  current_tokens,
  max_tokens: 269280,
  message_groups_in_context: 2,
  strategy_name: 'sliding_window',
  context_analytics: { summaries_generated: 0 },
  window_mode: 'balanced',
  window_source: 'model',
  model_window: 272000,
  effective_window: 272000,
  usable_input: 269280,
  compaction_threshold: 242352,
  safety_margin: 0,
  reserved_output: 2720,
  chat_usage: {
    input_tokens: current_tokens,
    output_tokens: Math.round((current_tokens * 620) / 7300),
    cost: Number(((current_tokens * 0.0245) / 7300).toFixed(4)),
  },
});

// An answer with an HTTP status other than 200 (storyApi answers 200 to everything; conceptScreen.frame reads the mark)
export const STATUS_MARK = '__conceptStatus';
const withStatus = (status, body) => ({ [STATUS_MARK]: status, body });

const BROKEN_TOOLKIT_ID = 43;
const PIPELINE_IDS = PIPELINES.map(p => p.id);
// the entity's id in a details path: the first number after prompt_lib (public) or the second (project/<id>/…)
const idIn = (url, isPublic) => {
  const after = new URL(url, 'http://x').pathname.split('/prompt_lib/')[1] || '';
  const numbers = after
    .split('/')
    .filter(part => /^\d+$/.test(part))
    .map(Number);
  return isPublic ? numbers[0] : numbers[1];
};
const byId = (url, rows, pipelineIds = []) => {
  const id = idIn(url, rows === PUBLIC_AGENTS || rows === CATALOG_SKILLS);
  const row = rows.find(r => r.id === id);
  return row ? details(row, { agent_type: pipelineIds.includes(id) ? 'pipeline' : 'chat' }) : {};
};
// /version/prompt_lib/<project>/<app>/<version>
const versionOf = url => {
  const parts = new URL(url, 'http://x').pathname.split('/');
  const [appId, versionId] = parts.slice(-2).map(Number);
  const v = versionsOf(appId).find(x => x.id === versionId) || versionsOf(appId)[0];
  return {
    ...v,
    variables: VARIABLES,
    tools: [],
    agent_type: PIPELINE_IDS.includes(appId) ? 'pipeline' : 'chat',
  };
};
const toolkitOf = url => {
  const row = [...TOOLKITS, ...MCPS].find(t => t.id === idIn(url));
  if (!row) return {};
  if (row.id === SHAREPOINT_ID)
    return {
      ...row,
      settings: { sharepoint_configuration: { elitea_title: SHAREPOINT_CREDENTIAL.elitea_title } },
    };
  if (row.id === OPENAPI_ID)
    return { ...row, settings: { oauth_discovery_endpoint: OAUTH_ENDPOINT, client_id: 'billing-app' } };
  return row.meta?.mcp ? { ...row, online: true, settings: { url: 'https://mcp.example.com' } } : row;
};

// SharePoint and Billing API (no sign-in) and the MCP's «mcp» type are in the full chat only in the «who answers»
// stories (story 3.4 «Fix and Log in»); stories 1.x and 2.x keep their own chat (3 toolkits)
const LOG_IN_PARTICIPANT_IDS = [13, 14];
const fullChatDetails = whoAnswers =>
  whoAnswers
    ? FULL_CHAT_DETAILS
    : {
        ...FULL_CHAT_DETAILS,
        participants: FULL_CHAT_DETAILS.participants
          .filter(p => !LOG_IN_PARTICIPANT_IDS.includes(p.id))
          .map(p => (p.id === 12 ? { ...p, entity_settings: {} } : p)),
      };

// access: who can open «Bug triage» (stories 4.x); longQuestion: its third, long question (stories 5.3, 5.4)
export const routes = ({
  context = contextStatus(),
  whoAnswers = false,
  access = ACCESS_KINDS.private,
  longQuestion = false,
} = {}) => [
  // «Bug triage» (stories 4.x and 5.x): its chat, its links, its thinking steps, the project's people (before the
  // shorter paths below)
  [
    `/conversation/prompt_lib/${PROJECT_ID}/${MESSAGES_CHAT_ID}`,
    messagesChatDetails({ access, longQuestion }),
  ],
  [`/context_analytics/prompt_lib/${PROJECT_ID}/${MESSAGES_CHAT_ID}`, context],
  [`/shared_chat_links/prompt_lib/${PROJECT_ID}/${MESSAGES_CHAT_ID}`, accessChatLinks(access)],
  [`/message_traces/prompt_lib/${PROJECT_ID}/${MESSAGES_CHAT_ID}`, messagesChatTraces],
  // the window's External links count the chat's messages from this page («All 4 messages»)
  [
    `/messages/prompt_lib/${PROJECT_ID}/${MESSAGES_CHAT_ID}`,
    () => {
      const rows = messagesChatDetails({ access, longQuestion }).message_groups;
      return { rows, total: rows.length };
    },
  ],
  ['/users/', url => list(byQuery(url, PROJECT_MEMBERS), url)],
  ['/permissions/prompt_lib/', ALL_PERMISSIONS],
  ['/author/', USER],
  [
    '/projects/project/',
    [
      { id: 7, name: 'Personal' },
      { id: PROJECT_ID, name: 'Bugs & Features' },
    ],
  ],
  ['/secrets/secrets/', []],
  ['/folder/prompt_lib/', FOLDERS],
  [`/conversation/prompt_lib/${PROJECT_ID}/${CHAT_ID}`, CHAT_DETAILS],
  [`/conversation/prompt_lib/${PROJECT_ID}/${FULL_CHAT_ID}`, fullChatDetails(whoAnswers)],
  [`/context_analytics/prompt_lib/${PROJECT_ID}/${CHAT_ID}`, context],
  [`/context_analytics/prompt_lib/${PROJECT_ID}/${FULL_CHAT_ID}`, context],
  [
    '/public_applications/prompt_lib',
    url => list(url.includes('agents_type=pipeline') ? [] : byQuery(url, PUBLIC_AGENTS), url),
  ],
  [
    '/applications/prompt_lib/',
    url => list(byQuery(url, url.includes('agents_type=pipeline') ? PIPELINES : PROJECT_AGENTS), url),
  ],
  // Billing API exists only for story 3.4: in stories 1.x and 2.x the toolkit list stays as it was (7 toolkits)
  [
    '/tools/prompt_lib/',
    url =>
      list(
        byQuery(
          url,
          url.includes('mcp=true') ? MCPS : whoAnswers ? TOOLKITS : TOOLKITS.filter(t => t.id !== OPENAPI_ID),
        ),
        url,
      ),
  ],
  ['/public_skills/prompt_lib/', url => list(byQuery(url, CATALOG_SKILLS), url)],
  ['/skills/prompt_lib/', url => list(byQuery(url, OWN_SKILLS), url)],
  // toolkit schemas: Image Creation is listed in Modules only when the image provider's toolkit type exists (as on dev)
  [
    '/toolkits/prompt_lib/',
    { ImageGenServiceProvider_ImageGen: { title: 'Image generation', properties: {} } },
  ],
  ['/platform_settings', { tool_spend: { web_search: { available: true } } }],
  [
    '/configurations/configurations/',
    // the saved credentials of a type answer as «items» (useStoredLoginState reads them so)
    url =>
      url.includes('type=sharepoint')
        ? { items: [SHAREPOINT_CREDENTIAL], total: 1 }
        : { items: [], total: 0 },
  ],
  ['/configurations/models/', { items: MODELS, total: MODELS.length, auto_routing: AUTO_ROUTING }],
  // details of the chat's participants (the panel's rows, versions, variables)
  ['/application/prompt_lib/', url => byId(url, [...PROJECT_AGENTS, ...PIPELINES], PIPELINE_IDS)],
  ['/public_application/prompt_lib/', url => byId(url, PUBLIC_AGENTS)],
  ['/version/prompt_lib/', url => versionOf(url)],
  ['/skill/prompt_lib/', url => byId(url, OWN_SKILLS)],
  ['/public_skill/prompt_lib/', url => byId(url, CATALOG_SKILLS)],
  ['/tool/prompt_lib/', url => toolkitOf(url)],
  // GitHub (43) is misconfigured: its validator answers 400 with the settings errors (see conceptScreen.frame)
  [
    `/toolkit_validator/prompt_lib/${PROJECT_ID}/${BROKEN_TOOLKIT_ID}`,
    withStatus(400, {
      settings_errors: [{ type: 'missing', loc: ['github_configuration'], msg: 'Field required' }],
    }),
  ],
  ['/toolkit_validator/prompt_lib/', {}],
  // a model picked in the list: the chat keeps the person's participant (the answer of a PATCH is that participant)
  ['/entity_settings/prompt_lib/', USER_PARTICIPANT],
  ['/chat_templates/', []],
  // the chat's external links: none yet — the header access control and the panel count them
  ['/shared_chat_links/prompt_lib/', []],
];

export const state = {
  settings: { project: { id: PROJECT_ID, name: 'Bugs & Features' }, sideBarCollapsed: true },
  user: { ...USER, permissions: ALL_PERMISSIONS, publicPermissions: ALL_PERMISSIONS },
};
