import { ChatParticipantType } from '@/common/constants';

export const extractHumanReadableName = email => {
  if (email) {
    // Step 1: Extract the username part before the '@'
    const username = email.split('@')[0];

    // Step 2: Replace special characters (., _, -) with spaces
    const cleanedUsername = username.replace(/[._-]/g, ' ');

    // Step 3: Capitalize the first letter of each word
    const humanReadableName = cleanedUsername
      .split(' ') // Split into words
      .map(word => word.charAt(0).toUpperCase() + word.slice(1)) // Capitalize each word
      .join(' '); // Join the words back together

    return humanReadableName;
  }
  return '';
};

export const extractFirstName = fullName => {
  if (!fullName) return '';
  return fullName.split(' ')[0];
};

export const getChatUserSettings = (conversation, userId) => {
  return conversation?.participants.find(p => p.entity_name === 'user' && p.entity_meta.id === userId)
    ?.entity_settings?.llm_settings;
};

export const setUserLLmSettings = (participants = [], userId, llm_settings) =>
  (participants || []).map(p => {
    if (p.entity_name === 'user' && p.entity_meta.id === userId) {
      return {
        ...p,
        entity_settings: {
          ...(p.entity_settings || {}),
          llm_settings: {
            ...(p.entity_settings?.llm_settings || {}),
            ...llm_settings,
          },
        },
      };
    }
    return p;
  });

export const buildUserParticipant = ({ id, name = '', project_id, avatar, email }) => ({
  id,
  name,
  project_id,
  participantType: ChatParticipantType.Users,
  entity_name: ChatParticipantType.Users,
  entity_meta: { id, name },
  entity_settings: {},
  meta: { user_name: name, user_avatar: avatar, email },
});

export const buildDefaultUserParticipant = (templateParticipant, projectUser) =>
  buildUserParticipant({
    id: templateParticipant.id,
    name: templateParticipant.name || projectUser?.name || projectUser?.email || '',
    project_id: templateParticipant.project_id,
    avatar: projectUser?.avatar,
    email: projectUser?.email,
  });

export const isUnavailableTemplateSkill = (templateParticipant, details) =>
  templateParticipant.entity_name === ChatParticipantType.Skills && !Object.keys(details || {}).length;

export const getSkippedTemplateParticipantsMessage = count =>
  count === 1 ? '1 template participant was skipped' : `${count} template participants were skipped`;

// Toolkits and users join a chat without becoming the one it replies to, so the model stays in charge
export const canTemplateParticipantBeActive = participant =>
  participant?.entity_name !== ChatParticipantType.Toolkits &&
  participant?.entity_name !== ChatParticipantType.Users;
