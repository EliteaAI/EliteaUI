import { describe, expect, it } from 'vitest';

import {
  OWNER_ONLY_NOTE,
  TEST_RUN_ONLY_NOTE,
  describeRunNoteActions,
  findWaitingRun,
  formatTool,
  getCredentialOwnerId,
  getPausedCalls,
  getPausedMoreCount,
  getPausedTools,
  getRunDeciderId,
  getRunHistoryDeciderId,
  getRunHistoryDecisionNote,
  getRunNoteActions,
  getWaitingRunNeed,
  hasMissingCredential,
  isSignInUnanswerable,
  isStartedByUser,
  isTestRunRow,
} from '../waitingRun.helpers';

describe('isTestRunRow', () => {
  it('is false for no row', () => {
    expect(isTestRunRow(null)).toBe(false);
    expect(isTestRunRow(undefined)).toBe(false);
  });

  it('is false for a row without a run record', () => {
    expect(isTestRunRow({ execution_type: 'api', schedule_run: null })).toBe(false);
    expect(isTestRunRow({})).toBe(false);
  });

  it('is true for a run record without a schedule', () => {
    expect(isTestRunRow({ schedule_run: { schedule_id: null } })).toBe(true);
    expect(isTestRunRow({ schedule_run: {} })).toBe(true);
  });

  it('is false for a run record of a schedule, a webhook sample run included', () => {
    expect(isTestRunRow({ schedule_run: { schedule_id: 3 } })).toBe(false);
    expect(isTestRunRow({ schedule_run: { schedule_id: 3, trigger: 'test' } })).toBe(false);
  });
});

describe('getWaitingRunNeed', () => {
  it('reads the structured fields of the paused event', () => {
    expect(
      getWaitingRunNeed({ kind: 'paused', need: 'credential', toolkit: 'GitHub', credential: 'gh-main' }),
    ).toEqual({ need: 'credential', toolkit: 'GitHub', credential: 'gh-main' });
    expect(getWaitingRunNeed({ kind: 'paused', need: 'sign_in', toolkit: 'Jira' })).toEqual({
      need: 'sign_in',
      toolkit: 'Jira',
      credential: undefined,
    });
  });

  it('parses the credential name from the text of an older run', () => {
    const text = 'Paused for approval: credential gh-main not found. Add it, then approve.';
    expect(getWaitingRunNeed({ kind: 'paused', text })).toEqual({
      need: 'credential',
      toolkit: undefined,
      credential: 'gh-main',
    });
  });

  it('finds a later "credential X not found." after an earlier word that starts the same', () => {
    const text = 'Credentials are missing. Credential foo not found.';
    expect(getWaitingRunNeed({ kind: 'paused', text })).toEqual({
      need: 'credential',
      toolkit: undefined,
      credential: 'foo',
    });
  });

  it('reads the credential in any letter case and over a line break', () => {
    expect(getWaitingRunNeed({ kind: 'paused', text: 'CREDENTIAL\n gh-main \nNOT FOUND.' })).toMatchObject({
      need: 'credential',
      credential: 'gh-main',
    });
  });

  it('returns no need when no credential name stands between the words', () => {
    expect(getWaitingRunNeed({ kind: 'paused', text: 'Credential not found.' })).toEqual({});
    expect(getWaitingRunNeed({ kind: 'paused', text: 'Credential foo not found' })).toEqual({});
  });

  it('reads the first word after "toolkit" as the toolkit name', () => {
    const text = 'Paused: credential gh-main not found. Fix toolkit "GitHub" in this project.';
    expect(getWaitingRunNeed({ kind: 'paused', text })).toMatchObject({ toolkit: 'GitHub' });
  });

  it('keeps every word of a quoted toolkit name', () => {
    const text = "Paused: credential gh-main not found. Fix toolkit 'Jira Cloud' in this project.";
    expect(getWaitingRunNeed({ kind: 'paused', text })).toMatchObject({ toolkit: 'Jira Cloud' });
  });

  it('reads an unquoted toolkit name up to the first space', () => {
    const text = 'Paused: credential gh-main not found. Fix toolkit GitHub in this project.';
    expect(getWaitingRunNeed({ kind: 'paused', text })).toMatchObject({ toolkit: 'GitHub' });
  });

  it('parses a long toolkit text in linear time', () => {
    const text = `credential gh not found. toolkit ${'"'.repeat(20000)}`;
    const started = Date.now();
    getWaitingRunNeed({ kind: 'paused', text });
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('parses long text without a hit in linear time', () => {
    const text = 'credential '.repeat(20000);
    const started = Date.now();
    expect(getWaitingRunNeed({ kind: 'paused', text })).toEqual({});
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('parses the toolkit of a sign-in pause from the text', () => {
    expect(getWaitingRunNeed({ kind: 'paused', text: 'Paused: a sign-in is needed for Jira.' })).toEqual({
      need: 'sign_in',
      toolkit: 'Jira',
    });
  });

  it('keeps the structured toolkit when the text names the credential only', () => {
    const text = 'Paused for approval: credential "gh-main" not found.';
    expect(getWaitingRunNeed({ kind: 'paused', toolkit: 'GitHub', text })).toMatchObject({
      need: 'credential',
      toolkit: 'GitHub',
      credential: 'gh-main',
    });
  });

  it('returns no need for another pause or no event', () => {
    expect(
      getWaitingRunNeed({ kind: 'paused', text: 'Paused: Teams · post_message needs approval' }),
    ).toEqual({});
    expect(getWaitingRunNeed(undefined)).toEqual({});
  });
});

describe('getWaitingRunNeed for an event of the earlier pre-start kind', () => {
  it('returns no need for need tools, so the pause is read as a plain call-time pause', () => {
    const tools = [{ toolkit: 'github', tool: 'create_pull_request' }];
    expect(getWaitingRunNeed({ kind: 'paused', need: 'tools', tools, may_ask: tools })).toEqual({});
  });
});

describe('getPausedTools', () => {
  it('returns the tools of a call-time pause that lists several', () => {
    const tools = [
      { toolkit: 'github', tool: 'create_issue' },
      { toolkit: 'github', tool: 'delete_issue' },
    ];
    expect(getPausedTools({ kind: 'paused', tools })).toEqual(tools);
  });

  it('returns an empty list for an older event, a bad value or no event', () => {
    expect(getPausedTools({ kind: 'paused', text: 'Paused' })).toEqual([]);
    expect(getPausedTools({ kind: 'paused', tools: 'github' })).toEqual([]);
    expect(getPausedTools({ kind: 'paused', tools: [null, { toolkit: 'x' }] })).toEqual([]);
    expect(getPausedTools(undefined)).toEqual([]);
  });
});

describe('getPausedMoreCount', () => {
  const labels = count => Array.from({ length: count }, (_, index) => `a · t${index}`).join(', ');
  const tools = count => Array.from({ length: count }, (_, index) => ({ toolkit: 'a', tool: `t${index}` }));

  it('counts the tools the list lacks, not the tools the text lacks', () => {
    // 70 tools: the text names 10 and counts 60; the list holds 50
    expect(getPausedMoreCount({ text: `Paused: ${labels(10)} (+60 more)`, tools: tools(50) })).toBe(20);
    expect(getPausedMoreCount({ text: `Paused: ${labels(10)} (+43 more) `, tools: tools(50) })).toBe(3);
  });

  it('returns 0 when the list holds every tool the text counts', () => {
    expect(getPausedMoreCount({ text: `Paused: ${labels(10)} (+20 more)`, tools: tools(30) })).toBe(0);
    expect(getPausedMoreCount({ text: `Paused: ${labels(8)} (+1 more)`, tools: tools(9) })).toBe(0);
  });

  it('returns 0 for a complete text, a count inside the text, a bad value or no event', () => {
    expect(getPausedMoreCount({ text: `Paused: ${labels(2)}`, tools: tools(2) })).toBe(0);
    expect(getPausedMoreCount({ text: 'Paused (+2 more) for approval: a · t0', tools: tools(1) })).toBe(0);
    expect(getPausedMoreCount({ text: 42 })).toBe(0);
    expect(getPausedMoreCount(undefined)).toBe(0);
  });
});

describe('formatTool', () => {
  it('joins the toolkit and the tool with a dot', () => {
    expect(formatTool({ toolkit: 'github', tool: 'delete_file' })).toBe('github · delete_file');
  });

  it('shows the tool alone when the toolkit is unknown', () => {
    expect(formatTool({ tool: 'delete_file' })).toBe('delete_file');
  });
});

describe('hasMissingCredential', () => {
  const result = {
    blocking: [{ code: 'missing_credential', toolkit: 'GitHub' }],
    warnings: [{ code: 'sensitive_action', toolkit: 'Jira' }],
  };

  it('is true for a missing_credential finding of the toolkit, in any case', () => {
    expect(hasMissingCredential(result, 'github')).toBe(true);
  });

  it('reads the findings under notices, where "Pause and ask me" puts them', () => {
    const notices = { blocking: [], notices: [{ code: 'missing_credential', toolkit: 'GitHub' }] };
    expect(hasMissingCredential(notices, 'GitHub')).toBe(true);
  });

  it('is false when only another toolkit misses a credential', () => {
    expect(hasMissingCredential(result, 'Jira')).toBe(false);
    expect(hasMissingCredential({ blocking: [] }, 'GitHub')).toBe(false);
  });
});

describe('findWaitingRun', () => {
  it('returns the first run that waits for approval', () => {
    const waiting = { id: 2, status: 'waiting_for_approval' };
    expect(findWaitingRun([{ id: 1, status: 'success' }, waiting])).toBe(waiting);
    expect(findWaitingRun(undefined)).toBeUndefined();
  });
});

describe('getRunDeciderId', () => {
  const schedule = { owner: { id: 5 } };

  it('returns decider_id of the run, also when an admin started it', () => {
    expect(getRunDeciderId({ trigger: 'manual', requested_by: 9, decider_id: 5 }, schedule)).toBe(5);
  });

  it('returns decider_id of a run whose schedule has a new owner', () => {
    expect(getRunDeciderId({ trigger: 'cron', decider_id: 3 }, schedule)).toBe(3);
  });

  it('returns decider_id of a Test run without a schedule', () => {
    expect(getRunDeciderId({ isDraftRun: true, requested_by: 9, decider_id: 9 }, undefined)).toBe(9);
  });

  it('falls back to the schedule owner, not the starter, for a schedule run without decider_id', () => {
    expect(getRunDeciderId({ trigger: 'manual', requested_by: 9 }, schedule)).toBe(5);
    expect(getRunDeciderId({ trigger: 'cron' }, schedule)).toBe(5);
  });

  it('falls back to the starter of a Test run without decider_id', () => {
    expect(getRunDeciderId({ isDraftRun: true, requested_by: 9 }, undefined)).toBe(9);
  });

  it('returns undefined for a run with neither a decider nor a schedule', () => {
    expect(getRunDeciderId({ id: 1 }, undefined)).toBeUndefined();
    expect(getRunDeciderId(undefined, undefined)).toBeUndefined();
  });
});

describe('isStartedByUser', () => {
  it.each([{ isDraftRun: true }, { trigger: 'manual' }, { trigger: 'test' }])('is true for %o', run => {
    expect(isStartedByUser(run)).toBe(true);
  });

  it('is false for a cron run and a webhook run', () => {
    expect(isStartedByUser({ trigger: 'cron' })).toBe(false);
    expect(isStartedByUser({ trigger: 'webhook' })).toBe(false);
    expect(isStartedByUser(undefined)).toBe(false);
  });
});

describe('getCredentialOwnerId', () => {
  const schedule = { owner: { id: 5 } };

  it("returns the starter of an admin's Run now run, not the decider", () => {
    expect(getCredentialOwnerId({ trigger: 'manual', requested_by: 9, decider_id: 5 }, schedule)).toBe(9);
  });

  it('returns the starter of a Test run', () => {
    expect(getCredentialOwnerId({ isDraftRun: true, requested_by: 9, decider_id: 9 }, undefined)).toBe(9);
  });

  it('returns the decider of a cron run, whoever requested it', () => {
    expect(getCredentialOwnerId({ trigger: 'cron', requested_by: 9, decider_id: 5 }, schedule)).toBe(5);
  });

  it('returns the decider of a manual run without a starter', () => {
    expect(getCredentialOwnerId({ trigger: 'manual', requested_by: null, decider_id: 5 }, schedule)).toBe(5);
  });
});

describe('getRunNoteActions', () => {
  const all = ['pause', 'resume', 'change_owner', 'run'];

  it('lists Pause, Change owner and Run for an enabled schedule', () => {
    expect(getRunNoteActions({ enabled: true, allowed_actions: all })).toEqual([
      'pause',
      'change_owner',
      'run',
    ]);
  });

  it('lists Resume instead of Pause for a paused schedule', () => {
    expect(getRunNoteActions({ enabled: false, allowed_actions: all })).toEqual([
      'resume',
      'change_owner',
      'run',
    ]);
  });

  it('lists only what the server allows, and nothing for a member', () => {
    expect(getRunNoteActions({ enabled: true, allowed_actions: ['run'] })).toEqual(['run']);
    expect(getRunNoteActions({ enabled: true, allowed_actions: [] })).toEqual([]);
    expect(getRunNoteActions({ enabled: true })).toEqual([]);
  });
});

describe('describeRunNoteActions', () => {
  it('joins three actions with commas and "or"', () => {
    expect(describeRunNoteActions(['pause', 'change_owner', 'run'], 'schedule')).toBe(
      'You can pause the schedule, change its owner, or start a new run as yourself.',
    );
  });

  it('joins two actions with "or" and names the webhook', () => {
    expect(describeRunNoteActions(['pause', 'run'], 'webhook')).toBe(
      'You can pause the webhook or start a new run as yourself.',
    );
  });

  it('names one action alone and gives no text for none', () => {
    expect(describeRunNoteActions(['run'], 'schedule')).toBe('You can start a new run as yourself.');
    expect(describeRunNoteActions([], 'schedule')).toBe('');
  });
});

describe('getRunHistoryDeciderId', () => {
  const testRun = { schedule_id: null, status: 'waiting_for_approval', decider_id: 5 };

  it('is the decider of the run record for a Test run, a schedule run and a webhook run', () => {
    expect(getRunHistoryDeciderId({ author_id: 9, schedule_run: testRun })).toBe(5);
    expect(getRunHistoryDeciderId({ author_id: 9, schedule_run: { schedule_id: 3, decider_id: 7 } })).toBe(7);
  });

  it('is null for a run record that names no decider, an ended run included', () => {
    expect(getRunHistoryDeciderId({ author_id: 9, schedule_run: { schedule_id: 3, decider_id: null } })).toBe(
      null,
    );
    expect(getRunHistoryDeciderId({ author_id: 9, schedule_run: { schedule_id: 3 } })).toBe(null);
  });

  it('is the caller of an API or MCP row that has no run record', () => {
    expect(getRunHistoryDeciderId({ execution_type: 'api', author_id: 5, schedule_run: null })).toBe(5);
    expect(getRunHistoryDeciderId({ execution_type: 'mcp', author_id: 6 })).toBe(6);
  });

  it('is the caller of a paused API or MCP row, which the server lists as success, whatever its state', () => {
    ['success', 'running', 'failed', 'waiting_for_approval', null, undefined, 'something_new'].forEach(
      run_status => {
        expect(getRunHistoryDeciderId({ execution_type: 'api', author_id: 5, run_status })).toBe(5);
        expect(getRunHistoryDeciderId({ execution_type: 'mcp', author_id: 6, run_status })).toBe(6);
      },
    );
  });

  it('is null for an API row whose author is missing, and not false', () => {
    expect(getRunHistoryDeciderId({ execution_type: 'api', schedule_run: null })).toBe(null);
    expect(getRunHistoryDeciderId({ execution_type: 'api', author_id: null })).toBe(null);
  });

  it('is null for a chat row, an unknown type, an empty row and no row', () => {
    expect(getRunHistoryDeciderId({ execution_type: 'chat', author_id: 5, schedule_run: null })).toBe(null);
    expect(getRunHistoryDeciderId({ execution_type: 'other', author_id: 5 })).toBe(null);
    expect(getRunHistoryDeciderId({ author_id: 5 })).toBe(null);
    expect(getRunHistoryDeciderId({})).toBe(null);
    expect(getRunHistoryDeciderId(null)).toBe(null);
    expect(getRunHistoryDeciderId(undefined)).toBe(null);
  });

  it('prefers the run record over the author of an API row', () => {
    expect(getRunHistoryDeciderId({ execution_type: 'api', author_id: 9, schedule_run: testRun })).toBe(5);
  });
});

describe('getRunHistoryDecisionNote', () => {
  it('is the Test run note for a waiting run without a schedule', () => {
    expect(
      getRunHistoryDecisionNote({ schedule_run: { schedule_id: null, status: 'waiting_for_approval' } }),
    ).toBe(TEST_RUN_ONLY_NOTE);
  });

  it('is the owner note for a waiting run of a schedule or a webhook, a webhook sample run included', () => {
    const row = trigger => ({
      schedule_run: { schedule_id: 3, status: 'waiting_for_approval', trigger },
    });
    expect(getRunHistoryDecisionNote(row('cron'))).toBe(OWNER_ONLY_NOTE);
    expect(getRunHistoryDecisionNote(row('test'))).toBe(OWNER_ONLY_NOTE);
  });

  it('is null for a run that does not wait, an API row, a chat row and an unknown shape', () => {
    expect(getRunHistoryDecisionNote({ schedule_run: { schedule_id: null, status: 'running' } })).toBe(null);
    expect(getRunHistoryDecisionNote({ schedule_run: { schedule_id: 3, status: 'completed' } })).toBe(null);
    expect(getRunHistoryDecisionNote({ execution_type: 'api', author_id: 5, schedule_run: null })).toBe(null);
    expect(getRunHistoryDecisionNote({ execution_type: 'chat' })).toBe(null);
    expect(getRunHistoryDecisionNote({})).toBe(null);
    expect(getRunHistoryDecisionNote(null)).toBe(null);
  });
});

describe('isSignInUnanswerable', () => {
  const schedule = { owner: { id: 5 } };

  it('is true when an admin started a manual run the owner decides', () => {
    expect(isSignInUnanswerable({ trigger: 'manual', requested_by: 9, decider_id: 5 }, schedule)).toBe(true);
  });

  it('is false when the starter is the decider, for a Test run and for a scheduled run', () => {
    expect(isSignInUnanswerable({ trigger: 'manual', requested_by: 5, decider_id: 5 }, schedule)).toBe(false);
    expect(isSignInUnanswerable({ isDraftRun: true, requested_by: 9, decider_id: 9 }, undefined)).toBe(false);
    expect(isSignInUnanswerable({ trigger: 'cron', requested_by: 9, decider_id: 5 }, schedule)).toBe(false);
  });
});

describe('getPausedCalls', () => {
  const call = { toolkit_name: 'Files', tool_name: 'delete_file', tool_args: { path: 'a.txt' } };
  const shown = { toolkit: 'Files', tool: 'delete_file', args: { path: 'a.txt' } };

  it('reads one paused call and each of several', () => {
    expect(getPausedCalls({ hitlInterrupt: call })).toEqual([shown]);
    expect(getPausedCalls({ hitlInterrupt: call, hitlInterrupts: [call, call] })).toEqual([shown, shown]);
  });

  it('is empty without a message, a pause or arguments', () => {
    expect(getPausedCalls(undefined)).toEqual([]);
    expect(getPausedCalls({})).toEqual([]);
    expect(
      getPausedCalls({
        hitlInterrupts: [
          { ...call, tool_args: null },
          { ...call, tool_args: {} },
        ],
      }),
    ).toEqual([]);
  });
});
