import { PERMISSIONS } from '@/common/constants';

// Project Quality: one Settings page with the tabs Overview · Monitoring · Complexity · Discoverability in place of the
// three Settings items Complexity, Monitoring and Discoverability.
export const PROJECT_QUALITY_TABS = {
  overview: 'overview',
  monitoring: 'monitoring',
  complexity: 'complexity',
  discoverability: 'discoverability',
};

export const TABS = [
  { id: PROJECT_QUALITY_TABS.overview, label: 'Overview' },
  { id: PROJECT_QUALITY_TABS.monitoring, label: 'Monitoring', permission: PERMISSIONS.monitoring.read },
  { id: PROJECT_QUALITY_TABS.complexity, label: 'Complexity', permission: PERMISSIONS.complexity.view },
  {
    id: PROJECT_QUALITY_TABS.discoverability,
    label: 'Discoverability',
    permission: PERMISSIONS.discoverability.view,
  },
];

export const DEFAULT_TAB = PROJECT_QUALITY_TABS.overview;

// The page's address key for the open tab; each tab's own list state sits next to it in the same address
export const TAB_SEARCH_PARAM = 'tab';

// ⓘ of the header, per tab; Complexity's words are the team's (ComplexityInfo)
export const ABOUT = {
  [PROJECT_QUALITY_TABS.overview]: {
    title: 'What this page shows',
    lines: [
      ['Monitoring', 'the latest weekly evaluation of each monitored agent.'],
      ['Complexity', 'how much context, reasoning and tool work runs use.'],
      ['Discoverability', 'whether chats can find each entity on their own by its name and description.'],
    ],
  },
  [PROJECT_QUALITY_TABS.monitoring]: {
    title: 'What this tab shows',
    lines: [['Monitoring', 'the latest weekly evaluation of each monitored agent.']],
  },
  [PROJECT_QUALITY_TABS.discoverability]: {
    title: 'How the check works',
    lines: [
      [
        null,
        'Chats find and use these on their own only when their name and description pass the check. Fix one by opening it and reworking its description, or ask its author.',
      ],
    ],
  },
};

// Overview's tile of Complexity always counts the last 30 days, whatever period the tab shows
export const OVERVIEW_COMPLEXITY_DAYS = '30';

// The thresholds of Monitoring's statuses, as the backend rules set them (eval_monitoring_rules): a score under 50
// fails, a coverage under 80% warns. Shown in words on Overview until the answer carries them.
export const MONITORING_FAIL_BELOW = 50;
export const MONITORING_COVERAGE_BELOW = 80;

// Monitoring's «What needs you»: each reason is one status or reason filter of the Monitoring table
export const MONITORING_NEEDS = {
  failed: { id: 'failed', label: `Score below ${MONITORING_FAIL_BELOW}`, filters: { status: 'failed' } },
  oauth: { id: 'oauth', label: 'Needs an OAuth sign-in', filters: { reason: 'OAUTH_REQUIRED' } },
  history: { id: 'history', label: 'Not enough chat history', filters: { reason: 'NO_TRAFFIC' } },
  coverage: {
    id: 'coverage',
    label: `Coverage below ${MONITORING_COVERAGE_BELOW}%`,
    filters: { status: 'warning' },
  },
};

// The parts of each tile's bar; `color` is a palette path
export const MONITORING_PARTS = [
  { id: 'passed', label: 'Passed', color: 'success.main' },
  { id: 'warning', label: 'Warning', color: 'warning.main' },
  { id: 'failed', label: 'Failed', color: 'error.main' },
  { id: 'not_evaluated', label: 'Not Evaluated', color: 'text.disabled' },
];

export const DISCOVERY_PARTS = [
  { id: 'ok', label: 'Passed', color: 'success.main' },
  { id: 'needs_rework', label: 'Needs rework', color: 'warning.main' },
  { id: 'pending', label: 'Being checked', color: 'info.main' },
  { id: 'not_checked', label: 'Not checked yet', color: 'text.disabled' },
];

export const COMPLEXITY_PARTS = [
  { id: 'L', label: 'Low', color: 'success.main' },
  { id: 'M', label: 'Medium', color: 'info.main' },
  { id: 'H', label: 'High', color: 'warning.main' },
  { id: 'X', label: 'Extreme', color: 'error.main' },
  { id: 'pending', label: 'Not enough runs', color: 'text.disabled' },
];

export const NEED_ACTIONS = { run: 'run', rework: 'rework', signIn: 'signIn' };

// The Monitoring tab's list, kept in the address under these keys (the filters are the team's useAgentMonitoring ones)
export const MONITORING_SEARCH_PARAMS = {
  search: 'search',
  status: 'status',
  reason: 'reason',
  mode: 'mode',
  page: 'page',
  rowsPerPage: 'rows',
};

export const LIST_ROWS_PER_PAGE_OPTIONS = [10, 20, 50, 100];
export const MONITORING_FINISHED_FORMAT = 'MMM d, HH:mm';
export const MONITORING_LOAD_ERROR = 'Failed to load monitoring.';

// Discoverability's «What needs you»: what to rework, one chip per kind. A chip is its kind with the check «Needs
// rework»; it is kept in the address under DISCOVERY_NEED_PARAM, so the list's own kind and check filters stay free.
// The id is the API's kind word.
export const DISCOVERY_NEED_PARAM = 'need';
export const DISCOVERY_NEEDS = [
  { id: 'agent', label: 'Rework Agents', kind: 'agent' },
  { id: 'pipeline', label: 'Rework Pipelines', kind: 'pipeline' },
  { id: 'skill', label: 'Rework Skills', kind: 'skill' },
  { id: 'toolkit', label: 'Rework Toolkits', kind: 'toolkit' },
  { id: 'mcp', label: 'Rework MCPs', kind: 'mcp' },
];

// The API's own kind word for a toolkit row is «toolkit»; the Analytics icon set calls it «tool»
export const DISCOVERY_ICON_KINDS = { toolkit: 'tool' };
