import { buildRoute } from '@/[fsd]/shared/lib/helpers/navigation.helpers';
import RouteDefinitions from '@/routes';

import {
  DATASET_TIER_LABELS,
  MONITORING_MODE_LABELS,
  MONITORING_REASON_LABELS,
  MONITORING_STATUS_LABELS,
  MONITORING_TRIGGER_LABELS,
  VERSION_POLICIES,
} from '../constants/agentMonitoring.constants';

export const toStatusLabel = status => MONITORING_STATUS_LABELS[status] ?? status ?? '';

export const toReasonLabel = reasonCode =>
  reasonCode ? (MONITORING_REASON_LABELS[reasonCode] ?? reasonCode) : '';

export const toTriggerLabel = trigger => (trigger ? (MONITORING_TRIGGER_LABELS[trigger] ?? trigger) : '');

// "History · 4 turns": the mode the last result was scored in, with the turns it sampled. An agent
// that has not run yet shows the mode it is set to; with neither, it follows the environment.
export const toModeLabel = row => {
  const mode = row?.mode ?? row?.configured_mode;
  if (!mode) return 'Environment default';
  const label = MONITORING_MODE_LABELS[mode] ?? mode;
  const sampled = row?.history?.sampled;
  if (row?.mode && row.mode !== 'live' && Number.isFinite(sampled)) {
    return `${label} · ${sampled} ${sampled === 1 ? 'turn' : 'turns'}`;
  }
  return label;
};

// The dataset tier a live result ran on, or the chats a history result sampled.
export const toSampleLabel = row => {
  const history = row?.history;
  if (row?.mode && row.mode !== 'live' && history) {
    const chats = history.conversations ?? 0;
    return `${chats} ${chats === 1 ? 'chat' : 'chats'} · ${history.window_days ?? '?'} days`;
  }
  return row?.dataset_tier ? (DATASET_TIER_LABELS[row.dataset_tier] ?? row.dataset_tier) : '';
};

// The version the next evaluation runs: the default one, or the newest with the agent's tag
export const toVersionLabel = row => {
  const name = row?.version_name ?? '';
  if (row?.version_policy === VERSION_POLICIES.tag) {
    return name ? `${name} (tag: ${row.version_tag})` : `No version tagged "${row.version_tag}"`;
  }
  return name;
};

// Set when the last result scored another version than the one the next evaluation runs (the default
// changed, or a newer version got the tag), so its score is not read as this version's
export const versionChangedHint = row =>
  row?.evaluated_version_id && row?.version_id && row.evaluated_version_id !== row.version_id
    ? 'The last result is for an earlier version; the next evaluation scores this one.'
    : '';

export const formatScore = score => (Number.isFinite(score) ? score.toFixed(1) : '');

export const formatPercent = value => (Number.isFinite(value) ? `${Math.round(value)}%` : '');

// The delta's tooltip: which earlier result it is measured against (the server compares the newest
// result with the previous one of the same mode, so a live fork is not read against a history score)
export const deltaHint = deltaMode => {
  const label = MONITORING_MODE_LABELS[deltaMode];
  return label ? `vs previous ${label.toLowerCase()} run` : '';
};

// "+7.5" / "−3.0" / "±0.0"; empty without two scored results.
export const formatDelta = delta => {
  if (!Number.isFinite(delta)) return '';
  if (delta === 0) return '±0.0';
  return `${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)}`;
};

// common/utils DEFAULT_ENTITY_TAB; not imported, since that module needs a browser and these
// helpers stay pure
const DEFAULT_ENTITY_TAB = 'all';

export const agentUrl = applicationId =>
  `${buildRoute(RouteDefinitions.ApplicationsDetail, { tab: DEFAULT_ENTITY_TAB, agentId: applicationId })}?viewMode=owner`;

// The agent's Evaluate page: where a monitored agent is opened from the Monitoring tab
export const evaluateUrl = applicationId =>
  buildRoute(RouteDefinitions.ApplicationsEvaluate, { tab: DEFAULT_ENTITY_TAB, agentId: applicationId });

// `run` is the search param the evaluation history page selects a run by.
export const runUrl = (applicationId, runId) => {
  const params = new URLSearchParams({
    run: String(runId),
    viewMode: 'owner',
  });
  return `${buildRoute(RouteDefinitions.ApplicationsEvaluateHistory, { tab: DEFAULT_ENTITY_TAB, agentId: applicationId })}?${params}`;
};

// What a Run now answer means to the admin, as one line.
export const runNowMessage = result => {
  const queued = result?.counters?.queued ?? 0;
  const parts = [];
  if (result?.started) parts.push(`${queued} agent(s) queued for evaluation.`);
  else if (result?.joined) parts.push(`${queued} agent(s) added to the evaluation already running.`);
  if (result?.already_in_job?.length) parts.push(`${result.already_in_job.length} already queued.`);
  if (result?.cooling_down?.length) {
    parts.push(`${result.cooling_down.length} ran less than 5 minutes ago and were skipped.`);
  }
  return parts.join(' ') || 'Nothing to run.';
};

const minutesFrom = seconds => Math.max(1, Math.ceil((seconds ?? 60) / 60));

export const MONITORING_DISABLED_MESSAGE =
  'Agent monitoring is turned off by the platform administrator. Picks are kept; nothing is evaluated or analysed.';

// Run now refusals the server answers with a non-2xx status (eval_monitoring_run.py).
export const runNowErrorMessage = error => {
  const data = error?.data ?? {};
  switch (data.reason) {
    case 'cooldown':
      return `These agents ran less than 5 minutes ago. Try again in about ${minutesFrom(data.retry_after)} min.`;
    case 'daily_limit':
      return `The daily limit of version evaluations is reached for this agent. Try again in about ${minutesFrom(data.retry_after)} min.`;
    case 'agent_busy':
      return `The agent is already being evaluated${data.job_id ? ` in job ${data.job_id}` : ''}. Try again when it finishes.`;
    case 'job_full': {
      const count = data.deferred?.length ?? 0;
      return `The evaluation already running is full${count ? `: ${count} agent(s) were not added` : ''}. Try again when it finishes.`;
    }
    case 'monitoring_disabled':
      return MONITORING_DISABLED_MESSAGE;
    case 'project_excluded':
      return 'The platform administrator excluded this project from agent evaluation.';
    case 'nothing_monitored':
      return 'No monitored agent can be evaluated right now.';
    case 'maintenance':
      return 'The platform is in maintenance; try again later.';
    default:
      return data.error ?? 'The evaluation could not be started.';
  }
};

// "Evaluate the new version now": queued only when the answer names this version. A 200 without it
// (the agent was already in the job for another version) is a refusal like the 4xx ones.
export const evaluateForkOutcome = ({ result, error, versionId }) => {
  if (error) {
    return {
      queued: false,
      message: runNowErrorMessage(error),
      canRetry: error?.data?.reason === 'agent_busy',
    };
  }
  if ((result?.started || result?.joined) && result?.queued_version_id === versionId) {
    return {
      queued: true,
      message: "The new version is queued; its result shows in the agent's row when it finishes.",
    };
  }
  return {
    queued: false,
    message:
      'The new version was not queued: the agent is already in the evaluation running now. Try again when it finishes.',
    canRetry: true,
  };
};

// Analyze with AI refusals worth their own wording; anything else uses the server's message.
export const analyzeErrorMessage = (error, fallback = 'The analysis failed.') => {
  const data = error?.data ?? {};
  if (error?.status === 429 || data.reason === 'rate_limited') {
    return `Too many analyses in this project; try again in ${minutesFrom(data.retry_after)} min.`;
  }
  if (data.reason === 'monitoring_disabled') return MONITORING_DISABLED_MESSAGE;
  return data.error ?? fallback;
};

// Body for a picked agent; settings the admin left on "environment default" are not sent.
export const toAgentPayload = ({
  applicationId,
  mode,
  historyWindowDays,
  historyMaxTurns,
  versionPolicy,
  versionTag,
}) => {
  const settings = {};
  if (mode) settings.mode = mode;
  if (mode && mode !== 'live') {
    if (Number.isInteger(historyWindowDays)) settings.history_window_days = historyWindowDays;
    if (Number.isInteger(historyMaxTurns)) settings.history_max_turns = historyMaxTurns;
  }
  const policy = versionPolicy === VERSION_POLICIES.tag ? VERSION_POLICIES.tag : VERSION_POLICIES.default;
  return {
    application_id: applicationId,
    version_policy: policy,
    ...(policy === VERSION_POLICIES.tag ? { version_tag: (versionTag ?? '').trim() } : {}),
    settings,
  };
};

// A picker entry from a selection row (``monitoredAgents`` item).
export const fromSelectionItem = item => ({
  applicationId: item.application_id,
  mode: item.settings?.mode ?? '',
  historyWindowDays: item.settings?.history_window_days ?? null,
  historyMaxTurns: item.settings?.history_max_turns ?? null,
  versionPolicy: item.version_policy ?? VERSION_POLICIES.default,
  versionTag: item.version_tag ?? '',
});

export const runAllDisabledReason = ({ monitored, isRunning, monitoringEnabled = true }) => {
  if (!monitoringEnabled) return MONITORING_DISABLED_MESSAGE;
  if (isRunning) return 'Starting the evaluation…';
  if (!monitored) return 'Add agents to monitoring first.';
  return '';
};

export const runOneDisabledReason = ({ state, isRunning, monitoringEnabled = true }) => {
  if (!monitoringEnabled) return MONITORING_DISABLED_MESSAGE;
  if (state === 'running') return 'This agent is being evaluated now.';
  if (state) return 'This agent is already queued for evaluation.';
  if (isRunning) return 'Starting the evaluation…';
  return '';
};

export const needsConsent = (mode, historyConsent) => Boolean(mode && mode !== 'live' && !historyConsent);

// An SVG path over viewBox "0 0 100 28" on the fixed 0-100 score scale, so a flat run of 100s
// draws high and a flat run of 40s low (a max-scaled line would draw both at the top).
export const buildScorePath = (points = []) => {
  const scores = points.filter(Number.isFinite).map(score => Math.min(Math.max(score, 0), 100));
  if (!scores.length) return '';
  const n = scores.length;
  const coords = scores.map((score, i) => {
    const x = n === 1 ? 50 : (i / (n - 1)) * 100;
    const y = 26 - (score / 100) * 24;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return `M ${coords.join(' L ')}`;
};
