import { describe, expect, it } from 'vitest';

import {
  MENTION_EVERYONE_USER,
  areDetailsOfParticipant,
  areSameMentionSelections,
  buildMentionableUsers,
  findChatParticipantOfEntity,
  getDefaultActiveParticipant,
  getEveryoneUserIds,
  getSkillUnavailableReason,
  groupParticipantsByKind,
  isSameChatEntity,
  isSavedConversation,
  isSkippedContainerParticipant,
  resolveChatSkillParticipant,
  shouldDeselectParticipant,
  toMemberParticipant,
  validationBlocksChat,
} from '../participants.helpers';

// --- isSkippedContainerParticipant — #5778 depth-aware container gate -------- //
//
// #5680 banned ANY container agent from being bound as an adhoc chat tool. #5778
// relaxes that to a TIER BUDGET: a container is skipped (shows the "runs only as
// active" hint) only when nesting it would exceed max_agent_nesting_tiers. The
// backend now emits agent_subtree_tiers + max_agent_nesting_tiers on the
// participant meta; when present the gate is depth-aware, when absent it falls
// back to the pre-#5778 blunt is_container ban.

const application = 'application';

const makeParticipant = (metaOverrides = {}) => ({
  entity_name: application,
  entity_settings: {},
  meta: { is_container: true, ...metaOverrides },
});

describe('isSkippedContainerParticipant — #5778 depth-aware gate', () => {
  it('does not skip a non-container participant', () => {
    expect(isSkippedContainerParticipant(makeParticipant({ is_container: false }))).toBe(false);
  });

  it('does not skip a null/undefined participant', () => {
    expect(isSkippedContainerParticipant(null)).toBe(false);
    expect(isSkippedContainerParticipant(undefined)).toBe(false);
  });

  it('allows a pipeline whose transparent agent subtree fits', () => {
    const p = makeParticipant({ agent_subtree_tiers: 2, max_agent_nesting_tiers: 3 });
    p.entity_settings.agent_type = 'pipeline';
    expect(isSkippedContainerParticipant(p)).toBe(false);
  });

  it('skips a pipeline whose agent descendants exceed the budget', () => {
    const p = makeParticipant({ agent_subtree_tiers: 3, max_agent_nesting_tiers: 3 });
    p.entity_settings.agent_type = 'pipeline';
    expect(isSkippedContainerParticipant(p)).toBe(true);
  });

  it('does NOT skip a container that still fits the tier budget (the screenshot-1 fix)', () => {
    // A tier-2 container (its own subtree is 2 tiers) under a max of 3 fits — it
    // is bindable and must NOT show the absolute-ban hint.
    expect(
      isSkippedContainerParticipant(makeParticipant({ agent_subtree_tiers: 2, max_agent_nesting_tiers: 3 })),
    ).toBe(false);
  });

  it('skips a container whose subtree fills the budget before adding the adhoc root', () => {
    expect(
      isSkippedContainerParticipant(makeParticipant({ agent_subtree_tiers: 3, max_agent_nesting_tiers: 3 })),
    ).toBe(true);
  });

  it('skips a container whose own subtree already exceeds the budget', () => {
    expect(
      isSkippedContainerParticipant(makeParticipant({ agent_subtree_tiers: 4, max_agent_nesting_tiers: 3 })),
    ).toBe(true);
  });

  it('falls back to the blunt is_container ban when tier fields are absent', () => {
    // Older backend payload with no tier fields → preserve pre-#5778 behavior so
    // a stale payload neither crashes nor spuriously unblocks.
    expect(isSkippedContainerParticipant(makeParticipant())).toBe(true);
  });

  it('falls back to the blunt ban when only one tier field is present', () => {
    expect(isSkippedContainerParticipant(makeParticipant({ agent_subtree_tiers: 2 }))).toBe(true);
    expect(isSkippedContainerParticipant(makeParticipant({ max_agent_nesting_tiers: 3 }))).toBe(true);
  });
});

// --- areDetailsOfParticipant — guards against mixing two participants -------- //
//
// Participant details are fetched asynchronously, so right after a switch they can
// still describe the participant selected before. Consumers that combine participant
// fields with details fields (version lists, version ids) must gate on this, otherwise
// they send one agent's version id under another agent's id and the backend rejects it.

const makeDetailsParticipant = entityId => ({
  entity_name: application,
  entity_meta: { id: entityId, project_id: 406 },
  entity_settings: {},
});

describe('areDetailsOfParticipant', () => {
  it('accepts details carrying the same entity id', () => {
    expect(areDetailsOfParticipant({ id: 562 }, makeDetailsParticipant(562))).toBe(true);
  });

  it('accepts a string/number id mix, since ids arrive in both shapes', () => {
    expect(areDetailsOfParticipant({ id: '562' }, makeDetailsParticipant(562))).toBe(true);
    expect(areDetailsOfParticipant({ id: 562 }, makeDetailsParticipant('562'))).toBe(true);
  });

  it('rejects details of another agent', () => {
    expect(areDetailsOfParticipant({ id: 601 }, makeDetailsParticipant(562))).toBe(false);
  });

  it('rejects details that are still empty', () => {
    expect(areDetailsOfParticipant({}, makeDetailsParticipant(562))).toBe(false);
    expect(areDetailsOfParticipant(null, makeDetailsParticipant(562))).toBe(false);
    expect(areDetailsOfParticipant(undefined, makeDetailsParticipant(562))).toBe(false);
  });

  it('rejects a missing participant or one without an entity id', () => {
    expect(areDetailsOfParticipant({ id: 562 }, null)).toBe(false);
    expect(areDetailsOfParticipant({ id: 562 }, { entity_meta: {} })).toBe(false);
  });
});

describe('getDefaultActiveParticipant', () => {
  const skill = { id: 7, entity_name: 'skill' };
  const user = { id: 1, entity_name: 'user' };

  it('makes the skill active in a skill run conversation', () => {
    expect(getDefaultActiveParticipant({ source: 'skill', participants: [user, skill] })).toBe(skill);
  });

  it('keeps ordinary chats without an active participant', () => {
    expect(getDefaultActiveParticipant({ source: 'elitea', participants: [user, skill] })).toBeUndefined();
    expect(getDefaultActiveParticipant(undefined)).toBeUndefined();
  });
});

describe('getSkillUnavailableReason', () => {
  it('blames the version while the skill still lists versions to pick from', () => {
    expect(getSkillUnavailableReason(true, [{ id: 252 }])).toBe('version');
  });

  it('blames the skill when it has no versions left', () => {
    expect(getSkillUnavailableReason(true, [])).toBe('skill');
    expect(getSkillUnavailableReason(true, undefined)).toBe('skill');
  });

  it('gives no reason while the skill can run', () => {
    expect(getSkillUnavailableReason(false, [{ id: 252 }])).toBeUndefined();
  });
});

describe('resolveChatSkillParticipant', () => {
  const draft = {
    id: 602,
    entity_name: 'skill',
    entity_meta: { id: 602, project_id: 2 },
    entity_settings: { version_id: 704 },
  };
  const userParticipant = { id: 602, entity_name: 'user', entity_meta: { id: 602, project_id: 2 } };
  const chatSkill = {
    id: 41,
    entity_name: 'skill',
    entity_meta: { id: '602', project_id: '2' },
    entity_settings: { version_id: 704, llm_settings: { model_name: 'haiku' } },
  };

  it('finds the chat participant of the skill, not one that shares its entity id', () => {
    expect(resolveChatSkillParticipant([userParticipant, chatSkill], draft)).toBe(chatSkill);
  });

  it('keeps the version the canvas shows when the participant has none yet', () => {
    const unpinned = { ...chatSkill, entity_settings: {} };
    expect(resolveChatSkillParticipant([unpinned], draft)).toEqual({
      ...unpinned,
      entity_settings: { version_id: 704 },
    });
  });

  it('never replaces the version the chat participant is pinned to', () => {
    const otherVersionCanvas = { ...draft, entity_settings: { version_id: 705 } };
    expect(resolveChatSkillParticipant([chatSkill], otherVersionCanvas).entity_settings.version_id).toBe(704);
  });

  it('finds nothing for a skill of another project or a skill not in the chat', () => {
    expect(
      findChatParticipantOfEntity([chatSkill], { ...draft, entity_meta: { id: 602, project_id: 1 } }),
    ).toBeUndefined();
    expect(resolveChatSkillParticipant([userParticipant], draft)).toBeUndefined();
    expect(resolveChatSkillParticipant(undefined, draft)).toBeUndefined();
  });
});

describe('isSameChatEntity', () => {
  const skill = { id: 41, entity_name: 'skill', entity_meta: { id: 602, project_id: 2 } };

  it('matches the same skill across chat and canvas objects', () => {
    expect(
      isSameChatEntity(skill, { id: 602, entity_name: 'skill', entity_meta: { id: '602', project_id: '2' } }),
    ).toBe(true);
  });

  it('tells apart another project, another entity type and a missing side', () => {
    expect(isSameChatEntity(skill, { ...skill, entity_meta: { id: 602, project_id: 1 } })).toBe(false);
    expect(isSameChatEntity(skill, { ...skill, entity_name: 'application' })).toBe(false);
    expect(isSameChatEntity(skill, undefined)).toBe(false);
    expect(isSameChatEntity(null, skill)).toBe(false);
  });
});

describe('chat gating of a participant that only needs a sign-in (#7585)', () => {
  const error = (message, requiresAuthorization) => ({
    configuration_type: 'dataverse',
    message,
    requires_authorization: requiresAuthorization,
  });
  const nested = (...errors) => `Value error, ${JSON.stringify({ __connection_errors__: errors })}`;
  const SIGN_IN = error('Sign in to Dataverse to connect this credential.', true);
  const WRONG_SECRET = error('The client secret is wrong or expired.', false);
  const toolkitEntry = requiresAuthorization => ({
    type: 'connection_error',
    msg: 'Sign in to Dataverse to connect this credential.',
    requires_authorization: requiresAuthorization,
  });

  it('lets a participant chat when every error only needs a sign-in', () => {
    expect(validationBlocksChat([], [nested(SIGN_IN)])).toBe(false);
    expect(validationBlocksChat([], [nested(SIGN_IN, SIGN_IN), nested(SIGN_IN)])).toBe(false);
    expect(validationBlocksChat([toolkitEntry(true)], [])).toBe(false);
  });

  it('blocks a participant with any error a sign-in will not clear', () => {
    expect(validationBlocksChat([], [nested(WRONG_SECRET)])).toBe(true);
    expect(validationBlocksChat([], [nested(SIGN_IN, WRONG_SECRET)])).toBe(true);
    expect(validationBlocksChat([toolkitEntry(false)], [])).toBe(true);
    expect(validationBlocksChat([], ['Value error, Application misconfiguration error'])).toBe(true);
    expect(validationBlocksChat([{ type: 'missing', msg: 'Field required' }], [])).toBe(true);
  });

  it('does not block a participant without errors', () => {
    expect(validationBlocksChat([], [])).toBe(false);
  });

  it('keeps an active sign-in-only participant selected and deselects the others', () => {
    expect(shouldDeselectParticipant(true, true, false)).toBe(false);
    expect(shouldDeselectParticipant(true, false, false)).toBe(true);
    expect(shouldDeselectParticipant(false, false, true)).toBe(true);
    expect(shouldDeselectParticipant(true, true, true)).toBe(true);
    expect(shouldDeselectParticipant(false, false, false)).toBe(false);
  });
});

describe('isSavedConversation', () => {
  it('is true only for a chat saved on the server', () => {
    expect(isSavedConversation({ id: 5 })).toBe(true);
    expect(isSavedConversation({ id: 5, isNew: true })).toBe(false);
    expect(isSavedConversation({ id: 5, isPlayback: true })).toBe(false);
    expect(isSavedConversation({})).toBe(false);
    expect(isSavedConversation(undefined)).toBe(false);
  });
});

describe('getEveryoneUserIds', () => {
  const person = (id, userId) => ({ id, entity_name: 'user', entity_meta: { id: userId } });
  const agent = { id: 9, entity_name: 'application', entity_meta: { id: 70 } };

  it('mentions every project member of a whole-team chat but the sender', () => {
    expect(
      getEveryoneUserIds({ everyoneUserIds: [1, 2, 3, 4], participants: [person(10, 1)], userId: 1 }),
    ).toEqual([2, 3, 4]);
  });

  it('mentions the people of a restricted chat by their user ids, not participant ids', () => {
    expect(
      getEveryoneUserIds({ participants: [person(10, 1), person(11, 2), person(12, 3), agent], userId: 1 }),
    ).toEqual([2, 3]);
  });
});

describe('groupParticipantsByKind', () => {
  const agent = { entity_name: 'application', entity_settings: { agent_type: 'openai' } };
  const pipelineApp = { entity_name: 'application', entity_settings: { agent_type: 'pipeline' } };
  const newChatPipeline = { entity_name: 'pipeline', entity_settings: {} };
  const skill = { entity_name: 'skill' };
  const toolkit = { entity_name: 'toolkit', entity_settings: { toolkit_type: 'github' } };
  const remoteMcp = { entity_name: 'toolkit', entity_settings: { toolkit_type: 'mcp' } };
  const metaMcp = {
    entity_name: 'toolkit',
    entity_settings: { toolkit_type: 'custom' },
    meta: { mcp: true },
  };
  const prebuiltMcp = { entity_name: 'toolkit', entity_settings: { toolkit_type: 'mcp_github' } };
  const user = { entity_name: 'user' };

  it('puts a pipeline application under pipelines and keeps agents apart', () => {
    const grouped = groupParticipantsByKind([agent, pipelineApp]);
    expect(grouped.application).toEqual([agent]);
    expect(grouped.pipeline).toEqual([pipelineApp]);
  });

  it("puts a new chat's pipeline entity under pipelines", () => {
    expect(groupParticipantsByKind([newChatPipeline, pipelineApp]).pipeline).toEqual([
      newChatPipeline,
      pipelineApp,
    ]);
  });

  it('groups skills, toolkits and users by their entity', () => {
    const grouped = groupParticipantsByKind([skill, toolkit, user]);
    expect(grouped.skill).toEqual([skill]);
    expect(grouped.toolkit).toEqual([toolkit]);
    expect(grouped.user).toEqual([user]);
  });

  it('puts a remote MCP and a meta.mcp toolkit under mcp, a pre-built MCP under toolkits', () => {
    const grouped = groupParticipantsByKind([remoteMcp, metaMcp, prebuiltMcp, toolkit]);
    expect(grouped.mcp).toEqual([remoteMcp, metaMcp]);
    expect(grouped.toolkit).toEqual([prebuiltMcp, toolkit]);
  });

  it('drops MCP toolkits when MCP is hidden', () => {
    const grouped = groupParticipantsByKind([remoteMcp, prebuiltMcp, toolkit], false);
    expect(grouped.mcp).toEqual([]);
    expect(grouped.toolkit).toEqual([toolkit]);
  });

  it('returns no groups for no participants', () => {
    expect(groupParticipantsByKind()).toEqual({});
  });
});

describe('toMemberParticipant', () => {
  it('shapes a project member as a user participant', () => {
    expect(toMemberParticipant({ id: 5, name: 'Ann', avatar: 'a.png' })).toEqual({
      id: 'member-5',
      entity_name: 'user',
      entity_meta: { id: 5 },
      meta: { user_name: 'Ann', user_avatar: 'a.png' },
    });
  });

  it('falls back to the email for a member without a name', () => {
    expect(toMemberParticipant({ id: 5, email: 'ann@x.io' }).meta.user_name).toBe('ann@x.io');
  });
});

// #7718: with Whole Team the "@" list holds every project member, not only the joined ones
describe('buildMentionableUsers', () => {
  const person = (id, userId, name = `U${userId}`) => ({
    id,
    entity_name: 'user',
    entity_meta: { id: userId },
    meta: { user_name: name },
  });
  const agent = { id: 9, entity_name: 'application', entity_meta: { id: 70 } };
  const ids = users => users.map(user => user.id);

  it('lists the joined people but you, then Everyone', () => {
    const users = buildMentionableUsers({
      participants: [person(1, 10), person(2, 11), agent],
      userId: 10,
      isWholeTeamChat: false,
    });
    expect(ids(users)).toEqual([2, MENTION_EVERYONE_USER.id]);
    expect(users[0]).toMatchObject({ name: 'U11', participant: person(2, 11) });
  });

  it('adds members who have not joined, without repeating a joined one or you', () => {
    const users = buildMentionableUsers({
      participants: [person(1, 10), person(2, 11)],
      extraUsers: [
        toMemberParticipant({ id: 10 }),
        toMemberParticipant({ id: 11 }),
        toMemberParticipant({ id: 12 }),
      ],
      userId: 10,
      isWholeTeamChat: true,
    });
    expect(ids(users)).toEqual([2, 'member-12', MENTION_EVERYONE_USER.id]);
  });

  it('lists one member once when the panel and the server both have them', () => {
    const member = toMemberParticipant({ id: 12, name: 'Ann' });
    const users = buildMentionableUsers({
      participants: [person(1, 10)],
      extraUsers: [member, { ...member }],
      userId: 10,
      isWholeTeamChat: true,
    });
    expect(ids(users)).toEqual(['member-12', MENTION_EVERYONE_USER.id]);
  });

  it('keeps Everyone in a whole-team chat no one else has joined', () => {
    expect(
      ids(buildMentionableUsers({ participants: [person(1, 10)], userId: 10, isWholeTeamChat: true })),
    ).toEqual([MENTION_EVERYONE_USER.id]);
  });

  it('has no one to mention in a chat of your own', () => {
    expect(
      buildMentionableUsers({ participants: [person(1, 10)], userId: 10, isWholeTeamChat: false }),
    ).toEqual([]);
  });
});

describe('areSameMentionSelections', () => {
  const mention = (user, start = 0) => ({
    text: `@${user.name}`,
    start,
    end: start + user.name.length + 1,
    isValid: true,
    user,
  });

  it('treats equivalent mention results as unchanged across recreated user objects', () => {
    const first = mention({ id: 8, name: 'Sam', participant: { entity_meta: { id: 12 } } });
    const recreated = mention({ id: 8, name: 'Sam', participant: { entity_meta: { id: 12 } } });

    expect(areSameMentionSelections([first], [recreated])).toBe(true);
  });

  it('detects changed mention selection or text position', () => {
    const selected = mention({ id: 8, name: 'Sam', participant: { entity_meta: { id: 12 } } });
    const differentUser = mention({ id: 9, name: 'Alex', participant: { entity_meta: { id: 13 } } });

    expect(areSameMentionSelections([selected], [differentUser])).toBe(false);
    expect(areSameMentionSelections([selected], [mention(selected.user, 1)])).toBe(false);
    expect(areSameMentionSelections([selected], [])).toBe(false);
  });
});
