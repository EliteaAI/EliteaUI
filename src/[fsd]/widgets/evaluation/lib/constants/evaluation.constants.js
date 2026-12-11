export const EVAL_ENGINE = {
  ai: 'ai',
  human: 'human',
  code: 'code',
};

export const EVAL_TIER = {
  project: 'project',
  agent_adhoc: 'agent_adhoc',
  platform: 'platform',
};

export const EVAL_SCALE_TYPE = {
  binary: 'binary',
  ordinal: 'ordinal',
  continuous: 'continuous',
};

export const EVAL_POLARITY = {
  higher_better: 'higher_better',
  lower_better: 'lower_better',
};

export const EVAL_RETURN_CONTRACT = {
  bool: 'bool',
  number: 'number',
};

export const POLARITY_OPTIONS = [
  { value: EVAL_POLARITY.higher_better, label: 'Higher is better' },
  { value: EVAL_POLARITY.lower_better, label: 'Lower is better' },
];

export const TARGET_OPERATOR_OPTIONS = [
  { value: '>=', label: '≥ (at least)' },
  { value: '>', label: '> (greater than)' },
  { value: '<=', label: '≤ (at most)' },
  { value: '<', label: '< (less than)' },
  { value: '==', label: '= (equals)' },
];

// Simplified success criteria for new dimension modal (subset of TARGET_OPERATOR_OPTIONS)
export const SUCCESS_CRITERIA_OPTIONS = [
  { value: '>=', label: 'At least (>=)' },
  { value: '<=', label: 'At most (<=)' },
  { value: '==', label: 'Exactly (=)' },
];

// Simplified target selector for pass/fail (binary) dimensions — a numeric target/operator
// pair doesn't read naturally on a 0/1 scale, so this maps to targetValue '1'/'0' with the
// '==' operator instead of exposing the generic Success Criteria + Target Value inputs.
export const PASS_FAIL_TARGET_OPTIONS = [
  { value: 'none', label: 'No target' },
  { value: 'pass', label: 'Must pass' },
  { value: 'fail', label: 'Must fail' },
];

// UI presets for scale type that auto-fill min/max values. Maps to EVAL_SCALE_TYPE.
export const SCALE_TYPE_PRESET = {
  score: 'score',
  rating: 'rating',
  passFail: 'pass_fail',
  custom: 'custom',
};

export const SCALE_TYPE_PRESET_OPTIONS = [
  { value: SCALE_TYPE_PRESET.score, label: 'Score (1-100)' },
  { value: SCALE_TYPE_PRESET.rating, label: 'Rating (1-5)' },
  { value: SCALE_TYPE_PRESET.passFail, label: 'Pass/Fail' },
  { value: SCALE_TYPE_PRESET.custom, label: 'Custom' },
];

export const SCALE_TYPE_PRESET_CONFIG = {
  [SCALE_TYPE_PRESET.score]: { scaleType: EVAL_SCALE_TYPE.continuous, min: 1, max: 100 },
  [SCALE_TYPE_PRESET.rating]: { scaleType: EVAL_SCALE_TYPE.ordinal, min: 1, max: 5 },
  [SCALE_TYPE_PRESET.passFail]: { scaleType: EVAL_SCALE_TYPE.binary, min: 0, max: 1 },
  [SCALE_TYPE_PRESET.custom]: { scaleType: EVAL_SCALE_TYPE.continuous, min: null, max: null },
};

// Kinds of evaluation-side fix the "Enhance with AI" analysis can propose. Mirrors EvalFixKind
// in elitea_core (models/pd/enhance_from_eval.py) — the strings are the API contract.
export const EVAL_FIX_KIND = {
  dimensionRubric: 'dimension_rubric',
  dimensionTarget: 'dimension_target',
  datasetCaseExpected: 'dataset_case_expected',
  datasetCoverageGap: 'dataset_coverage_gap',
};

// A coverage gap describes a case that does not exist yet, so there is nothing to patch — it is
// review material the user acts on by hand in the dataset editor.
export const AUTO_APPLICABLE_EVAL_FIX_KINDS = [
  EVAL_FIX_KIND.dimensionRubric,
  EVAL_FIX_KIND.dimensionTarget,
  EVAL_FIX_KIND.datasetCaseExpected,
];

export const ENHANCE_STEP_KEYS = {
  analysis: 'analysis',
  instructions: 'instructions',
  dimensions: 'dimensions',
  datasetCases: 'dataset_cases',
};

// Where accepted instruction edits are saved; a new version is the default (non-destructive)
export const APPLY_TARGET = {
  fork: 'fork',
  inPlace: 'in_place',
};

// Importance levels for dimension weighting
export const IMPORTANCE = {
  low: 'low',
  medium: 'medium',
  high: 'high',
  critical: 'critical',
  custom: 'custom',
};

export const IMPORTANCE_OPTIONS = [
  { value: IMPORTANCE.low, label: 'Low' },
  { value: IMPORTANCE.medium, label: 'Medium' },
  { value: IMPORTANCE.high, label: 'High' },
  { value: IMPORTANCE.critical, label: 'Critical' },
  { value: IMPORTANCE.custom, label: 'Custom' },
];

export const IMPORTANCE_WEIGHT_MAP = {
  [IMPORTANCE.low]: 1,
  [IMPORTANCE.medium]: 2,
  [IMPORTANCE.high]: 3,
  [IMPORTANCE.critical]: 4,
};

export const EVALUATION_DOCS_URL = 'https://docs.elitea.ai/how-tos/agents-pipelines/agent-evaluation-faq';

// RBAC permission strings (must match backend check_api decorators, §19.6).
export const EVAL_PERMISSIONS = {
  dimensionRead: 'models.applications.evaluation.dimension.read',
  dimensionCreate: 'models.applications.evaluation.dimension.create',
  dimensionUpdate: 'models.applications.evaluation.dimension.update',
  dimensionDelete: 'models.applications.evaluation.dimension.delete',
  suiteRead: 'models.applications.evaluation.suite.read',
  suiteCreate: 'models.applications.evaluation.suite.create',
  suiteUpdate: 'models.applications.evaluation.suite.update',
  suiteDelete: 'models.applications.evaluation.suite.delete',
  datasetRead: 'models.applications.evaluation.dataset.read',
  datasetCreate: 'models.applications.evaluation.dataset.create',
  datasetUpdate: 'models.applications.evaluation.dataset.update',
  datasetDelete: 'models.applications.evaluation.dataset.delete',
  runRead: 'models.applications.evaluation.run.read',
  runCreate: 'models.applications.evaluation.run.create',
  runDelete: 'models.applications.evaluation.run.delete',
  humanScoreRead: 'models.applications.evaluation.human_score.read',
  humanScoreCreate: 'models.applications.evaluation.human_score.create',
};

// Eval run lifecycle (§14.2). Backend EvalRunStatus: a run is created, moves to
// running, then reaches finished, errored, or cancelled. The progress screen (#6)
// polls until a terminal status is reached. `cancelled` is kept distinct from
// `errored` so a deliberate stop is not read as a failure of the agent or rubric.
export const EVAL_RUN_STATUS = {
  created: 'created',
  running: 'running',
  finished: 'finished',
  errored: 'errored',
  cancelled: 'cancelled',
};

export const EVAL_RUN_TRIGGER = {
  offline_batch: 'offline_batch',
  on_demand: 'on_demand',
  // Started by the environment-wide scheduled evaluation, not by a person.
  scheduled: 'scheduled',
  // Scored by the scheduled evaluation from the agent's stored chat turns; the agent was not run.
  history: 'history',
};

// Per-result status (§17.5). Distinct from EVAL_RUN_STATUS: an individual
// eval_result row is 'ok', 'error' (scorer/sandbox failed), 'pending_human'
// (awaiting a manual score), or 'skipped' (e.g. reference-based validation with
// no expected_output). Backend: STATUS_* in evaluation_run_orchestration.py.
export const EVAL_RESULT_STATUS = {
  ok: 'ok',
  error: 'error',
  pending_human: 'pending_human',
  skipped: 'skipped',
};

// Conversation stores the promote picker can browse. Both live in the single
// `Conversation` table and are told apart by its `source` column: chat sessions
// are 'elitea', while run history is written as 'agent' (agent runs) or
// 'pipeline' (pipeline / scheduled / webhook runs). The list endpoint accepts a
// comma-separated set, so run history asks for both.
export const PROMOTE_CONVERSATION_SOURCE = {
  chat: 'elitea',
  runHistory: 'agent,pipeline',
};

// Binding "kind" derived from which reference column is populated (§13.1). One
// of dimension_id / platform_key is always set.
export const EVAL_BINDING_KIND = {
  dimension: 'dimension',
  platform: 'platform',
};

// Evidence-scope toggles for a binding (§13.2). Keys match the backend
// evidence_scope JSON shape { structure, input, output, trajectory, usage }. When
// `output` is in scope and the dataset case has an expected_output, it's attached
// to the judge automatically — there's no separate toggle for it. `trajectory`
// gives the scorer the recorded tool calls (and the case's expected_trajectory);
// `usage` gives it the run's token / cost usage (#6809, #6716).
export const EVIDENCE_SCOPE_OPTIONS = [
  { key: 'output', label: 'Output' },
  { key: 'input', label: 'Input' },
  { key: 'structure', label: 'Agent structure' },
  { key: 'trajectory', label: 'Trajectory' },
  { key: 'usage', label: 'Usage' },
];

export const DEFAULT_EVIDENCE_SCOPE = {
  structure: false,
  input: true,
  output: true,
  trajectory: false,
  usage: false,
};

// Scope a freshly created dimension / code validation starts with. Distinct from
// DEFAULT_EVIDENCE_SCOPE, which mirrors the backend fallback used when a stored
// binding's scope omits keys.
export const NEW_ITEM_EVIDENCE_SCOPE = {
  structure: false,
  input: false,
  output: true,
  trajectory: false,
  usage: false,
};

// Dataset case provenance (§17). Set by the backend; the UI only displays it.
export const EVAL_CASE_SOURCE = {
  manual: 'manual',
  import: 'import',
  conversation: 'conversation',
};

export const EVAL_CASE_SOURCE_LABEL = {
  [EVAL_CASE_SOURCE.manual]: 'Manual',
  [EVAL_CASE_SOURCE.import]: 'Import',
  [EVAL_CASE_SOURCE.conversation]: 'Chat',
};

export const DEFAULT_DATASET_FORM = {
  name: '',
  description: '',
  isShared: false,
};

export const DEFAULT_SUITE_FORM = {
  name: '',
  description: '',
};

// Socket events carrying live run progress. Backend: SioEvents in
// elitea_core/utils/sio_utils.py — the room is keyed by run id alone.
export const EVAL_SIO_EVENTS = {
  eval_run_progress: 'eval_run_progress',
  eval_run_enter_room: 'eval_run_enter_room',
  eval_run_leave_room: 'eval_run_leave_room',
  eval_run_room_joined: 'eval_run_room_joined',
};

// Fallback poll used while progress is not being pushed. Push is the normal path, so this is a
// degraded mode — but "connected" is not the same as "receiving", so it stays armed until the
// server confirms the room join (see useEvalRunLiveProgress).
export const EVAL_RUN_FALLBACK_POLL_MS = 10000;

// Server-side page caps the UI must opt into, or reads silently truncate. Backend:
// DEFAULT/MAX_CASE_LIMIT in evaluation_dataset_utils.py (200/1000) and
// DEFAULT/MAX_RESULT_LIMIT in evaluation_result_utils.py (500/2000). The scorecard asks for the
// maximum in one shot because it renders a whole run at once; the dataset view pages instead.
export const EVAL_DATASET_CASE_PAGE_SIZE = 200;
export const EVAL_RESULT_MAX_LIMIT = 2000;

// P1 hard cap on cases per dataset (#6349). Backend: MAX_CASES_PER_DATASET in
// evaluation_dataset_utils.py — keep this in sync with the server-side constant.
export const MAX_CASES_PER_DATASET = 10;

export const DIMENSION_BADGE_TOOLTIP_DELAY = 1000;

export const DIMENSION_BADGE_TOOLTIP = {
  target: 'The score or rating that must satisfy the selected success criterion for this dimension to pass.',
  weight: 'Indicates how significant this dimension is when interpreting the overall evaluation result.',
};

export const DIMENSION_ENGINE_TOOLTIP = {
  [EVAL_ENGINE.ai]: "This dimension is evaluated using the suite's judge model.",
  [EVAL_ENGINE.human]: 'This dimension requires manual review.',
  [EVAL_ENGINE.code]: 'This dimension is evaluated using Python validation logic.',
};

// Steps of the Build with AI dimension modal: prompt → generation → pick drafts ⇄ edit one draft.
export const BUILD_DIMENSION_STEPS = {
  input: 'input',
  loading: 'loading',
  select: 'select',
  review: 'review',
};

// What an offline-batch run recorded about one case (#6809 P1, design §13).
export const TRAJECTORY_STATE = {
  recorded: 'recorded',
  notRecorded: 'not_recorded',
  notApplicable: 'not_applicable',
};

export const TRAJECTORY_STATE_MESSAGE = {
  timeout: 'The agent timed out, so no steps were returned.',
  no_envelope: 'The agent run returned no step data.',
  structure_only: 'This run only scored the agent configuration, so the agent was not executed.',
  unsupported: 'This agent type is not executed by batch runs, so there is no trajectory.',
};

// Agent outcomes of a case that the run stopped on rather than scored (#6809 item 2, design §4.5).
export const CASE_EXECUTION_STATUS = {
  // The input guardrail (#6886) refused the case input before the agent ran
  guardrailBlocked: 'guardrail_blocked',
  guardrailPaused: 'guardrail_paused',
  parked: 'parked',
};

// Tool-step statuses a guardrail produced: a sensitive tool refused, an MCP call waiting on auth, or
// the call that paused the run for a human (`ask_user`, a HITL guard).
export const GUARDRAIL_STEP_STATUSES = ['blocked', 'action_required', 'paused'];

export const TRAJECTORY_STEP_KIND = {
  llm: 'llm',
  tool: 'tool',
  // A pipeline node that ran (#7015); the llm/tool steps it made carry its name in `node`
  node: 'node',
};
