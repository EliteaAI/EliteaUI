// The backend's answers for the Analytics concept stories. sample.json: one project of dev, 90 days to 18 November 2026,
// people's names invented. A range the page asks for is found by its length and end; any other is cut out of the 90 days.
import { endOfDay, format } from 'date-fns';

import { ROUTES } from '@/[fsd]/stories/lib/sampleApp.data';

import sample from './sample.json';

export const SAMPLE_NOW = new Date(2026, 10, 18, 12);

const DAY_MS = 24 * 3600 * 1000;
const PERIODS = {
  1: sample.periods.d1,
  7: sample.periods.d7,
  30: sample.periods.d30,
  90: sample.periods.d90,
};
const EMPTY = { core: { health: [] }, usage: {}, costs: {} };
const COUNTED = /cost|tokens|calls|runs|events|errors|^total$/;

const params = url => new URL(url, window.location.origin).searchParams;

const scaled = (value, factor) => {
  if (Array.isArray(value)) return value.map(v => scaled(v, factor));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => {
      if (typeof v !== 'number' || !COUNTED.test(key)) return [key, scaled(v, factor)];
      return [key, key.includes('cost') ? v * factor : Math.round(v * factor)];
    }),
  );
};

const cutOut = (from, to) => {
  const { core, usage, costs } = PERIODS[90].cur;
  const [first, last] = [from, to].map(d => format(d, 'yyyy-MM-dd'));
  const inside = row => row.date >= first && row.date <= last;
  const daily = costs.daily.filter(inside);
  const factor = daily.reduce((sum, d) => sum + d.total_cost, 0) / costs.kpis.total_cost;
  if (!factor) return EMPTY;
  return {
    core: { ...scaled(core, factor), daily_activity: core.daily_activity.filter(inside) },
    usage: { ...scaled(usage, factor), daily_activity: usage.daily_activity.filter(inside) },
    costs: { ...scaled(costs, factor), daily },
  };
};

const periodOf = url => {
  const from = new Date(params(url).get('date_from'));
  const to = new Date(params(url).get('date_to'));
  const days = Math.round((to - from) / DAY_MS);
  const back = Math.round((endOfDay(SAMPLE_NOW) - to) / DAY_MS);
  if (PERIODS[days] && back === 0) return PERIODS[days].cur;
  if (PERIODS[days] && back === days) return PERIODS[days].prev;
  return cutOut(from, to);
};

// A page of a list: the search, the sort and the paging of the request
const page = (rows, nameKey) => url => {
  const query = params(url);
  const search = (query.get('search') || '').toLowerCase();
  const sortBy = query.get('sort_by');
  const direction = query.get('sort_order') === 'asc' ? 1 : -1;
  const offset = Number(query.get('offset')) || 0;
  const found = rows
    .filter(row => String(row[nameKey]).toLowerCase().includes(search))
    .sort((a, b) => {
      const [x, y] = [a[sortBy] ?? 0, b[sortBy] ?? 0];
      return direction * (typeof x === 'string' ? x.localeCompare(y) : x - y);
    });
  return {
    rows: found.slice(offset, offset + (Number(query.get('limit')) || 20)),
    total: found.length,
    items: found,
  };
};

const { agents, skills, tools, users } = sample.tabs;

const CHATS = [
  ['Create a fairy tale about a dragon', 'Anna Lee', 12, 0.7792, 913100],
  ['Release notes for 2.4', 'Marco Rossi', 31, 0.2451, 640200],
  ['API error triage', 'Priya Nair', 24, 0.1984, 512800],
  ['Sprint review summary', 'George Smith', 18, 0.1409, 371500],
  ['Support page in HTML', 'Elena Novak', 9, 0.1122, 296400],
  ['Vendor contract summary', 'Tom Becker', 7, 0.0853, 201700],
].map(([chat_name, owner, responses, llm_cost, total_tokens], i) => ({
  conversation_id: 900 + i,
  conversation_uuid: `chat-${i}`,
  chat_name,
  owner_email: owner,
  owner_display_name: owner,
  responses,
  users: 1,
  llm_cost,
  input_cost: llm_cost * 0.3,
  output_cost: llm_cost * 0.5,
  cache_read_cost: llm_cost * 0.05,
  cache_creation_cost: llm_cost * 0.15,
  total_tokens,
  input_tokens: Math.round(total_tokens * 0.8),
  output_tokens: Math.round(total_tokens * 0.2),
  cache_read_tokens: Math.round(total_tokens * 0.3),
  cache_creation_tokens: Math.round(total_tokens * 0.2),
  avg_duration_ms: 2400 + i * 310,
  errors: i === 2 ? 3 : 0,
  last_activity: `2026-11-${18 - i}T10:20:00Z`,
  participants: [],
  models: [],
  can_open: false,
  is_deleted: false,
}));

const CHATS_SUMMARY = url => ({
  kpis: {
    active_chats: 239,
    llm_cost: 2.28,
    total_tokens: 5000000,
    responses: 398,
    avg_cost_per_chat: 0.0096,
    avg_cost_per_response: 0.0058,
    users: 13,
    share_of_project_cost: 29.3,
    errors: 14,
  },
  by_participant_type: [
    { type: 'llm', responses: 300, total_tokens: 3200000, llm_cost: 1.09 },
    { type: 'agent', responses: 83, total_tokens: 1700000, llm_cost: 1.16 },
    { type: 'skill', responses: 15, total_tokens: 35400, llm_cost: 0.0368 },
  ],
  daily: (periodOf(url).costs.daily ?? []).map(d => ({
    date: d.date,
    llm_cost: d.total_cost * 0.25,
    responses: Math.round(d.total_cost * 43),
    total_tokens: Math.round(d.total_tokens * 0.07),
  })),
});

const USER_DETAIL = url => {
  const user = users.find(u => String(u.user_id) === params(url).get('user_id')) ?? users[0];
  const { costs, usage } = periodOf(url);
  return {
    ...user,
    kpis: user,
    models: (costs.by_model ?? []).slice(0, 5),
    tools: tools.slice(0, 5),
    agents: agents.slice(0, 5).map(a => ({ ...a, runs: a.events })),
    daily_activity: (usage.daily_activity ?? []).map(d => ({
      date: d.date,
      llm: Math.round(d.llm_calls * 0.15),
      tool: Math.round(d.llm_calls * 0.02),
      agent: Math.round(d.llm_calls * 0.01),
      chat: 0,
    })),
  };
};

export const analyticsRoutes = [
  ['/elitea_core/analytics/', url => periodOf(url).core],
  ['/usage/analytics/', url => periodOf(url).usage],
  ['/usage/analytics_costs/', url => periodOf(url).costs],
  ['/usage/analytics_agents/', page(agents, 'entity_name')],
  [
    '/usage/analytics_skills/',
    url => ({
      ...page(skills, 'skill_name')(url),
      summary: { runs: 61, skills_used: 63, in_agent_uses: 210, cost: 0.1067 },
    }),
  ],
  ['/usage/analytics_tools/', page(tools, 'tool_name')],
  ['/usage/analytics_users/', page(users, 'user_display_name')],
  ['/usage/analytics_user_detail/', USER_DETAIL],
  ['/usage/analytics_chats_summary/', CHATS_SUMMARY],
  ['/usage/analytics_chats/', page(CHATS, 'chat_name')],
  ['/usage/analytics_chat_activity/', page(CHATS, 'chat_name')],
  // The details of an agent, a skill, a tool and a chat are outside the concept: the team's «No data found.»
  ['_detail/prompt_lib/', null],
  // Usage in the Settings menu
  ['/platform_settings/', { cost_budgets_enabled: true }],
  ...ROUTES,
];
