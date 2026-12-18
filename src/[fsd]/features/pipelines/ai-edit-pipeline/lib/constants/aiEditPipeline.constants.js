export const AI_EDIT_PIPELINE_STEP_KEYS = {
  GENERAL: 'general',
  YAML_FLOW: 'yaml-flow',
  USER_INTERACTION: 'user-interaction',
  TOOLS_SKILLS: 'tools-skills',
  SUMMARY: 'summary',
};

export const AI_EDIT_PIPELINE_STEPS = [
  { key: AI_EDIT_PIPELINE_STEP_KEYS.GENERAL, label: 'General' },
  { key: AI_EDIT_PIPELINE_STEP_KEYS.YAML_FLOW, label: 'Pipeline YAML' },
  { key: AI_EDIT_PIPELINE_STEP_KEYS.USER_INTERACTION, label: 'User Interaction' },
  { key: AI_EDIT_PIPELINE_STEP_KEYS.TOOLS_SKILLS, label: 'Tools & Skills' },
  { key: AI_EDIT_PIPELINE_STEP_KEYS.SUMMARY, label: 'Summary' },
];

// "Apply changes" flags of the fields a draft can change; every field starts applied
export const DEFAULT_PIPELINE_FIELD_FLAGS = {
  name: true,
  description: true,
  pipeline_yaml: true,
  welcome_message: true,
  conversation_starters: true,
};
