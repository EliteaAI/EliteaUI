export const ALL_OPTION_VALUE = '';
export const NO_QUERY_PARAMS = {};

// `run_outcome` is a row's derived status; the API's `status` is the schedule run record's
export const FILTER_PARAMS = {
  schedule: 'schedule_id',
  run_outcome: 'run_outcome',
  trigger: 'trigger',
  version: 'version_id',
  tool: 'tool_name',
  complexity: 'complexity',
};

export const COMPLEXITY_OPTIONS = [
  { label: 'Low', value: 'L', color: 'success.main' },
  { label: 'Medium', value: 'M', color: 'info.main' },
  { label: 'High', value: 'H', color: 'warning.main' },
  { label: 'Extreme', value: 'X', color: 'error.main' },
  { label: 'Not scored yet', value: 'not_scored', color: 'text.secondary' },
];
export const COMPLEXITY_VALUES = COMPLEXITY_OPTIONS.map(option => option.value);

// The list API param of an execution type: runs without a run record are told apart by the chat's own type
export const EXECUTION_TYPE_PARAM = 'execution_type';

// The UI config key of Admin > Features > Run History > Record API and MCP Runs
export const RECORD_API_RUNS_KEY = 'record_api_runs';
// Admin > Features > Run History > Keep API and MCP Runs (days); 0 keeps them forever
export const API_RUNS_RETENTION_KEY = 'record_api_runs_retention_days';
// Runs in progress, shared runs and runs a history evaluation reads are kept longer, so the line says "older than"
export const apiRunsRetentionHint = days =>
  `API and MCP runs older than ${days} ${days === 1 ? 'day' : 'days'} are deleted every night.`;
export const API_RUNS_RETENTION_TITLE =
  'Runs still in progress, runs with a working share link and runs a history evaluation still reads are kept.';
// Shown on an option whose runs this environment does not record; earlier runs still match
export const NOT_RECORDED_HINT = 'Not recorded';
// The switch is read when the page loads, so the tooltip says a reload picks up a change
export const NOT_RECORDED_TITLE =
  'Recording of API and MCP runs is off on this environment. Only runs recorded earlier are listed. ' +
  'If an admin has just turned it on, reload the page.';

// One `trigger` value in the URL; `param` is the list API param it is sent as. `apiRun` marks the
// options whose runs are recorded only while RECORD_API_RUNS_KEY is on
export const TRIGGER_OPTIONS = [
  { label: 'Scheduled', value: 'cron', param: FILTER_PARAMS.trigger },
  { label: 'Manual', value: 'manual', param: FILTER_PARAMS.trigger },
  { label: 'Webhook', value: 'webhook', param: FILTER_PARAMS.trigger },
  { label: 'Test', value: 'test', param: FILTER_PARAMS.trigger },
  { label: 'Chat', value: 'chat', param: EXECUTION_TYPE_PARAM },
  { label: 'API', value: 'api', param: EXECUTION_TYPE_PARAM, apiRun: true },
  { label: 'MCP', value: 'mcp', param: EXECUTION_TYPE_PARAM, apiRun: true },
];
