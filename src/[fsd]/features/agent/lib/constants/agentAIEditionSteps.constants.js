export const EDIT_STEP_KEYS = {
  GENERAL: 'general',
  INSTRUCTIONS: 'instructions',
  USER_INTERACTION: 'user-interaction',
  TOOLS_SKILLS: 'tools-skills',
  SUMMARY: 'summary',
};

export const STEP_LABELS = {
  [EDIT_STEP_KEYS.GENERAL]: 'General',
  [EDIT_STEP_KEYS.INSTRUCTIONS]: 'Instructions',
  [EDIT_STEP_KEYS.USER_INTERACTION]: 'User Interaction',
  [EDIT_STEP_KEYS.TOOLS_SKILLS]: 'Tools & Skills',
  [EDIT_STEP_KEYS.SUMMARY]: 'Summary',
};

// "Apply changes" flags of the fields an agent draft can change; every field starts applied
export const DEFAULT_AGENT_FIELD_FLAGS = {
  name: true,
  description: true,
  instructions: true,
  welcome_message: true,
  conversation_starters: true,
};
