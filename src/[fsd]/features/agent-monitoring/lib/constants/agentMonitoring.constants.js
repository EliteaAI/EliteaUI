// Values elitea_core's eval_monitoring_rules / eval_auto_rules produce; an unknown value is shown as is.

export const MONITORING_STATUSES = {
  passed: 'passed',
  warning: 'warning',
  failed: 'failed',
  notEvaluated: 'not_evaluated',
};

export const MONITORING_STATUS_LABELS = {
  [MONITORING_STATUSES.passed]: 'Passed',
  [MONITORING_STATUSES.warning]: 'Warning',
  [MONITORING_STATUSES.failed]: 'Failed',
  [MONITORING_STATUSES.notEvaluated]: 'Not Evaluated',
};

// Tile order on the page; `monitored` counts every row.
export const MONITORING_TILES = [
  { key: 'monitored', label: 'Monitored' },
  { key: MONITORING_STATUSES.passed, label: 'Passed' },
  { key: MONITORING_STATUSES.warning, label: 'Warning' },
  { key: MONITORING_STATUSES.failed, label: 'Failed' },
  { key: MONITORING_STATUSES.notEvaluated, label: 'Not Evaluated' },
];

// Shown for an agent with no finished evaluation yet; the server never stores it on an item.
export const NEVER_RUN_REASON = 'NEVER_RUN';

export const MONITORING_REASON_LABELS = {
  [NEVER_RUN_REASON]: 'Never run',
  HITL_REQUIRED: 'Needs human approval',
  OAUTH_REQUIRED: 'Needs an OAuth sign-in',
  AGENT_BROKEN: 'Agent is broken',
  TIMEOUT: 'Timed out',
  OWNER_UNAVAILABLE: 'Owner cannot run it',
  BUDGET_BLOCKED: 'Budget exhausted',
  NO_DATASET: 'No dataset',
  // Same wording as the Super Admin dashboard (admin_ui evalAuto.helpers.js)
  NO_TRAFFIC: 'Not enough chat history',
  OTHER: 'Other',
};

export const MONITORING_MODES = {
  live: 'live',
  history: 'history',
  hybrid: 'hybrid',
};

export const MONITORING_MODE_LABELS = {
  [MONITORING_MODES.live]: 'Live',
  [MONITORING_MODES.history]: 'History',
  [MONITORING_MODES.hybrid]: 'Hybrid',
};

export const MONITORING_MODE_HINTS = {
  [MONITORING_MODES.live]: "Runs the agent on its dataset, or on the platform's health-check questions",
  [MONITORING_MODES.history]: 'Scores stored chat turns; the agent is not run',
  [MONITORING_MODES.hybrid]: 'History first; live when there is too little chat history',
};

export const MONITORING_TRIGGER_LABELS = {
  scheduled: 'Scheduled',
  manual: 'Manual',
};

export const VERSION_POLICIES = {
  default: 'default',
  tag: 'tag',
};

// The server's bounds (eval_monitoring_rules.AGENT_SETTING_BOUNDS); it clamps out-of-range values.
export const HISTORY_WINDOW_DAYS = { min: 1, max: 90 };
export const HISTORY_MAX_TURNS = { min: 1, max: 50 };

// Dataset tiers a live result ran on (eval_auto_rules TIER_*), worded as on the Super Admin dashboard
export const DATASET_TIER_LABELS = {
  agent_default: 'Agent default dataset',
  agent_suite: 'Agent suite',
  agent_only_suite: 'Agent suite',
  project: 'Project default dataset',
  platform: 'Platform health check',
};

// The view's page size: the most agents a project can monitor (max_monitored_agents_per_project's
// upper bound), so the whole selection is one page
export const MONITORING_VIEW_LIMIT = 500;

// Refetch while the project has agents queued or running (the view's `active`): results land as
// each one settles, and a monitoring job usually takes minutes. The wait grows while the job stays
// open (each refresh rebuilds every row), and starts over when it opens again or the admin acts.
export const MONITORING_POLL_INTERVALS_MS = [15_000, 30_000, 60_000];
// A monitoring job usually ends in minutes; past this the page stops polling and offers a reload
export const MONITORING_POLL_MAX_MS = 30 * 60_000;
