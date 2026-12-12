import { CHART_COLORS, EVENT_TYPE_COLORS } from '@/[fsd]/shared/config/theme';

// No turquoise in charts: it belongs to buttons, tabs and links. All colours are the team's chart palette.
export const COLORS = {
  chart: CHART_COLORS[1],
  person: CHART_COLORS[2],
  model: CHART_COLORS[7],
  automation: CHART_COLORS[1],
  agent: EVENT_TYPE_COLORS.agent,
  skill: EVENT_TYPE_COLORS.skill,
  evaluation: CHART_COLORS[4],
  paidTool: CHART_COLORS[9],
};

// Order of the API's cost and token parts: input, output, cache read, cache write
export const PARTS = [
  { label: 'Input', color: CHART_COLORS[1] },
  { label: 'Output', color: CHART_COLORS[7] },
  { label: 'Cache read', color: CHART_COLORS[6] },
  { label: 'Cache write', color: CHART_COLORS[5] },
];

export const CUSTOM = 'custom';

export const PRESETS = [
  { label: 'Today', value: 0 },
  { label: '7 days', value: 7 },
  { label: '30 days', value: 30 },
  { label: '90 days', value: 90 },
  { label: 'Custom', value: CUSTOM },
];

export const GRAIN_BUTTONS = [
  { label: 'Daily', value: 'day' },
  { label: 'Weekly', value: 'week' },
];

export const UNIT_BUTTONS = [
  { label: 'Spent', value: 'cost' },
  { label: 'Tokens', value: 'tokens' },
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
];
