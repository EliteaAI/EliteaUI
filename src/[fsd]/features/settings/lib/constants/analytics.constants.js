import { ANALYTICS_CHART_COLORS, CHART_COLORS, EVENT_TYPE_COLORS } from '@/[fsd]/shared/config/theme';
import { AnalyticsTabConstants } from '@/[fsd]/shared/lib/constants';

const { ANALYTICS_TAB_IDS: TAB } = AnalyticsTabConstants;

export const TOP_LIST_SIZE = 10;

export const LS_ANALYTICS_COSTS_INFO_DISMISSED = 'analytics:costs-info-popover:dismissed';

export const COSTS_ESTIMATE_DISCLAIMER =
  'Costs are estimated from a local model-price table; actual provider invoices may differ.';

export const MODEL_CHART_SIZE = 15;

export const ENTITY_DETAIL_TAB = 'all';

export const ENTITY_KIND = {
  agent: 'agent',
  pipeline: 'pipeline',
};

export const ENTITY_KIND_LABELS = {
  agent: 'Agent',
  pipeline: 'Pipeline',
};

// usage_event model_scope: `own` = served by a model integrated in the project, `shared` = provided by the platform
export const MODEL_SCOPE_LABELS = {
  own: 'Project',
  shared: 'Shared',
};

export const MODEL_SCOPE_DESCRIPTIONS = {
  own: 'Client model integrated in this project',
  shared: 'Model provided by the Elitea platform',
};

// usage_event.trigger_source of every run; `manual` is the legacy value of runs recorded before sources existed
export const TRIGGER_SOURCE_LABELS = {
  chat: 'Chat',
  api: 'API',
  mcp: 'MCP',
  webhook: 'Webhook',
  scheduled: 'Scheduled',
  schedule_manual: 'Schedule run now',
  index: 'Index runs',
  manual: 'Manual (legacy)',
};

// Embedding calls are metered as llm events, so every token, call and cost figure covers both (#6878)
const MODEL_REQUESTS = 'LLM and embedding model requests';
const EMBEDDING_OUTPUT_NOTE = 'Embedding model requests produce no output tokens.';
const SKILL_AGENT_CHAT_USES =
  'Times a skill was used inside an agent or chat during the selected date range, because it was mentioned in a message or the model loaded it. Counted once per skill per reply for each way it was used. Uses add no tokens or cost here; that cost is on the agent or chat.';
const SKILL_AGENTS_USING =
  'Distinct agents that used this skill. Chats with only a model are not counted. One agent using it 10 times counts as 1.';
const SKILL_USERS = 'Distinct users who ran this skill or used it in an agent or chat.';

export const SKILL_SOURCE_LABELS = {
  load_skill: 'Loaded by the agent',
  mention: 'Mentioned in a message',
};

export const VERSION_UNKNOWN_LABEL = 'Unknown version';

export const AGENT_MODEL_UNKNOWN_LABEL = 'Unknown model';

export const AGENT_DETAIL_EMPTY_MESSAGE =
  'No data is available for this Agent or Pipeline in the selected date range.';

export const ANALYTICS_SEARCH_PARAMS = {
  tab: 'tab',
  range: 'range',
  from: 'from',
  to: 'to',
  agentId: 'agent_id',
  skillId: 'skill_id',
  skillProjectId: 'skill_project_id',
  chatId: 'chat_id',
  unit: 'unit',
  entityId: 'id',
  run: 'run',
};

export const CHAT_DETAIL_EMPTY_MESSAGE = 'No data is available for this chat in the selected date range.';

export const CHAT_PARTICIPANT_TYPE_LABELS = {
  model: 'Direct model',
  agent: 'Agents',
  pipeline: 'Pipelines',
  skill: 'Skills',
};

export const TOOLTIP_TEXTS = {
  overview: {
    TEAM: 'Shows active project members out of all project members. Active members performed at least one tracked action during the selected date range. Runs from Webhook, Scheduled, Schedule run now, and Index runs are not counted as member activity.',
    AI_ACTIVE:
      'Number of members who used AI features during the selected date range, including model calls, tool runs, or Agent and Pipeline runs. Automated runs (Webhook, Scheduled, Schedule run now, Index runs) do not make a member AI active.',
    LLM_CALLS: `Total ${MODEL_REQUESTS} during the selected date range.`,
    TOOL_RUNS:
      'Total tool executions during the selected date range. This includes tools, sub-agents, and sub-pipelines invoked by Agents or Pipelines.',
    CHAT_MSG:
      'Total user messages sent through Chat, Agent, and Pipeline chat interfaces during the selected date range.',
    AGENT_PIPELINE_RUNS:
      'Total Agent and Pipeline runs. Each initial run and every continuation after a static or dynamic interrupt is counted as a separate run.',
    SKILL_RUNS:
      'Total skill runs during the selected date range: a skill run on its own or as a chat participant. Each reply the skill generates is one run. A skill used inside an Agent or chat is part of that run and is not counted here.',
    TOKENS: `Total input and output tokens used by ${MODEL_REQUESTS} during the selected date range.`,
    COST: `Estimated USD cost of ${MODEL_REQUESTS} during the selected date range. Costs are calculated from the platform's local model-price table and may differ from provider invoices.`,
    LEADERBOARD:
      'Ranks users by their number of LLM and embedding model calls plus tool runs during the selected date range, including failed calls. Agent & Pipeline runs are shown for context but are not added to the score. Users with the same score are ordered by user ID. Only manually started activity (Chat, API, or MCP) is ranked. Webhook, Scheduled, Schedule run now, and Index runs are not ranked.',
    LEADERBOARD_SKILL_RUNS:
      'Model and tool calls made by skill runs count toward the score; the Skill figure shows how many skill runs they came from.',
    AUTOMATED_ACTIVITY:
      'Runs started automatically by Webhook, Scheduled, Schedule run now, or Index runs during the selected date range. They are included in project totals and cost, but are not counted as activity of the user who configured them.',
    MODEL_USAGE:
      "Shows LLM usage by model, including calls/runs, unique users for Team Projects, and each model's share of total LLM usage.",
    MODEL_USAGE_PRIVATE:
      "Shows LLM usage by model, including calls/runs and each model's share of total LLM usage.",
    DAILY_ACTIVITY:
      'Shows daily AI usage for the selected period, including Model Calls, Tool Runs, and Agent & Pipeline Runs. For Team Projects, it also shows the number of distinct active users per day, excluding automated runs.',
    DAILY_ACTIVITY_PRIVATE:
      'Shows daily AI usage for the selected period, including Model Calls, Tool Runs, and Agent & Pipeline Runs.',
    DAILY_ACTIVITY_SKILL_RUNS: 'Skill Runs shows skills run on their own or as a chat participant.',
  },
  costs: {
    TOTAL_COST: `Estimated total USD cost of ${MODEL_REQUESTS}. It includes input-token, output-token, cache read, and cache write costs.`,
    INPUT_TOKEN_COST:
      'Estimated USD cost of tokens sent to AI models, including prompts, instructions, and chat history.',
    OUTPUT_TOKEN_COST: 'Estimated USD cost of tokens generated by AI models in responses.',
    CACHE_READ_COST: 'Estimated USD cost of tokens served from the provider prompt cache.',
    CACHE_WRITE_COST: 'Estimated USD cost of tokens written to the provider prompt cache.',
    EVALUATION_COST:
      'Estimated USD cost of evaluation runs, including the evaluated Agent or Pipeline calls and judge calls. It is already included in Total Cost.',
    BY_AGENT_PIPELINE:
      'Shows estimated LLM cost attributed to Agents and Pipelines during the selected date range. Evaluation runs are excluded and shown in Cost by Evaluation.',
    BY_SKILL:
      'Shows estimated LLM cost of skill runs during the selected date range. Skills used inside agents or chats add no cost of their own; that cost is counted on the agent or chat.',
    BY_EVALUATION:
      'Shows estimated LLM cost of evaluation runs by the evaluated Agent or Pipeline version, including judge calls. Share is relative to the total evaluation cost.',
    TOTAL_TOKENS: `Combined number of input and output tokens used by ${MODEL_REQUESTS} during the selected date range.`,
    INPUT_TOKENS:
      'Tokens sent to the model, including prompts, instructions, chat history, and other request content.',
    OUTPUT_TOKENS: `Tokens generated by the model in responses. ${EMBEDDING_OUTPUT_NOTE}`,
  },
  tokens: {
    TOTAL_TOKENS: `Combined number of input, output, cache read, and cache write tokens used by ${MODEL_REQUESTS} during the selected date range.`,
    INPUT_TOKENS:
      'Tokens sent to AI models, including prompts, instructions, chat history, and other request content.',
    OUTPUT_TOKENS: `Tokens generated by AI models in responses during the selected date range. ${EMBEDDING_OUTPUT_NOTE}`,
    CACHE_READ_TOKENS: 'Tokens served from the provider prompt cache during the selected date range.',
    CACHE_WRITE_TOKENS: 'Tokens written to the provider prompt cache during the selected date range.',
    DAILY_TOKEN_USAGE: `Shows daily total, input, and output token usage for ${MODEL_REQUESTS} in the selected date range.`,
    BY_USER: 'Shows token usage attributed to each project user during the selected date range.',
    BY_MODEL: 'Shows token usage for each AI model used in the selected date range.',
    BY_AGENT_PIPELINE: 'Shows token usage attributed to Agents and Pipelines during the selected date range.',
    BY_SKILL:
      'Shows token usage of skill runs during the selected date range. Skills used inside agents or chats add no tokens of their own; those tokens are counted on the agent or chat.',
  },
  agents: {
    CHAT_MESSAGES:
      'Shows the number of user messages sent each day through Chat, Agent, and Pipeline chat interfaces.',
    MOST_ACTIVE:
      'Shows the Agents and Pipelines with the most runs during the selected date range. Interrupt continuations are counted as additional runs.',
    ACTIVITY_COUNT: 'Number of Agents and Pipelines with recorded activity during the selected date range.',
  },
  chats: {
    ACTIVE_CHATS: 'Number of chats with at least one AI response during the selected date range.',
    TOTAL_COST:
      'Estimated USD cost of all model calls made in chats, including input, output, cache read and cache write costs.',
    TOTAL_TOKENS: 'Combined input, output, cache read and cache write tokens used in chats.',
    RESPONSES:
      'Number of AI replies generated in chats. Regenerating or continuing a reply counts as an additional response.',
    CHAT_USERS:
      'Distinct project members who received at least one AI response in a chat. Not shown for Private Projects.',
    SHARE_OF_PROJECT_COST:
      'Total chat cost as a percentage of the project total estimated cost in the same date range.',
    ERRORS: 'Responses in which at least one model or tool call failed.',
    TOP_CHATS:
      'The chats with the highest cost (or tokens / responses) in the selected date range. Only the top 10 are loaded when the tab opens.',
    COST_BY_PARTICIPANT:
      'Splits chat usage into Direct model, Agents, Pipelines and Skills. Usage of an Agent or Pipeline inside a chat is also included on the Agents & Pipelines tab — the two tabs overlap and must not be added together.',
    DAILY_USAGE: 'Daily cost and tokens of chat usage in the selected date range.',
    ACTIVITY_COUNT: 'All chats with at least one AI response in the selected date range.',
  },
  chatDetail: {
    RESPONSES: 'Total AI replies generated in this chat in the selected date range.',
    UNIQUE_USERS: 'Distinct users who received at least one AI response in this chat.',
    TOTAL_COST: 'Estimated USD cost of all model calls in this chat.',
    ALL_TIME_COST:
      "Running total cost since this chat started tracking usage — the same value as Approx. cost in the chat's Context management panel. All other figures cover only the selected date range.",
    ERRORS: 'Responses in which at least one model or tool call failed.',
  },
  skills: {
    RUNS: 'Times a skill answered by itself during the selected date range: from its Run panel, as a chat participant, or through the API or MCP. Each reply is one run, with its own tokens and cost.',
    SKILLS_USED:
      'Number of different skills that were run or used in an agent or chat during the selected date range. Each skill counts once, however many times it was used.',
    IN_AGENT_USES: SKILL_AGENT_CHAT_USES,
    AGENTS_USING: SKILL_AGENTS_USING,
    USERS: SKILL_USERS,
    COST: 'Total estimated cost of all skill runs during the selected date range. Each model call is priced by the model it used. Uses inside agents or chats are not included; that cost is on the agent or chat.',
    MOST_USED: 'Skills with the most runs and agent & chat uses during the selected date range.',
    ACTIVITY_COUNT:
      'Skills in the table below that were run or used during the selected date range. Follows the search.',
  },
  skillDetail: {
    RUNS: 'Runs of this skill on its own, as a chat participant, or through the API or MCP during the selected date range.',
    IN_AGENT_USES:
      'Times this skill was used inside an agent or chat during the selected date range, mentioned in a message or loaded by the model.',
    UNIQUE_USERS: SKILL_USERS,
    AGENTS_USING: SKILL_AGENTS_USING,
    TOTAL_COST: 'Estimated USD cost of this skill’s runs. Agent & chat uses add no cost of their own.',
    TOTAL_TOKENS: 'Tokens used by this skill’s runs. Agent & chat uses add no tokens of their own.',
    AVG_LATENCY: 'Average duration of the model calls made by this skill’s runs.',
    ERRORS: 'Number of this skill’s runs that ended with a detected error.',
    AVG_BODY_TOKENS:
      'Estimated average size, in tokens, of the skill instructions added to the prompt on each use.',
    VERSIONS: 'Runs and uses per skill version. Unknown version means the version was not recorded.',
    MODELS: 'Model calls made by this skill’s runs, per model.',
    USERS: SKILL_USERS,
    TRIGGERS:
      'How the runs and uses started: Chat, API, MCP, Webhook, Scheduled, Schedule run now, or Index runs.',
    AGENTS:
      'Agents that used this skill, by number of uses. An Agent that runs inside a Pipeline is listed as that Pipeline.',
    SOURCES: 'How this skill was used: loaded on demand (load_skill) or mentioned in the message.',
    RECENT_RUNS: 'The latest runs of this skill. Open a run to see its own analytics.',
  },
  agentDetail: {
    TOTAL_RUNS:
      'Total runs for this Agent or Pipeline during the selected date range. Each interrupt continuation is counted as an additional run.',
    UNIQUE_USERS: 'Number of distinct users who ran this Agent or Pipeline during the selected date range.',
    TOTAL_COST:
      'Estimated total USD cost attributed to this Agent or Pipeline, including input-token and output-token costs.',
    INPUT_TOKEN_COST: 'Estimated cost of tokens sent to AI models by this Agent or Pipeline.',
    OUTPUT_TOKEN_COST: 'Estimated cost of tokens generated by AI models for this Agent or Pipeline.',
    TOTAL_TOKENS: 'Combined input and output tokens used by this Agent or Pipeline.',
    INPUT_TOKENS: 'Tokens sent to AI models by this Agent or Pipeline.',
    OUTPUT_TOKENS: `Tokens generated by AI models for this Agent or Pipeline. ${EMBEDDING_OUTPUT_NOTE}`,
    CACHE_READ_TOKENS: 'Tokens served from the provider prompt cache for this Agent or Pipeline.',
    CACHE_WRITE_TOKENS: 'Tokens written to the provider prompt cache for this Agent or Pipeline.',
    EVALUATION_TOKENS:
      'Exact number of tokens spent on evaluating this Agent or Pipeline (batch runs and judge calls) during the selected date range. Not included in the other token and cost figures on this page.',
    CACHE_READ_COST:
      'Estimated USD cost of tokens served from the provider prompt cache for this Agent or Pipeline.',
    CACHE_WRITE_COST:
      'Estimated USD cost of tokens written to the provider prompt cache for this Agent or Pipeline.',
    AVG_LATENCY: 'Average time required to complete a run for this Agent or Pipeline.',
    ERRORS: 'Number of runs that ended with a detected error during the selected date range.',
    USERS_SECTION: 'Number of distinct users who ran this Agent or Pipeline during the selected date range.',
    TOOLS_SECTION:
      'Number of distinct tools, including nested sub-agents and sub-pipelines, used by this Agent or Pipeline during the selected date range.',
    SKILLS_SECTION:
      "Skills used in this Agent's runs, or by the Agents inside this Pipeline, during the selected date range, loaded by the model or mentioned in a message. Counted once per skill per run for each way it was used.",
    VERSIONS_SECTION:
      'Shows runs, token usage, and estimated cost by the Agent or Pipeline version used during execution.',
    MODELS_SECTION:
      'Shows models used during execution, including distinct runs, LLM calls, token usage, and estimated cost. A run using multiple models is counted in each applicable model row. Only LLM calls are included, so tool calls add no tokens or cost here.',
    TRIGGERS_SECTION:
      'Shows how runs were initiated (Chat, API, MCP, Webhook, Scheduled, Schedule run now, or Index runs), with their token usage and estimated cost. Runs recorded before sources existed appear as Manual (legacy).',
    RECENT_RUNS_SECTION:
      'Shows individual runs during the selected period. Select a start time to open that run’s Analytics page.',
  },
  userDetail: {
    ACTIVE_DAYS:
      'Number of calendar days on which this user had at least one tracked activity during the selected date range.',
    LLM_CALLS: `Number of ${MODEL_REQUESTS} this user sent during the selected date range.`,
    TOOL_CALLS:
      'Number of tool runs triggered by this user, including sub-agents and sub-pipelines invoked by Agents or Pipelines.',
    AGENT_PIPELINE_RUNS:
      'Number of Agent and Pipeline runs initiated by this user. Each interrupt continuation is counted as an additional run.',
    CHAT_MSG: 'Number of messages this user sent through Chat, Agent, and Pipeline chat interfaces.',
    ERRORS: "Number of this user's tracked requests or runs that ended with a detected error.",
    TOTAL_TOKENS: `Combined input and output tokens used by this user's ${MODEL_REQUESTS}.`,
    INPUT_TOKENS: "Tokens sent to AI models by this user's requests.",
    OUTPUT_TOKENS: `Tokens generated by AI models in response to this user's requests. ${EMBEDDING_OUTPUT_NOTE}`,
    CACHE_READ_TOKENS: "Tokens served from the provider prompt cache for this user's requests.",
    CACHE_WRITE_TOKENS: "Tokens written to the provider prompt cache for this user's requests.",
    CACHE_READ_COST:
      "Estimated USD cost of tokens served from the provider prompt cache for this user's requests.",
    CACHE_WRITE_COST:
      "Estimated USD cost of tokens written to the provider prompt cache for this user's requests.",
    TOTAL_COST: `Estimated total USD cost of this user's ${MODEL_REQUESTS}, including input-token and output-token costs.`,
    INPUT_TOKEN_COST: "Estimated cost of tokens sent to AI models by this user's requests.",
    OUTPUT_TOKEN_COST: "Estimated cost of tokens generated in response to this user's requests.",
    DAILY_ACTIVITY:
      "Shows this user's daily activity by type, including model calls, tool calls, Agent & Pipeline runs, chat messages, and errors.",
    TOOLS_SECTION:
      'Number of distinct tools used by this user during the selected date range, including nested sub-agents and sub-pipelines.',
    AGENTS_SECTION:
      'Number of distinct Agents and Pipelines run by this user during the selected date range.',
  },
};

export const SKILLS_EMPTY_STATE = {
  title: 'No skill usage in this period',
  description:
    'Skills appear here once they are used. Run a skill from the Skills page, add it to a chat as a participant, or attach it to an agent so it can be loaded when needed.',
};

export const RUN_NO_DATA_MESSAGE = 'No analytics data is available for this run.';

// Run History → Analytics reuses the Costs/Tokens tabs; their date-range wording is re-scoped to the single run
export const RUN_TOOLTIP_TEXTS = {
  costs: {
    ...TOOLTIP_TEXTS.costs,
    TOTAL_COST: `Estimated total USD cost of ${MODEL_REQUESTS} in this run. It includes input-token, output-token, cache read, and cache write costs.`,
    INPUT_TOKEN_COST:
      'Estimated USD cost of tokens sent to AI models in this run, including prompts, instructions, and chat history.',
    OUTPUT_TOKEN_COST: 'Estimated USD cost of tokens generated by AI models in responses in this run.',
    CACHE_READ_COST: 'Estimated USD cost of tokens served from the provider prompt cache in this run.',
    CACHE_WRITE_COST: 'Estimated USD cost of tokens written to the provider prompt cache in this run.',
  },
  tokens: {
    ...TOOLTIP_TEXTS.tokens,
    TOTAL_TOKENS: `Combined number of input, output, cache read, and cache write tokens used by ${MODEL_REQUESTS} in this run.`,
    INPUT_TOKENS:
      'Tokens sent to AI models in this run, including prompts, instructions, chat history, and other request content.',
    OUTPUT_TOKENS: `Tokens generated by AI models in responses in this run. ${EMBEDDING_OUTPUT_NOTE}`,
    CACHE_READ_TOKENS: 'Tokens served from the provider prompt cache in this run.',
    CACHE_WRITE_TOKENS: 'Tokens written to the provider prompt cache in this run.',
    BY_USER:
      'Shows token usage attributed to each user in this run. Share represents the percentage of this run’s total tokens.',
    BY_MODEL:
      'Shows token usage for each AI model used in this run. Share represents the percentage of this run’s total tokens.',
  },
};

export const EVAL_RUN_NO_DATA_MESSAGE =
  'Analytics is unavailable for this evaluation run because tracking data is missing.';

// Evaluation Results History → Analytics: one evaluation run, covering Agent execution and LLM-as-judge scoring
export const EVAL_RUN_TOOLTIP_TEXTS = {
  costs: {
    ...TOOLTIP_TEXTS.costs,
    TOTAL_COST:
      'Estimated USD cost of this evaluation run, including Agent execution and LLM-as-judge scoring. It includes input-token, output-token, cache read, and cache write costs.',
    INPUT_TOKEN_COST:
      'Estimated USD cost of tokens sent to AI models in this evaluation run, including Agent execution and LLM-as-judge scoring.',
    OUTPUT_TOKEN_COST:
      'Estimated USD cost of tokens generated by AI models in this evaluation run, including Agent execution and LLM-as-judge scoring.',
    CACHE_READ_COST:
      'Estimated USD cost of tokens served from the provider prompt cache in this evaluation run.',
    CACHE_WRITE_COST:
      'Estimated USD cost of tokens written to the provider prompt cache in this evaluation run.',
  },
  tokens: {
    ...TOOLTIP_TEXTS.tokens,
    TOTAL_TOKENS:
      'Combined number of input, output, cache read, and cache write tokens used in this evaluation run, including Agent execution and LLM-as-judge scoring.',
    INPUT_TOKENS:
      'Tokens sent to AI models in this evaluation run, including prompts, instructions, test-case inputs, and judge requests.',
    OUTPUT_TOKENS: `Tokens generated by AI models in this evaluation run, including judge responses. ${EMBEDDING_OUTPUT_NOTE}`,
    CACHE_READ_TOKENS: 'Tokens served from the provider prompt cache in this evaluation run.',
    CACHE_WRITE_TOKENS: 'Tokens written to the provider prompt cache in this evaluation run.',
    BY_USER:
      'Shows token usage attributed to each user in this evaluation run. Share represents the percentage of this evaluation run’s total tokens.',
    BY_MODEL:
      'Shows token usage for each AI model used in this evaluation run, including judge models. Share represents the percentage of this evaluation run’s total tokens.',
  },
};

export const RUN_SCOPE_TYPE = {
  run: 'run',
  evalRun: 'evalRun',
};

export const RUN_CALL_EVENT_TYPE = {
  llm: 'llm',
  tool: 'tool',
};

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
// (the old ids live only here: the shared tab ids hold the tabs that exist)
export const LEGACY_TAB_REDIRECTS = {
  tokens: { tab: TAB.costs, unit: 'tokens' },
  activity: { tab: TAB.users },
  guide: { tab: TAB.overview },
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

export const CHAT_ACTIVITY_TOP_N = TOP_LIST_SIZE;
export const CHAT_ACTIVITY_DEBOUNCE_MS = 300;
export const CHAT_ACTIVITY_DEFAULT_SORT = { sortBy: 'llm_cost', sortOrder: 'desc' };

export const PARTICIPANT_ICON_TYPE = {
  model: 'llm',
  agent: 'agent',
  pipeline: 'pipeline',
  skill: 'skill',
};

export const PARTICIPANT_TYPE_ORDER = ['model', 'agent', 'pipeline', 'skill'];

export const CHAT_COLUMNS = [
  { key: 'chat_name', label: 'Chat', sortable: false, width: 200 },
  { key: 'owner', label: 'Owner', teamOnly: true, width: 140 },
  { key: 'participants', label: 'Participants', sortable: false, width: 130 },
  { key: 'responses', label: 'Responses', width: 90 },
  { key: 'users', label: 'Users', teamOnly: true, width: 80 },
  { key: 'llm_cost', label: 'Total Cost', width: 105 },
  { key: 'input_cost', label: 'Input Token Cost', width: 140 },
  { key: 'output_cost', label: 'Output Token Cost', width: 148 },
  { key: 'total_tokens', label: 'Total Tokens', width: 112 },
  { key: 'input_tokens', label: 'Input Tokens', width: 112 },
  { key: 'output_tokens', label: 'Output Tokens', width: 122 },
  { key: 'cache_read_tokens', label: 'Cache Read Tokens', width: 152 },
  { key: 'cache_creation_tokens', label: 'Cache Write Tokens', width: 156 },
  { key: 'cache_read_cost', label: 'Cache Read Cost', width: 136 },
  { key: 'cache_creation_cost', label: 'Cache Write Cost', width: 140 },
  { key: 'avg_cost_per_response', label: 'Avg Cost / Response', width: 158 },
  { key: 'models', label: 'Models', sortable: false, width: 100 },
  { key: 'avg_duration_ms', label: 'Avg Latency', width: 108 },
  { key: 'errors', label: 'Errors', width: 75 },
  { key: 'last_activity', label: 'Last Activity', width: 124 },
];
