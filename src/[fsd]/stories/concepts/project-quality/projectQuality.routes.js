// The backend's answers for the Project Quality concept stories, in the API's own shapes. sample.json is dev project 406
// as dev returned it on 19 December 2026: Complexity for 7, 30 and 90 days and every Discoverability row (with the
// Auto-discovery fields), names as dev gives them. Dev monitors only four agents in that project, three of them without
// a score, so the Monitoring answer below is twelve real agents of project 406 with results written in the shape of
// eval_monitoring's view row (application_id … trend, owner_name): what a filled page looks like.
// The server filters, sorts and pages; so do these answers, the way the backend code does.
import { ROUTES } from '@/[fsd]/stories/lib/sampleApp.data';

import sample from './sample.json';

const params = url => new URL(url, window.location.origin).searchParams;
const pageOf = (rows, url, defaultLimit = 20) => {
  const p = params(url);
  const limit = Number(p.get('limit') ?? defaultLimit);
  const offset = Number(p.get('offset') ?? 0);
  return rows.slice(offset, offset + limit);
};
const pathId = url => Number(new URL(url, window.location.origin).pathname.split('/').pop());

// ---------- Complexity (usage/analytics_complexity): one of the three pulled periods by the asked length ----------
const DAY_MS = 24 * 3600 * 1000;
const periodOf = url => {
  const p = params(url);
  const days = Math.round((new Date(p.get('date_to')) - new Date(p.get('date_from'))) / DAY_MS);
  if (days <= 7) return sample.complexity['7'];
  if (days <= 30) return sample.complexity['30'];
  return sample.complexity['90'];
};
const COMPLEXITY_SORT = ['runs', 'cu_median', 'cu_max', 'percentile'];
const complexity = url => {
  const period = periodOf(url);
  const p = params(url);
  const sortBy = COMPLEXITY_SORT.includes(p.get('sort_by')) ? p.get('sort_by') : 'cu_median';
  const sign = p.get('sort_order') === 'asc' ? 1 : -1;
  const term = (p.get('search') ?? '').toLowerCase();
  const rows = period.rows
    .filter(row => !term || row.entity_name.toLowerCase().includes(term))
    .sort((a, b) => sign * ((a[sortBy] ?? -1) - (b[sortBy] ?? -1)));
  return { ...period, total: rows.length, rows: pageOf(rows, url) };
};

// ---------- Discoverability (elitea_core/discovery_checks), as discovery_check_views.build_discoverability_page ----------
const CHECK_ORDER = { needs_rework: 0, pending: 1, not_checked: 2, ok: 3 };
// Auto-discovery as the user turned it in this story: PUT toolkit_discovery_switch / version_discovery_switch
const switched = new Map();
const discoveryRow = row => {
  const key = `${row.entity_type}:${row.entity_type === 'toolkit' ? row.entity_id : row.version_id}`;
  return switched.has(key) ? { ...row, discovery_off: switched.get(key) } : row;
};
const byCheck = (a, b) => CHECK_ORDER[a.check] - CHECK_ORDER[b.check] || a.name.localeCompare(b.name);
const byField = field => (a, b) =>
  String(a[field] ?? '').localeCompare(String(b[field] ?? '')) || a.name.localeCompare(b.name);
const discovery = url => {
  const p = params(url);
  const term = (p.get('search') ?? '').toLowerCase();
  const sortBy = p.get('sort_by') ?? 'check';
  const rows = sample.discovery.rows
    .map(discoveryRow)
    .filter(row => !p.get('kind') || p.get('kind').split(',').includes(row.kind))
    .filter(row => !p.get('check') || row.check === p.get('check'))
    .filter(row => !term || row.name.toLowerCase().includes(term))
    .sort(sortBy === 'check' ? byCheck : byField(sortBy));
  if (p.get('sort_order') === 'desc') rows.reverse();
  // meta.last_checked is not in the answer today (Needs backend): the latest check of any row stands in
  const lastChecked = sample.discovery.rows.reduce(
    (last, row) => (row.checked_at > last ? row.checked_at : last),
    '',
  );
  return {
    ...sample.discovery,
    meta: { ...sample.discovery.meta, last_checked: lastChecked },
    total: rows.length,
    rows: pageOf(rows, url),
  };
};
const discoverySwitch = type => (url, request) => {
  const key = `${type}:${pathId(url)}`;
  if (request?.method === 'PUT')
    return request
      .clone()
      .json()
      .then(body => {
        switched.set(key, Boolean(body?.off));
        return { discovery_off: Boolean(body?.off), frozen: false };
      });
  return { discovery_off: switched.get(key) ?? false, frozen: false };
};

// ---------- Monitoring (elitea_core/eval_monitoring): twelve real agents of project 406 ----------
// People's names are invented, as in the Analytics stories (D123 keeps real names for agents only)
const OWNERS = { 38: 'Olga Koval', 652: 'Samvel Simonyan' };
const run = (points, extra = {}) => ({
  trend: {
    points,
    modes: points.map(() => extra.mode ?? 'live'),
    delta: extra.delta ?? null,
    delta_mode: extra.mode ?? 'live',
  },
});
const history = (conversations, sampled) => ({
  users: 3,
  sampled,
  version: 'default',
  eligible: conversations,
  excluded: { error: 0, guardrail: 0, hitl_open: 0, oauth_open: 0 },
  strategy: 'stratified',
  window_days: 28,
  conversations,
  reference_free: true,
  version_attribution: 'conversation',
});
const agent = (id, versionId, name, ownerId, fields) => ({
  application_id: id,
  agent_name: name,
  version_policy: 'default',
  version_tag: null,
  version_id: versionId,
  version_name: 'base',
  evaluated_version_id: versionId,
  owner_id: ownerId,
  settings: { mode: fields.mode },
  status: 'passed',
  reason_code: null,
  reason_detail: 'All targets met',
  headline_score: null,
  coverage: null,
  dataset_tier: fields.mode === 'live' ? 'agent_suite' : null,
  history: null,
  configured_mode: fields.mode,
  trigger: 'scheduled',
  eval_run_id: null,
  item_id: null,
  state: null,
  trend: { points: [], modes: [], delta: null, delta_mode: null },
  owner_name: OWNERS[ownerId] ?? null,
  ...fields,
});
const AGENTS = [
  agent(828, 1472, 'QA Assistant', 38, {
    mode: 'live',
    status: 'failed',
    reason_detail: 'Score 38.0 is below 50',
    headline_score: 38,
    coverage: 85,
    finished_at: '2026-12-18T06:20:11+00:00',
    eval_run_id: 3390,
    item_id: 301,
    ...run([63, 61, 64, 62, 61, 63, 62, 38], { delta: -24 }),
  }),
  agent(700, 1263, 'BUG creator', 652, {
    mode: 'history',
    status: 'failed',
    reason_detail: 'Score 42.0 is below 50',
    headline_score: 42,
    coverage: 90,
    history: history(9, 9),
    finished_at: '2026-12-18T06:12:40+00:00',
    eval_run_id: 3381,
    item_id: 302,
    ...run([71, 69, 70, 66, 61, 58, 53.5, 42], { delta: -11.5, mode: 'history' }),
  }),
  agent(341, 702, 'Release Engineer', 38, {
    mode: 'hybrid',
    status: 'failed',
    reason_detail: 'Score 47.0 is below 50',
    headline_score: 47,
    coverage: 80,
    dataset_tier: 'agent_suite',
    finished_at: '2026-12-18T06:16:02+00:00',
    eval_run_id: 3384,
    item_id: 303,
    ...run([58, 57, 55, 56, 54, 53, 53, 47], { delta: -6, mode: 'hybrid' }),
  }),
  agent(1141, 1928, 'Business Analyst', 652, {
    mode: 'live',
    status: 'warning',
    reason_detail: 'Coverage 70% is below 80%',
    headline_score: 63.5,
    coverage: 70,
    finished_at: '2026-12-18T06:14:30+00:00',
    eval_run_id: 3382,
    item_id: 304,
    ...run([66, 67, 69, 68, 70, 69, 68, 63.5], { delta: -4.5 }),
  }),
  agent(564, 1064, 'Jira Story Creator', 38, {
    mode: 'live',
    status: 'not_evaluated',
    reason_code: 'OAUTH_REQUIRED',
    reason_detail: 'The Jira toolkit has no OAuth token for the run',
    finished_at: '2026-12-18T06:10:05+00:00',
    item_id: 305,
  }),
  agent(1092, 1858, 'Daily Issue Summary Agent', 652, {
    mode: 'history',
    status: 'not_evaluated',
    reason_code: 'NO_TRAFFIC',
    reason_detail: '2 turns in 28 days, minimum 3',
    history: history(2, 0),
    finished_at: '2026-12-18T06:11:19+00:00',
    item_id: 306,
  }),
  agent(289, 619, 'ADO Wiki agent', 38, {
    mode: 'history',
    headline_score: 76.5,
    coverage: 80,
    history: history(6, 6),
    finished_at: '2026-12-18T06:18:44+00:00',
    eval_run_id: 3385,
    item_id: 307,
    ...run([66, 68, 67, 70, 68, 70, 69, 76.5], { delta: 7.5, mode: 'history' }),
  }),
  agent(506, 945, 'JIRA Bug Filer', 652, {
    mode: 'live',
    headline_score: 79,
    coverage: 95,
    finished_at: '2026-12-18T06:09:12+00:00',
    eval_run_id: 3378,
    item_id: 308,
    ...run([77, 78, 80, 79, 81, 80, 80, 79], { delta: -1 }),
  }),
  agent(908, 1603, 'Code Agent - Review & Documentation', 38, {
    mode: 'hybrid',
    headline_score: 81,
    coverage: 90,
    dataset_tier: 'agent_suite',
    finished_at: '2026-12-18T06:22:57+00:00',
    eval_run_id: 3391,
    item_id: 309,
    ...run([76, 78, 77, 79, 80, 79, 80, 81], { delta: 1, mode: 'hybrid' }),
  }),
  agent(795, 1418, 'QA Test Case Generator', 652, {
    mode: 'live',
    headline_score: 84,
    coverage: 100,
    finished_at: '2026-12-18T06:08:31+00:00',
    eval_run_id: 3377,
    item_id: 310,
    ...run([80, 81, 80, 82, 83, 81, 82, 84], { delta: 2 }),
  }),
  agent(374, 748, 'ChecklistCreator', 38, {
    mode: 'live',
    headline_score: 88,
    coverage: 100,
    finished_at: '2026-12-18T06:07:03+00:00',
    eval_run_id: 3376,
    item_id: 311,
    ...run([84, 85, 86, 85, 87, 86, 86.5, 88], { delta: 1.5 }),
  }),
  agent(471, 888, 'CreateABug', 652, {
    mode: 'live',
    headline_score: 92,
    coverage: 100,
    finished_at: '2026-12-18T06:06:48+00:00',
    eval_run_id: 3375,
    item_id: 312,
    ...run([90, 91, 92, 91, 92, 92, 92, 92], { delta: 0 }),
  }),
];
// Removed in this story (DELETE eval_monitoring_agents): the row leaves the view, as on the server
const removed = new Set();
const monitored = () => AGENTS.filter(row => !removed.has(row.application_id));
const tilesOf = rows => ({
  monitored: rows.length,
  passed: rows.filter(row => row.status === 'passed').length,
  warning: rows.filter(row => row.status === 'warning').length,
  failed: rows.filter(row => row.status === 'failed').length,
  not_evaluated: rows.filter(row => row.status === 'not_evaluated').length,
});
// eval_monitoring_rules.filter_rows: status, reason, mode (last or configured), name or id
const monitoring = url => {
  const p = params(url);
  const term = (p.get('search') ?? '').trim().toLowerCase();
  const all = monitored();
  const items = all.filter(
    row =>
      (!p.get('status') || row.status === p.get('status')) &&
      (!p.get('reason') || row.reason_code === p.get('reason')) &&
      (!p.get('mode') || [row.mode, row.configured_mode].includes(p.get('mode'))) &&
      (!term || row.agent_name.toLowerCase().includes(term) || String(row.application_id) === term),
  );
  return {
    tiles: tilesOf(all),
    total: items.length,
    items: items.slice(0, Number(p.get('limit') ?? 500)),
    active: false,
    limit: 25,
    history_consent: true,
    monitoring_enabled: true,
  };
};
// The stored selection the picker reads (eval_monitoring_agents GET), and one agent's tags
const selection = () => ({
  items: monitored().map(row => ({
    application_id: row.application_id,
    agent_name: row.agent_name,
    version_policy: row.version_policy,
    version_tag: row.version_tag,
    settings: row.settings,
  })),
  limit: 25,
});
const monitoringAgents = (url, request) => {
  if (request?.method === 'DELETE') {
    removed.add(pathId(url));
    return {};
  }
  if (request?.method === 'PUT' || request?.method === 'POST') return { warnings: [] };
  // …/prompt_lib/<project> is the stored selection, …/prompt_lib/<project>/<agent> one agent's tags
  return /prompt_lib\/\d+\/\d+$/.test(new URL(url, window.location.origin).pathname)
    ? { tags: [] }
    : selection();
};

// The agents the picker lists (applications, agents_type=classic): every agent of project 406, as dev's catalog rows
const AGENT_ROWS = sample.discovery.rows
  .filter(row => row.kind === 'agent')
  .map(row => ({ id: row.entity_id, name: row.name, description: '', tags: [] }))
  .sort((a, b) => a.name.localeCompare(b.name));
const applications = url => {
  const p = params(url);
  const term = (p.get('query') ?? '').toLowerCase();
  const rows = AGENT_ROWS.filter(row => !term || row.name.toLowerCase().includes(term));
  const limit = Number(p.get('limit') ?? 50);
  const offset = Number(p.get('offset') ?? 0);
  return { rows: rows.slice(offset, offset + limit), total: rows.length };
};

export const projectQualityRoutes = [
  ['/applications/prompt_lib/', applications],
  // The detail of one entity: dev's answer for Test Architect (562); any other name opens the team's empty detail
  [
    '/usage/analytics_complexity_detail/',
    url => sample.complexity_detail[params(url).get('entity_id')] ?? null,
  ],
  ['/usage/analytics_complexity/', complexity],
  ['/elitea_core/discovery_checks/', discovery],
  ['/elitea_core/toolkit_discovery_switch/', discoverySwitch('toolkit')],
  ['/elitea_core/version_discovery_switch/', discoverySwitch('application')],
  ['/elitea_core/capability_discovery_settings/', sample.capability_discovery_settings],
  ['/elitea_core/eval_monitoring_agents/', monitoringAgents],
  // Run now queues the agents it names, or every monitored one (Run all)
  [
    '/elitea_core/eval_monitoring_run/',
    (url, request) =>
      request
        .clone()
        .json()
        .catch(() => ({}))
        .then(body => ({
          started: true,
          counters: { queued: body?.application_ids?.length ?? monitored().length },
        })),
  ],
  ['/elitea_core/eval_monitoring/', monitoring],
  // the agent's Evaluate page (the agent link of Monitoring) reads its suites, datasets and dimensions as arrays, not
  // the fallback object
  ['/elitea_core/eval_dimensions/', []],
  ['/elitea_core/eval_suites/', []],
  ['/elitea_core/eval_datasets/', []],
  ['/project_info/', { can_manage_settings: true }],
  // The project picker: dev project 406 next to the sample user's personal one
  [
    '/projects/project/',
    [
      { id: 7, name: 'Personal' },
      { id: 406, name: 'Bugs & Features' },
    ],
  ],
  ['/platform_settings/', { complexity_enabled: true, cost_budgets_enabled: true }],
  ...ROUTES,
];

// The same answers for a viewer of the project: no settings rights (Monitoring's actions are admin-only)
export const projectQualityViewerRoutes = [
  ['/project_info/', { can_manage_settings: false }],
  ...projectQualityRoutes,
];
