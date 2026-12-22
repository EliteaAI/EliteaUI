import { describe, expect, it } from 'vitest';

import {
  agentUrl,
  analyzeErrorMessage,
  buildScorePath,
  deltaHint,
  evaluateForkOutcome,
  evaluateUrl,
  formatDelta,
  formatScore,
  fromSelectionItem,
  needsConsent,
  runAllDisabledReason,
  runNowErrorMessage,
  runNowMessage,
  runOneDisabledReason,
  runUrl,
  toAgentPayload,
  toModeLabel,
  toReasonLabel,
  toSampleLabel,
  toStatusLabel,
  toVersionLabel,
  versionChangedHint,
} from '../agentMonitoring.helpers';

// Shapes copied from a local GET eval_monitoring (project 4, 2026-12-07).
const HISTORY_ROW = {
  application_id: 5,
  agent_name: 'H-Traffic',
  status: 'passed',
  reason_code: null,
  mode: 'history',
  configured_mode: 'history',
  history: { window_days: 28, sampled: 4, conversations: 2, users: 2 },
  dataset_tier: 'agent_suite',
  version_policy: 'default',
  version_name: 'base',
};
const NEVER_RUN_ROW = {
  application_id: 9,
  status: 'not_evaluated',
  reason_code: 'NEVER_RUN',
  mode: null,
  configured_mode: 'hybrid',
  history: null,
};

describe('agentMonitoring.helpers labels', () => {
  it('labels known statuses and reasons, and shows unknown ones as they are', () => {
    expect(toStatusLabel('not_evaluated')).toBe('Not Evaluated');
    expect(toStatusLabel('mystery')).toBe('mystery');
    expect(toReasonLabel('NEVER_RUN')).toBe('Never run');
    expect(toReasonLabel('NO_TRAFFIC')).toBe('Not enough chat history');
    expect(toReasonLabel('NEW_CODE')).toBe('NEW_CODE');
    expect(toReasonLabel(null)).toBe('');
  });

  it('shows the turns a history result sampled, and the set mode for a never-run agent', () => {
    expect(toModeLabel(HISTORY_ROW)).toBe('History · 4 turns');
    expect(toModeLabel({ ...HISTORY_ROW, history: { sampled: 1 } })).toBe('History · 1 turn');
    expect(toModeLabel({ mode: 'live', history: null })).toBe('Live');
    expect(toModeLabel(NEVER_RUN_ROW)).toBe('Hybrid');
    expect(toModeLabel({ mode: null, configured_mode: null })).toBe('Environment default');
  });

  it('shows chats for history results and the dataset tier for live ones', () => {
    expect(toSampleLabel(HISTORY_ROW)).toBe('2 chats · 28 days');
    expect(toSampleLabel({ mode: 'live', dataset_tier: 'agent_suite' })).toBe('Agent suite');
    expect(toSampleLabel({ mode: 'live', dataset_tier: 'platform' })).toBe('Platform health check');
    expect(toSampleLabel({ mode: 'live', dataset_tier: 'new_tier' })).toBe('new_tier');
    expect(toSampleLabel(NEVER_RUN_ROW)).toBe('');
  });

  it('names the tag for agents monitored by tag, and says when no version has it', () => {
    expect(toVersionLabel(HISTORY_ROW)).toBe('base');
    expect(toVersionLabel({ version_policy: 'tag', version_tag: 'Prod', version_name: 'base' })).toBe(
      'base (tag: Prod)',
    );
    expect(toVersionLabel({ version_policy: 'tag', version_tag: 'prod', version_name: null })).toBe(
      'No version tagged "prod"',
    );
  });

  it('formats scores and deltas, and leaves missing values empty', () => {
    expect(formatScore(90.666)).toBe('90.7');
    expect(formatScore(null)).toBe('');
    expect(formatDelta(7.5)).toBe('+7.5');
    expect(formatDelta(-22.8)).toBe('−22.8');
    expect(formatDelta(0)).toBe('±0.0');
    expect(formatDelta(null)).toBe('');
  });

  it('links the agent and its run to their pages', () => {
    expect(agentUrl(5)).toBe('/agents/all/5?viewMode=owner');
    expect(evaluateUrl(5)).toBe('/agents/all/5/evaluate');
    expect(runUrl(5, 68)).toBe('/agents/all/5/evaluate/history?run=68&viewMode=owner');
  });
});

describe('agentMonitoring.helpers evaluating a forked version', () => {
  it('counts it queued only when the answer names that version', () => {
    expect(
      evaluateForkOutcome({ result: { started: true, queued_version_id: 31 }, versionId: 31 }).queued,
    ).toBe(true);
    expect(
      evaluateForkOutcome({ result: { joined: true, queued_version_id: 30 }, versionId: 31 }).queued,
    ).toBe(false);
    expect(
      evaluateForkOutcome({ result: { reason: 'already_in_job', already_in_job: [9] }, versionId: 31 }),
    ).toEqual(expect.objectContaining({ queued: false, canRetry: true }));
    const busy = evaluateForkOutcome({
      error: { status: 409, data: { reason: 'agent_busy', job_id: 5 } },
      versionId: 31,
    });
    expect(busy).toEqual({
      queued: false,
      canRetry: true,
      message: 'The agent is already being evaluated in job 5. Try again when it finishes.',
    });
    const limited = evaluateForkOutcome({
      error: { status: 429, data: { reason: 'cooldown' } },
      versionId: 31,
    });
    expect(limited.canRetry).toBe(false);
  });

  it('words an Analyze rate limit and the platform switch', () => {
    expect(analyzeErrorMessage({ status: 429, data: { retry_after: 61 } })).toBe(
      'Too many analyses in this project; try again in 2 min.',
    );
    expect(analyzeErrorMessage({ status: 409, data: { reason: 'monitoring_disabled' } })).toMatch(
      /turned off/,
    );
    expect(analyzeErrorMessage({ status: 500, data: { error: 'LLM analysis failed' } })).toBe(
      'LLM analysis failed',
    );
  });

  it('names the earlier result a delta is measured against', () => {
    expect(deltaHint('live')).toBe('vs previous live run');
    expect(deltaHint('history')).toBe('vs previous history run');
    expect(deltaHint(null)).toBe('');
  });
});

describe('agentMonitoring.helpers Run now', () => {
  it('describes a started job, a joined one, and skipped agents', () => {
    expect(
      runNowMessage({ started: true, counters: { queued: 1 }, already_in_job: [], cooling_down: [] }),
    ).toBe('1 agent(s) queued for evaluation.');
    expect(runNowMessage({ joined: true, counters: { queued: 1 }, cooling_down: [5] })).toBe(
      '1 agent(s) added to the evaluation already running. 1 ran less than 5 minutes ago and were skipped.',
    );
    expect(runNowMessage({ joined: false, reason: 'already_in_job', already_in_job: [5, 6] })).toBe(
      '2 already queued.',
    );
  });

  it('explains refusals in plain words', () => {
    expect(runNowErrorMessage({ status: 429, data: { reason: 'cooldown', retry_after: 241 } })).toBe(
      'These agents ran less than 5 minutes ago. Try again in about 5 min.',
    );
    expect(runNowErrorMessage({ data: { reason: 'nothing_monitored' } })).toMatch(/No monitored agent/);
    expect(runNowErrorMessage({ data: { error: 'Boom' } })).toBe('Boom');
    expect(runNowErrorMessage(undefined)).toBe('The evaluation could not be started.');
  });
});

describe('agentMonitoring.helpers picker payloads', () => {
  it('sends only what the admin set, and history settings only for history modes', () => {
    expect(toAgentPayload({ applicationId: 7, mode: '' })).toEqual({
      application_id: 7,
      version_policy: 'default',
      settings: {},
    });
    expect(
      toAgentPayload({ applicationId: 7, mode: 'live', historyWindowDays: 10, historyMaxTurns: 5 }),
    ).toEqual({
      application_id: 7,
      version_policy: 'default',
      settings: { mode: 'live' },
    });
    expect(
      toAgentPayload({
        applicationId: 5,
        mode: 'history',
        historyWindowDays: 14,
        historyMaxTurns: null,
        versionPolicy: 'tag',
        versionTag: ' prod ',
      }),
    ).toEqual({
      application_id: 5,
      version_policy: 'tag',
      version_tag: 'prod',
      settings: { mode: 'history', history_window_days: 14 },
    });
  });

  it('round-trips a selection row into the picker', () => {
    const item = {
      application_id: 5,
      version_policy: 'tag',
      version_tag: 'prod',
      settings: { mode: 'history', history_max_turns: 4 },
    };
    expect(toAgentPayload(fromSelectionItem(item))).toEqual({
      application_id: 5,
      version_policy: 'tag',
      version_tag: 'prod',
      settings: { mode: 'history', history_max_turns: 4 },
    });
  });

  it('warns about consent only for history modes without it', () => {
    expect(needsConsent('history', false)).toBe(true);
    expect(needsConsent('hybrid', false)).toBe(true);
    expect(needsConsent('live', false)).toBe(false);
    expect(needsConsent('history', true)).toBe(false);
    expect(needsConsent('', false)).toBe(false);
  });
});

describe('agentMonitoring.helpers score sparkline', () => {
  it('draws on the fixed score scale, clamps, and skips missing points', () => {
    expect(buildScorePath([100, 100])).toBe('M 0.0,2.0 L 100.0,2.0');
    expect(buildScorePath([0, 50, 120])).toBe('M 0.0,26.0 L 50.0,14.0 L 100.0,2.0');
    expect(buildScorePath([null, 50])).toBe('M 50.0,14.0');
    expect(buildScorePath([])).toBe('');
  });
});

describe('agentMonitoring.helpers disabled reasons and version note', () => {
  it('says why Run all and a row Run now are disabled, or nothing when they are not', () => {
    expect(runAllDisabledReason({ monitored: 0, isRunning: false })).toBe('Add agents to monitoring first.');
    expect(runAllDisabledReason({ monitored: 3, isRunning: true })).toBe('Starting the evaluation…');
    expect(runAllDisabledReason({ monitored: 3, isRunning: false })).toBe('');
    expect(runOneDisabledReason({ state: 'running', isRunning: false })).toBe(
      'This agent is being evaluated now.',
    );
    expect(runOneDisabledReason({ state: 'pending', isRunning: false })).toBe(
      'This agent is already queued for evaluation.',
    );
    expect(runOneDisabledReason({ state: null, isRunning: true })).toBe('Starting the evaluation…');
    expect(runOneDisabledReason({ state: null, isRunning: false })).toBe('');
  });

  it('notes a last result scored on another version than the next one', () => {
    expect(versionChangedHint({ version_id: 7, evaluated_version_id: 5 })).toMatch(/earlier version/);
    expect(versionChangedHint({ version_id: 5, evaluated_version_id: 5 })).toBe('');
    // Never evaluated: nothing to compare
    expect(versionChangedHint({ version_id: 5, evaluated_version_id: null })).toBe('');
  });
});
