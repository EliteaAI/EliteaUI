export const WAITING_NEED = { CREDENTIAL: 'credential', SIGN_IN: 'sign_in' };

const MORE_TEXT = /\(\+(\d+) more\)$/;

// Flat patterns without a repeated group, so the run time stays linear on long server text. The global flag
// lets a search start at an index; `matchFrom` resets it on every call.
const CREDENTIAL_PREFIX = /credential\s/gi;
const CREDENTIAL_SUFFIX = /\snot found\./gi;
const SIGN_IN_PREFIX = /a sign-in is needed for\s/gi;
// A quoted toolkit name keeps all its words (up to 100 characters, which bounds the scan); an unquoted one is the
// first word after "toolkit" and ends at a space, a quote or a full stop
const TOOLKIT_TEXT = /toolkit\s+(?:["']([^"']{1,100})["']|["']?([^\s"'.]+))/i;
const toolkitFromText = text => {
  const hit = TOOLKIT_TEXT.exec(text);
  return hit?.[1] ?? hit?.[2];
};

const matchFrom = (pattern, text, from) => {
  pattern.lastIndex = from;
  return pattern.exec(text);
};

// The first non-empty text between a `prefix` hit and the next `suffix` hit (the end of the text when there is
// no `suffix`). A hit of `prefix` that is not followed by a `suffix` ends the search: no later hit can have one.
const textBetween = (text, prefix, suffix) => {
  let hit = matchFrom(prefix, text, 0);
  while (hit) {
    const from = hit.index + hit[0].length;
    const tail = suffix ? matchFrom(suffix, text, from) : null;
    if (suffix && !tail) return undefined;
    const value = text.slice(from, tail ? tail.index : undefined).trim();
    if (value) return value;
    hit = matchFrom(prefix, text, from);
  }
  return undefined;
};

// The signed-in server name ends at the first full stop
const signInTarget = text => {
  const target = textBetween(text, SIGN_IN_PREFIX);
  return target?.split('.')[0].trim() || undefined;
};

const TOOL_SEPARATOR = ' · ';

const unquote = value => value?.trim().replace(/^["'`](.*)["'`]$/, '$1') || undefined;

const toToolList = list =>
  Array.isArray(list) ? list.filter(item => item && typeof item === 'object' && item.tool) : [];

/** The sensitive tools a paused event names, as `[{ toolkit, tool }]`. An older event has none. */
export const getPausedTools = pausedEvent => toToolList(pausedEvent?.tools);

/**
 * How many tools the list does not show. The server cuts the text and the `tools` array at different
 * points: the `(+N more)` at the end of the text counts the tools the text does not name, and the text names
 * the labels written as `Toolkit · tool` before it. So the hidden tools are those labels plus N, minus the
 * tools the list holds. 0 when the text has no `(+N more)` or the list holds every tool.
 */
export const getPausedMoreCount = pausedEvent => {
  const text = typeof pausedEvent?.text === 'string' ? pausedEvent.text.trimEnd() : '';
  const match = MORE_TEXT.exec(text);
  if (!match) return 0;
  const namedInText = text.slice(0, match.index).split(TOOL_SEPARATOR).length - 1;
  return Math.max(0, namedInText + Number(match[1]) - getPausedTools(pausedEvent).length);
};

export const getPausedCalls = message => {
  const interrupts = message?.hitlInterrupts?.length ? message.hitlInterrupts : [message?.hitlInterrupt];
  return interrupts
    .filter(interrupt => Object.keys(interrupt?.tool_args ?? {}).length > 0)
    .map(({ toolkit_name: toolkit, tool_name: tool, tool_args: args }) => ({ toolkit, tool, args }));
};

/** One tool as the user reads it: `Toolkit · tool`. */
export const formatTool = ({ toolkit, tool }) => (toolkit ? `${toolkit}${TOOL_SEPARATOR}${tool}` : `${tool}`);

/**
 * What a paused run waits for, read from its paused event: `{ need, toolkit, credential }`.
 * The server sends the structured fields `need`, `toolkit` and `credential`. A run paused before it did
 * has only the text, so the text is parsed as a fallback. `need` is undefined for any other pause.
 */
export const getWaitingRunNeed = pausedEvent => {
  if (!pausedEvent) return {};
  const { need, toolkit, credential, text = '' } = pausedEvent;
  if (need === WAITING_NEED.CREDENTIAL || need === WAITING_NEED.SIGN_IN)
    return { need, toolkit: unquote(toolkit), credential: unquote(credential) };

  const missing = textBetween(text, CREDENTIAL_PREFIX, CREDENTIAL_SUFFIX);
  if (missing)
    return {
      need: WAITING_NEED.CREDENTIAL,
      toolkit: unquote(toolkit) ?? unquote(toolkitFromText(text)),
      credential: unquote(credential) ?? unquote(missing),
    };
  const signIn = signInTarget(text);
  if (signIn) return { need: WAITING_NEED.SIGN_IN, toolkit: unquote(toolkit) ?? unquote(signIn) };
  return {};
};

// Under "Pause and ask me" the server moves this finding from `blocking` to `notices`, so all three lists count.
// A finding or a call without a toolkit name matches any toolkit.
export const findMissingCredential = (result, toolkit) =>
  [...(result?.blocking ?? []), ...(result?.warnings ?? []), ...(result?.notices ?? [])].find(
    finding =>
      finding.code === 'missing_credential' &&
      (!toolkit || !finding.toolkit || finding.toolkit.toLowerCase() === toolkit.toLowerCase()),
  );

export const hasMissingCredential = (result, toolkit) => !!findMissingCredential(result, toolkit);

export const findWaitingRun = runs => (runs ?? []).find(run => run.status === 'waiting_for_approval');

/**
 * The user who may approve, reject or answer a sign-in of a waiting run: `decider_id` of the run detail. For a run
 * of a schedule or webhook it is the owner at the start of the run, also when an admin started it; for a Test run
 * it is the starter. Until the detail has loaded (or on an older server) the fallback is the safe one: the starter
 * of a Test run, else the current schedule owner, never the starter of a schedule run.
 */
export const getRunDeciderId = (run, schedule) => {
  if (run?.decider_id != null) return run.decider_id;
  if (run?.isDraftRun) return run.requested_by;
  return schedule?.owner?.id;
};

const MANUAL_TRIGGERS = ['manual', 'test'];

// A manual run or a Test run acts with the credentials of the user who started it
export const isStartedByUser = run => Boolean(run?.isDraftRun) || MANUAL_TRIGGERS.includes(run?.trigger);

/**
 * The user whose credentials and sign-in the run needs: the starter of a manual or Test run, else the decider. For
 * a Run now of an admin it is the admin, while the decider stays the schedule owner.
 */
export const getCredentialOwnerId = (run, schedule) =>
  isStartedByUser(run) && run?.requested_by != null ? run.requested_by : getRunDeciderId(run, schedule);

/**
 * A sign-in token belongs to one user. When the starter of a manual run is not the decider, the starter cannot
 * answer for the owner and the owner has no token for the starter, so nobody can finish the sign-in.
 */
export const isSignInUnanswerable = (run, schedule) => {
  const deciderId = getRunDeciderId(run, schedule);
  return (
    isStartedByUser(run) && run?.requested_by != null && deciderId != null && run.requested_by !== deciderId
  );
};

export const OWNER_ONLY_NOTE = 'Only the owner can approve or reject this run.';
export const TEST_RUN_ONLY_NOTE = 'Only the user who started this Test run can approve or reject it';

// A row of Run History has a run record (`schedule_run`) when a schedule, a webhook or a Test run made it. A Test run
// is the one without a schedule; its trigger is not a safe sign, because a webhook sample run also has `test`.
const CALLER_EXECUTION_TYPES = ['api', 'mcp'];
const WAITING_STATUS = 'waiting_for_approval';

/** A Run History row of a Test run: it has a run record, and the record has no schedule. */
export const isTestRunRow = row => Boolean(row?.schedule_run) && row.schedule_run.schedule_id == null;

/**
 * The user who decides the waiting run of a Run History row, or null. A row with a run record: its `decider_id`
 * (the starter of a Test run, the schedule owner of a schedule run). An API or MCP row has no run record: its
 * caller, `author_id`. The server lists a paused API or MCP run as `success`, so `run_status` cannot tell a paused
 * run from an ended one; the pending card in the chat is the live signal. Any other row, a chat for one, has no
 * decider, so its buttons stay disabled.
 */
export const getRunHistoryDeciderId = row => {
  if (!row) return null;
  if (row.schedule_run) return row.schedule_run.decider_id ?? null;
  if (!CALLER_EXECUTION_TYPES.includes(row.execution_type)) return null;
  return row.author_id ?? null;
};

/**
 * Why a waiting run of a Run History row cannot be decided by a viewer who is not its decider: the Test run text or
 * the schedule text. Null for a row that is not a waiting run with a run record (an API or MCP row gets no text).
 */
export const getRunHistoryDecisionNote = row => {
  const run = row?.schedule_run;
  if (!run || run.status !== WAITING_STATUS) return null;
  return isTestRunRow(row) ? TEST_RUN_ONLY_NOTE : OWNER_ONLY_NOTE;
};

// What a viewer who may not decide can do instead, in the order of the note. The server's `allowed_actions`
// decides: a member without rights gets none. Pause and Resume follow the state of the schedule.
export const getRunNoteActions = schedule => {
  const allowed = schedule?.allowed_actions ?? [];
  return [
    schedule?.enabled && allowed.includes('pause') && 'pause',
    !schedule?.enabled && allowed.includes('resume') && 'resume',
    allowed.includes('change_owner') && 'change_owner',
    allowed.includes('run') && 'run',
  ].filter(Boolean);
};

// "You can pause the schedule, change its owner, or start a new run as yourself." for all three actions
export const describeRunNoteActions = (actions, noun) => {
  const phrase = {
    pause: `pause the ${noun}`,
    resume: `resume the ${noun}`,
    change_owner: 'change its owner',
    run: 'start a new run as yourself',
  };
  const phrases = actions.map(action => phrase[action]);
  if (!phrases.length) return '';
  const last = phrases.pop();
  if (!phrases.length) return `You can ${last}.`;
  return `You can ${phrases.join(', ')}${phrases.length > 1 ? ',' : ''} or ${last}.`;
};

export const describeNeed = ({ need, toolkit, credential }, pausedText, hasToolList) => {
  const name = toolkit || 'the toolkit';
  if (need === WAITING_NEED.SIGN_IN) return `Toolkit "${name}" needs you to sign in.`;
  if (need === WAITING_NEED.CREDENTIAL)
    return credential
      ? `Toolkit "${name}" has no usable credential "${credential}".`
      : `Toolkit "${name}" has no usable credential.`;
  if (hasToolList) return 'It needs your approval for these sensitive tools.';
  return pausedText || 'This run is paused and waits for your decision.';
};

const BLOCKED_REASON = 'Provide the credential first';
const NO_SIGN_IN_REASON = 'A run that an admin started cannot answer a sign-in';
const NO_SIGN_IN_TEXT = `${NO_SIGN_IN_REASON}. The schedule owner can reject this run. The admin can start a new Test run as themselves.`;

// The texts of the Action needed card for the user the run acts as (`actorLabel`) and the viewer
export const getActorTexts = ({
  toolkitLabel,
  isOtherActor,
  actorLabel,
  noSignIn,
  credentialPending,
  isSignIn,
}) => {
  const required = `Authorization is required for toolkit "${toolkitLabel}".`;
  let blockedReason;
  if (credentialPending)
    blockedReason = isOtherActor ? `The ${actorLabel} must provide the credential first` : BLOCKED_REASON;
  else if (isSignIn && noSignIn) blockedReason = NO_SIGN_IN_REASON;
  else if (isSignIn && isOtherActor) blockedReason = `The ${actorLabel} must sign in to the toolkit first`;
  return {
    blockedReason,
    authorizationText: isOtherActor
      ? `${required} The ${actorLabel} must provide the credential, then approve.`
      : `${required} Provide the credential, then approve.`,
    signInText: noSignIn
      ? `${required} ${NO_SIGN_IN_TEXT}`
      : isOtherActor
        ? `${required} The ${actorLabel} must authorize it, then approve.`
        : `${required} Authorize now, then approve.`,
  };
};
