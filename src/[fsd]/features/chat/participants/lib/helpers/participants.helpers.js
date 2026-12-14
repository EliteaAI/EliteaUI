import { findSkillParticipant, withPinnedSkillVersion } from '@/[fsd]/features/skill/lib/helpers';
import { ParticipantEntityConstants } from '@/[fsd]/shared/lib/constants';
import { ValidationErrorHelpers, isMcpToolkitType, isRemoteMcpToolkitType } from '@/[fsd]/shared/lib/helpers';
import { ChatParticipantType, DEFAULT_PARTICIPANT_NAME } from '@/common/constants';

import { SkillUnavailableReason } from '../constants/participant.constants';

const { ParticipantEntityTypes } = ParticipantEntityConstants;

/**
 * True when resolved participant details describe the given participant.
 *
 * Details are fetched asynchronously, so right after a participant switch they can still describe
 * the previously active participant. Combining one participant's fields with another's details
 * produces requests the backend rejects — a version id of one agent sent for another agent's id.
 * Every consumer that mixes participant fields with details fields must gate on this.
 *
 * Both sides carry the same entity id: fetchOriginalDetails returns the application payload whose
 * `id` is the entity id, which is what `entity_meta.id` holds.
 */
export const areDetailsOfParticipant = (details, participant) => {
  const entityId = participant?.entity_meta?.id;
  if (!entityId || details?.id === undefined || details?.id === null) return false;
  return String(details.id) === String(entityId);
};

export const isSameChatEntity = (participant, other) =>
  !!participant &&
  !!other &&
  participant.entity_name === other.entity_name &&
  String(participant.entity_meta?.id) === String(other.entity_meta?.id) &&
  String(participant.entity_meta?.project_id) === String(other.entity_meta?.project_id);

export const findChatParticipantOfEntity = (participants, entity) =>
  participants?.find(participant => isSameChatEntity(participant, entity));

export const resolveChatSkillParticipant = (participants, skill) =>
  withPinnedSkillVersion(
    findChatParticipantOfEntity(participants, skill),
    skill?.entity_settings?.version_id,
  );

export const getChatParticipantUniqueId = participant => {
  if (participant) {
    const entity_name =
      participant.entity_name === ChatParticipantType.Applications &&
      participant.entity_settings?.agent_type === ChatParticipantType.Pipelines
        ? ChatParticipantType.Pipelines
        : participant.entity_name;
    return (
      entity_name +
      '_' +
      (participant.entity_name === ChatParticipantType.Models
        ? participant.entity_meta?.model_name + '-' + participant.entity_meta?.integration_uid
        : participant.entity_meta?.id) +
      '_' +
      (participant.entity_meta?.project_id || '')
    );
  }
  return '';
};

export const getParticipantName = (participant, systemSenderName = DEFAULT_PARTICIPANT_NAME) => {
  switch (participant?.entity_name) {
    case ChatParticipantType.Applications:
      // Prefer entity_meta.name if present (set when adding participants),
      // otherwise fall back to meta.name
      return participant?.entity_meta?.name || participant?.meta?.name || '';
    case ChatParticipantType.Models:
      return participant?.entity_meta?.model_name || '';
    case ChatParticipantType.Users:
      return participant?.meta?.user_name || '';
    case ChatParticipantType.Pipelines:
      return participant?.entity_meta?.name || participant?.meta?.name || '';
    case ChatParticipantType.Toolkits:
      return participant?.entity_meta?.name || participant?.meta?.name || '';
    case ChatParticipantType.Skills:
      return participant?.entity_meta?.name || participant?.meta?.name || '';
    case ChatParticipantType.Dummy:
      return systemSenderName;
    default:
      return '';
  }
};

/**
 * True when a participant is a "container" agent that CANNOT be bound as a callable tool in adhoc
 * chat because nesting it would exceed the tier budget (issue #5778, relaxing #5680's absolute ban).
 *
 * A non-pipeline container is NO LONGER unconditionally skipped: a container whose own agent-subtree
 * still fits within `max_agent_nesting_tiers` (the participant counted as tier 1) is bindable and
 * must NOT show the skip hint. The gate now mirrors the depth-aware add-guard in
 * useAgentPipelineAssociation.jsx: skip only when the adhoc root plus the candidate subtree exceeds
 * `max_agent_nesting_tiers`.
 *
 * The backend emits `agent_subtree_tiers` + `max_agent_nesting_tiers` on the participant meta
 * (conversation_utils.get_conversation_details, issue #5778). When BOTH tier fields are present we
 * use them; when they are absent (older payloads) we fall back to the pre-#5778 behavior — treat any
 * `is_container` as skipped — so we neither spuriously unblock nor crash on a stale payload.
 *
 * Callers additionally gate on `!isActive` (the hint is only relevant while the agent is NOT the
 * active orchestrator). Pipelines are transparent for counting purposes, but their agent descendants
 * still consume tiers, so they are evaluated by the same formula.
 */
export const isSkippedContainerParticipant = participant => {
  if (!participant || participant.meta?.is_container !== true) return false;
  if (participant.entity_name !== ChatParticipantType.Applications) return false;
  // Depth-aware gate (issue #5778). The adhoc orchestrator is tier A. The candidate subtree starts
  // at tier B, therefore all of its reported agent tiers are added to the host tier. A pipeline is
  // transparent in the backend's subtree count; it is not an exemption from validating descendants.
  const subtreeTiers = participant.meta?.agent_subtree_tiers;
  const maxTiers = participant.meta?.max_agent_nesting_tiers;
  if (typeof subtreeTiers === 'number' && typeof maxTiers === 'number') {
    return 1 + subtreeTiers > maxTiers;
  }
  // Backward-compat: tier fields absent → fall back to the blunt container ban.
  return true;
};

export const isParticipantStillActive = participant => {
  switch (participant?.entity_name) {
    case ChatParticipantType.Applications:
      return !!participant?.meta?.name;
    case ChatParticipantType.Skills:
      return !!participant?.meta?.name;
    case ChatParticipantType.Models:
      return !!participant?.entity_meta?.model_name;
    case ChatParticipantType.Dummy:
      return true;
    default:
      return false;
  }
};

export const isWelcomeMessageParticipant = participant =>
  participant?.entity_name === ChatParticipantType.Applications ||
  participant?.entity_name === ChatParticipantType.Pipelines;

// Includes the pinned version so switching a participant's version yields a new key.
export const getParticipantWelcomeKey = participant =>
  `${getChatParticipantUniqueId(participant)}::${participant.entity_settings?.version_id ?? ''}`;

export const getDefaultActiveParticipant = conversation =>
  conversation?.source === ParticipantEntityTypes.Skill ? findSkillParticipant(conversation) : undefined;

export const getSkillUnavailableReason = (isUnavailable, versions) => {
  if (!isUnavailable) return undefined;
  return versions?.length ? SkillUnavailableReason.Version : SkillUnavailableReason.Skill;
};

/** True when a participant's validation errors keep it from chatting: any error that a sign-in at run time won't clear. */
export const validationBlocksChat = (toolkitEntries = [], agentMessages = []) =>
  (toolkitEntries.length > 0 || agentMessages.length > 0) &&
  ValidationErrorHelpers.connectionNoticeOf(toolkitEntries, agentMessages)?.requiresAuthorization !== true;

/** True when an active participant has to be deselected: it is misconfigured beyond a sign-in, or its published agent is gone. */
export const shouldDeselectParticipant = (hasMisconfigurationErrors, signInOnly, isPublishedAgentGone) =>
  Boolean((hasMisconfigurationErrors && !signInOnly) || isPublishedAgentGone);

// A chat on the server: a new draft or a playback has no access to show
export const isSavedConversation = conversation =>
  !!conversation?.id && !conversation?.isNew && !conversation?.isPlayback;

// Falls back to the chat's people when the project list did not load
export const getEveryoneUserIds = ({ everyoneUserIds, participants = [], userId }) => {
  const ids =
    everyoneUserIds ??
    participants
      .filter(item => item.entity_name === ChatParticipantType.Users)
      .map(item => item.entity_meta?.id);
  return [...new Set(ids.filter(id => id != null && id != userId))];
};

// The chat's participants by the Participants panel's sections: pipelines apart from agents, MCPs apart from toolkits
export const groupParticipantsByKind = (participants = [], isMcpVisible = true) =>
  participants.reduce((acc, participant) => {
    const { entity_name, entity_settings, meta } = participant;
    let key = entity_name;
    if (
      entity_name === ChatParticipantType.Applications &&
      entity_settings?.agent_type === ChatParticipantType.Pipelines
    )
      key = ChatParticipantType.Pipelines;
    else if (
      entity_name === ChatParticipantType.Toolkits &&
      (isRemoteMcpToolkitType(entity_settings?.toolkit_type) || meta?.mcp === true)
    )
      key = 'mcp';

    if (!acc[key]) acc[key] = [];
    if (isMcpVisible || !isMcpToolkitType(entity_settings?.toolkit_type)) acc[key].push(participant);
    return acc;
  }, {});

// A project member as a chat participant, for someone with Whole Team access who has not joined yet
export const toMemberParticipant = member => ({
  id: `member-${member.id}`,
  entity_name: ChatParticipantType.Users,
  entity_meta: { id: member.id },
  meta: { user_name: member.name || member.email || '', user_avatar: member.avatar },
});

export const MENTION_EVERYONE_USER = { id: '@everyone', name: 'Everyone', participant: 'All users' };

export const areSameMentionSelections = (current = [], next = []) =>
  current.length === next.length &&
  current.every((mention, index) => {
    const candidate = next[index];
    return (
      mention.text === candidate.text &&
      mention.start === candidate.start &&
      mention.end === candidate.end &&
      mention.isValid === candidate.isValid &&
      mention.user?.id === candidate.user?.id &&
      mention.user?.participant?.entity_meta?.id === candidate.user?.participant?.entity_meta?.id
    );
  });

// The "@" list: the chat's people first, then members who can open it but have not joined; never you
export const buildMentionableUsers = ({ participants = [], extraUsers = [], userId, isWholeTeamChat }) => {
  const userParticipants = participants.filter(
    item => item.entity_name === ChatParticipantType.Users && item.entity_meta?.id != userId,
  );
  const seen = new Set(userParticipants.map(item => item.entity_meta?.id));
  const notJoined = extraUsers.filter(item => {
    const id = item.entity_meta?.id;
    if (id == null || id == userId || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const mentionable = [...userParticipants, ...notJoined].map(participant => ({
    id: participant.id,
    name: participant.meta?.user_name,
    participant,
  }));
  // A whole-team chat keeps Everyone with no one joined yet, or the input would drop the panel's «@Everyone»
  if (userParticipants.length > 0 || isWholeTeamChat) mentionable.push(MENTION_EVERYONE_USER);
  return mentionable;
};
