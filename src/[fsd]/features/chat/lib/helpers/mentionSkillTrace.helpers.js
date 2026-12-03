import { TOOL_ACTION_TYPES, ToolActionStatus } from '@/common/constants';

// A ~name mention applies a skill without any tool call, so nothing reaches the
// execution trace. These helpers synthesize the same chip presentationally from
// meta.invoked_skills / agent_start data; the DB keeps only real calls.

const MENTION_SKILL_ID_PREFIX = 'mention-skill-';

const isMentionSkillAction = action =>
  typeof action?.id === 'string' && action.id.startsWith(MENTION_SKILL_ID_PREFIX);

const parseInputs = inputs => {
  if (typeof inputs !== 'string') return inputs;
  try {
    return JSON.parse(inputs);
  } catch {
    return null;
  }
};

const skillNameOfAction = action => {
  if (action?.toolMeta?.toolkit_name !== 'skills') return null;
  const inputs = parseInputs(action?.toolInputs);
  if (typeof inputs?.skill === 'string') return inputs.skill;
  return typeof action?.toolMeta?.loaded_skill === 'string' ? action.toolMeta.loaded_skill : null;
};

// load_skill also answers when it serves nothing (user-only, unknown, unavailable); only these
// two answers put the skill in effect. Mirrors the SDK's LOADED_SKILL_PREFIX_RE and
// LOAD_SKILL_ALREADY_ACTIVE_RE, which the indexer matches for meta.invoked_skills.
const SKILL_IN_EFFECT_OUTPUT = /^\s*Skill "[^"]+" is (?:now active|already (?:loaded|active))/;

const isSkillLoadAction = action =>
  action?.name === 'load_skill' &&
  action?.toolMeta?.toolkit_name === 'skills' &&
  !isMentionSkillAction(action);

export const isUnappliedSkillLoad = action => {
  if (action?.skillNotApplied) return true;
  if (!isSkillLoadAction(action)) return false;
  if (action.isError) return true;
  const output = action.toolOutputs;
  return typeof output === 'string' && output.trim() !== '' && !SKILL_IN_EFFECT_OUTPUT.test(output);
};

// A load that served nothing leaves the ~mention chip as the skill's only trace.
const hasSkillAction = (toolActions, name) => {
  const key = name.trim().toLowerCase();
  return (toolActions || []).some(
    action => !isUnappliedSkillLoad(action) && (skillNameOfAction(action) || '').trim().toLowerCase() === key,
  );
};

// Trace rows written before the loaded_skill stamp resolve to no name, so any
// meta entry might belong to one of them — synthesizing next to one duplicates it.
export const hasUnresolvedSkillAction = toolActions =>
  (toolActions || []).some(
    action => action?.toolMeta?.toolkit_name === 'skills' && skillNameOfAction(action) === null,
  );

const buildMentionSkillAction = (skill, createdAt) => ({
  name: 'load_skill',
  id: `${MENTION_SKILL_ID_PREFIX}${skill.name.trim().toLowerCase()}`,
  status: ToolActionStatus.complete,
  toolInputs: { skill: skill.name },
  // meta records identity, not provenance — never claim a ~mention here.
  toolOutputs: `Skill "${skill.name}" was applied to this turn.`,
  toolMeta: {
    toolkit_name: 'skills',
    toolkit_type: 'internal',
    display_name: 'Skills',
    icon_meta: skill.icon_meta,
    loaded_skill: skill.name,
  },
  created_at: createdAt,
  timestamp: createdAt,
  content: '',
  type: TOOL_ACTION_TYPES.Tool,
});

export const mentionSkillActions = (toolActions, skills, createdAt) =>
  (skills || [])
    .filter(skill => typeof skill?.name === 'string' && skill.name.trim())
    .filter(skill => !hasSkillAction(toolActions, skill.name))
    .map(skill => buildMentionSkillAction(skill, createdAt));

// Reloaded trace rows carry no output, so the message's invoked_skills (written by the indexer
// from the same outcome test) decides; meta without the list predates it and keeps the chip.
export const markUnappliedSkillLoads = (toolActions, invokedSkills) => {
  if (!Array.isArray(invokedSkills)) return toolActions;
  const appliedNames = new Set(
    invokedSkills
      .map(skill => (typeof skill?.name === 'string' ? skill.name.trim().toLowerCase() : ''))
      .filter(Boolean),
  );
  return (toolActions || []).map(action => {
    const name = isSkillLoadAction(action) ? skillNameOfAction(action) : null;
    return name && !appliedNames.has(name.trim().toLowerCase())
      ? { ...action, skillNotApplied: true }
      : action;
  });
};

// The ~mention chip stands in for its skill until a real call of that skill is running or in
// effect; it shows again when every such call served nothing, in any order of events. It is
// flagged, not dropped, so the thinking view's positional step cursor never shifts.
export const flagSupersededMentionSkillActions = toolActions => {
  const realActions = (toolActions || []).filter(action => !isMentionSkillAction(action));
  return (toolActions || []).map(action => {
    const superseded =
      isMentionSkillAction(action) && hasSkillAction(realActions, skillNameOfAction(action) || '');
    if (superseded === !!action.hiddenBySkillCall) return action;
    return { ...action, hiddenBySkillCall: superseded };
  });
};
