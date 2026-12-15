import { ANALYTICS_CHART_COLORS, CHART_COLORS, EVENT_TYPE_COLORS } from '@/[fsd]/shared/config/theme';
import { AnalyticsTabConstants } from '@/[fsd]/shared/lib/constants';

const { ANALYTICS_TAB_IDS: TAB } = AnalyticsTabConstants;

export const CUSTOM_PRESET = 'custom';

// The presets stay as on the old page: Custom appears once a date field is edited
export const PRESETS = [
  { label: 'Today', value: 0, buttonProps: { 'data-testid': 'analytics-date-preset-0' } },
  { label: '7 days', value: 7, buttonProps: { 'data-testid': 'analytics-date-preset-7' } },
  { label: '30 days', value: 30, buttonProps: { 'data-testid': 'analytics-date-preset-30' } },
  { label: '90 days', value: 90, buttonProps: { 'data-testid': 'analytics-date-preset-90' } },
];

export const PRESETS_WITH_CUSTOM = [
  ...PRESETS,
  { label: 'Custom', value: CUSTOM_PRESET, buttonProps: { 'data-testid': 'analytics-date-preset-custom' } },
];

export const PRESET_VALUES = PRESETS.map(({ value }) => value);

// The testids stay as on the old page, so the end-to-end tests keep their locators
export const TABS = [
  { id: TAB.overview, label: 'Overview', testid: 'analytics-tab-overview' },
  { id: TAB.costs, label: 'Costs', testid: 'analytics-tab-costs' },
  { id: TAB.agents, label: 'Agents & Pipelines', testid: 'analytics-tab-agents-pipelines' },
  { id: TAB.skills, label: 'Skills', testid: 'analytics-tab-skills' },
  { id: TAB.tools, label: 'Tools', testid: 'analytics-tab-tools' },
  { id: TAB.chats, label: 'Chats', testid: 'analytics-tab-chats' },
  { id: TAB.users, label: 'Users', testid: 'analytics-tab-users' },
  { id: TAB.health, label: 'Health', testid: 'analytics-tab-health' },
];

// Tabs removed by the redesign and the tab (and unit) an old link opens now
export const LEGACY_TAB_REDIRECTS = {
  [TAB.tokens]: { tab: TAB.costs, unit: 'tokens' },
  [TAB.activity]: { tab: TAB.users },
  [TAB.guide]: { tab: TAB.overview },
};

export const UNITS = { cost: 'cost', tokens: 'tokens' };

// The categorical chart colours of the page; no turquoise: it belongs to buttons, tabs and links
export const COLORS = {
  chart: CHART_COLORS[1],
  person: CHART_COLORS[2],
  model: CHART_COLORS[7],
  automation: CHART_COLORS[1],
  agent: EVENT_TYPE_COLORS.agent,
  skill: EVENT_TYPE_COLORS.skill,
  evaluation: CHART_COLORS[4],
  paidTool: CHART_COLORS[9],
  failure: ANALYTICS_CHART_COLORS.failure,
  inside: EVENT_TYPE_COLORS.llm,
  noAi: ANALYTICS_CHART_COLORS.noAi,
};

// Order of the API's cost and token parts: input, output, cache read, cache write
export const PARTS = [
  { label: 'Input', color: CHART_COLORS[1] },
  { label: 'Output', color: CHART_COLORS[7] },
  { label: 'Cache read', color: CHART_COLORS[6] },
  { label: 'Cache write', color: CHART_COLORS[5] },
];

export const PART_KEYS = ['input', 'output', 'cache_read', 'cache_creation'];

export const GRAIN_BUTTONS = [
  { label: 'Daily', value: 'day' },
  { label: 'Weekly', value: 'week' },
];

export const UNIT_BUTTONS = [
  { label: 'Spent', value: UNITS.cost },
  { label: 'Tokens', value: UNITS.tokens },
];

export const SPEND_BUTTONS = [
  { label: 'All', value: 'all' },
  { label: 'Users', value: 'people' },
  { label: 'Automations', value: 'automations' },
];

export const PEOPLE_BUTTONS = [
  { label: 'Active', value: 'active' },
  { label: 'Used AI', value: 'ai' },
];

export const RUNS_BUTTONS = [
  { label: 'Agents', hint: 'Agents & Pipelines', value: 'agents' },
  { label: 'Skills', value: 'skills' },
];

export const METRIC_BUTTONS = [
  { label: 'Spent', value: 'cost' },
  { label: 'Model calls', value: 'calls' },
  { label: 'Active users', value: 'active' },
];

export const MODEL_BUTTONS = [
  { label: 'Spent', value: 'cost' },
  { label: 'Calls', value: 'calls' },
];

export const TIPS = {
  spent:
    "Estimated USD cost of model calls during the selected date range. Costs are calculated from the platform's local model-price table and may differ from provider invoices.",
  active:
    'Active project members out of all project members. Active members performed at least one tracked action during the selected date range. Runs from Webhook, Scheduled, Schedule run now, and Index runs are not counted as member activity.',
  usedAi:
    'Number of members who used AI features during the selected date range, out of all project members. Automated runs (Webhook, Scheduled, Schedule run now, Index runs) do not make a member AI active.',
  runs: 'Total Agent and Pipeline runs. Each initial run and every continuation after a static or dynamic interrupt is counted as a separate run.',
  skillRuns:
    'Total skill runs during the selected date range: a skill run on its own or as a chat participant. Each reply the skill generates is one run. A skill used inside an Agent or chat is part of that run and is not counted here.',
  failed:
    "Share of model calls that ended with an error, counted over calls made from users' accounts, their scheduled runs included. Calls under the system account (index runs) are not in this number.",
  who: 'Ranks users by their number of model calls plus tool runs during the selected date range, including failed calls. Calls made by the agents, pipelines and skills a user runs are counted; the run itself does not add to the number. Only manually started activity (Chat, API, or MCP) is ranked.',
  peopleSpend:
    "Estimated USD cost of model calls made from users' accounts: everything spent except automations (Webhook, Scheduled, Schedule run now, Index runs).",
  automations:
    'Runs started automatically by Webhook, Scheduled, Schedule run now, or Index runs. They are included in project totals and cost, but are not counted as activity of the user who configured them.',
  models: 'Spent and model calls by model, with the change against the previous period.',
  evaluations:
    'Estimated USD cost of evaluation runs, including the evaluated Agent or Pipeline calls and judge calls. It is already included in Spent.',
  paidTools:
    'Separate from model costs. Platform key only; calls made with your own provider key are not included.',
  tokens: 'Input tokens include the cached part; total tokens are as the model providers report them.',
  costPeople: 'Users and system accounts; scheduled and webhook runs count under the account they run as.',
};

// «How these numbers are counted», the header's ⓘ: what the Guide tab said about these two tabs
export const ABOUT = [
  ['Spent', TIPS.spent],
  ['Active users', TIPS.usedAi],
  [
    'Model calls',
    'Total model requests (LLM and embedding calls) during the selected date range, system account and index runs included.',
  ],
  ['Failed model calls', TIPS.failed],
  ['Automations', TIPS.automations],
  ['Comparison', 'Each change compares the selected range with the same number of days right before it.'],
  [
    'Date range',
    'Every number follows the range on the page. A preset starts at 00:00 of its first day and ends at 23:59 today, today included in its day count. For the last 24 hours or another exact period, set From and To by hand.',
  ],
  [
    'Project',
    'Every number is for the project selected in the sidebar; switch the project to see another team.',
  ],
  [
    'Events',
    'Everything on the platform is recorded as an event: model calls (llm), tool runs (tool), agent runs (agent), requests of the interface (api), chat connection messages (socketio) and internal calls (rpc). The Health tab breaks failures down by these kinds.',
  ],
];

// The texts behind the ⓘ of the six list tabs
export const LIST_TIPS = {
  agentUses:
    'Runs: the agent or pipeline ran by itself, from its page, as a chat participant, through the API or MCP, by a schedule or webhook; each continuation after an interrupt counts as one more. In agents & chats: another agent or pipeline called it as a tool; calls from a chat where it is not a participant will be counted here too.',
  agentFailed: 'Runs that ended with a detected error, out of all runs.',
  agentSpent:
    'Estimated USD cost, or tokens, of the model calls made by agents and pipelines. Agents used inside chats are counted here and in Chats: do not add the two.',
  chats:
    'Chats with at least one AI response. Responses: AI replies in chats; regenerating or continuing a reply counts as one more.',
  chatFailed: 'Responses in which at least one model or tool call failed.',
  skillUses:
    'Runs: the skill answered by itself, from its Run panel, as a chat participant or through the API or MCP. In agents & chats: it was loaded or mentioned inside an agent or chat.',
  skillFailed:
    'Runs that ended with an error. Uses in agents and chats are part of that agent’s or chat’s run and are not counted here.',
  skillSpent:
    'Estimated USD cost, or tokens, of runs. Uses in agents and chats add no cost here: it is on the agent or chat.',
  toolCalls: 'Tool executions, including sub-agents and sub-pipelines called by agents or pipelines.',
  toolFailed: 'Tool calls that ended with an error.',
  toolTime: 'Average time of one call. Tools slower than 20 seconds are marked in the table.',
  chatParts:
    'Tokens and estimated USD cost by part of the model calls. Token parts are counted as the provider reports them and may not add up to the total.',
  chatSpent: 'Estimated USD cost, or tokens, of all model calls in this chat.',
  toolsTable:
    'Most tools cost nothing. Rows with the agent or pipeline icon are agents and pipelines that another agent called as a tool: unlike other tools, they use tokens and cost money. Their details are in Agents & Pipelines.',
  userCalls:
    'Model calls users started by hand (Chat, API, MCP). Scheduled, webhook and index runs are in Overview and Costs.',
  userFailed: 'Failed model and tool calls, out of all model and tool calls users started by hand.',
  userSpent:
    'Estimated USD cost, or tokens, of the calls this user started by hand. Their scheduled and webhook runs are in Costs.',
  healthModel:
    "Share of model calls that ended with an error, counted over calls made from users' accounts, their scheduled runs included. Calls under the system account (index runs) are not in this number.",
  healthTool: 'Tool calls that ended with an error.',
  healthApi: 'Requests of the interface and of outside systems to the platform that ended with an error.',
  activeUsers:
    'Distinct people who were active per calendar day, week or month. «Used AI» is those who made a model or tool call; «Active, no AI» is the rest. Weeks start on Monday and months on the 1st; a part of a week or month at either end of the range is shown as it is. The role switch narrows the chart to members holding that role; a role with no members shows zero.',
  failureRates:
    'For each kind of call: the share that ended with an error (hover for the count), the number of calls and the average time of one call. A failure is a failed response: an error status, an exception or a timeout. Long times are expected for model calls; long times for API or internal calls can point to a performance problem.',
};

export const AGENT_USE_BUTTONS = [
  { label: 'All', value: 'all' },
  { label: 'Runs', value: 'own' },
  { label: 'In agents', hint: 'In agents & chats', value: 'inside' },
];

export const CHAT_COUNT_BUTTONS = [
  { label: 'Chats', value: 'chats' },
  { label: 'Responses', value: 'responses' },
];

export const CHAT_WHO_BUTTONS = [
  { label: 'Spent', value: 'cost' },
  { label: 'Responses', value: 'responses' },
  { label: 'Tokens', value: 'tokens' },
];

export const CHAT_CHART_BUTTONS = [CHAT_WHO_BUTTONS[1], CHAT_WHO_BUTTONS[0], CHAT_WHO_BUTTONS[2]];

export const ACTIVITY_GRAIN_BUTTONS = [
  { label: 'Day', value: 'day' },
  { label: 'Week', value: 'week' },
  { label: 'Month', value: 'month' },
];

export const HEALTH_FILTER_BUTTONS = [
  { label: 'All', value: 'all' },
  { label: 'Agents', value: 'agents' },
  { label: 'Tools', value: 'tools' },
];

export const HEALTH_METRICS = [
  ['llm', 'Failed model calls', LIST_TIPS.healthModel],
  ['tool', 'Failed tool calls', LIST_TIPS.healthTool],
  ['api', 'Failed API requests', LIST_TIPS.healthApi],
];

export const FAILURE_TYPE_LABELS = {
  llm: 'Model calls',
  tool: 'Tool calls',
  api: 'API requests',
  rpc: 'Internal calls',
  socketio: 'Chat connection',
  agent: 'Agent events',
  guardrail: 'Guardrail checks',
  schedule: 'Schedules',
};

// Who answered in a chat, as the chat's answers name it
export const CHAT_PARTICIPANT_NAMES = {
  model: 'Direct model',
  agent: 'Agent',
  pipeline: 'Pipeline',
  skill: 'Skill',
};

// How an agent's or a skill's run began, as the runs name it
export const TRIGGER_NAMES = {
  chat: 'Chat',
  api: 'API',
  mcp: 'MCP',
  webhook: 'Webhook',
  scheduled: 'Scheduled',
  schedule_manual: 'Schedule run now',
  index: 'Index runs',
  manual: 'Manual (legacy)',
};

export const WITHOUT_CALLER = 'Called as a tool, caller not recorded';

// The card behind a row of each list: the list it came from, and the noun of its Excel export
export const CARD_LABELS = {
  agents: { back: 'Agents & Pipelines', exportName: 'Agent or Pipeline', sheet: 'Agent' },
  skills: { back: 'Skills', exportName: 'Skill', sheet: 'Skill' },
  tools: { back: 'Tools', exportName: 'Tool', sheet: 'Tool' },
  users: { back: 'Users', exportName: 'User', sheet: 'User' },
};

export const USER_MEASURES = [
  { value: 'llm', label: 'Model calls' },
  { value: 'toolCalls', label: 'Tool calls' },
  { value: 'agentRuns', label: 'Agent runs' },
];

export const ACTIVATION_TIP =
  'How each use began: its own runs by where they were started, then the agents and pipelines that called it as a tool. The rows add up to All on the Uses tile. Tokens and spent of a call by another agent are counted in that agent.';

// The run's page: what a call of the trace is called, and the texts behind the ⓘ of its tabs
export const CALL_TYPE_LABELS = { llm: 'Model call', tool: 'Tool call' };

export const RUN_TIPS = {
  spent:
    "Estimated USD cost of the model calls of this run, those of the agents it called included. Costs are calculated from the platform's local model-price table and may differ from provider invoices.",
  tokens: 'Tokens of the model calls of this run, as the model providers report them.',
  calls: 'Model calls of this run, those of the agents it called included.',
  perCall: 'Spent, or tokens, divided by the model calls of this run.',
  parts:
    'Tokens and estimated USD cost by part of the model calls. Token parts are counted as the provider reports them and may not add up to the total.',
  agents: 'The agent of this run and the agents it called. Each row is the model calls that agent made.',
  tools:
    'Most tools cost nothing. Rows with the agent or pipeline icon are agents and pipelines that another agent called as a tool: unlike other tools, they use tokens and cost money.',
  failedModel: 'Model calls of this run that ended with an error.',
  failedTool: 'Tool calls of this run that ended with an error.',
  result:
    'Whether the run ended with an error. A run can succeed with failed calls inside: the agent tried again or went on.',
};
