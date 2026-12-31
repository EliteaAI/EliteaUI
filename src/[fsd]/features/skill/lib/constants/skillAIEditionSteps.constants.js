export const EDIT_STEP_KEYS = {
  GENERAL: 'general',
  INSTRUCTIONS: 'instructions',
  SUMMARY: 'summary',
};

export const STEP_LABELS = {
  [EDIT_STEP_KEYS.GENERAL]: 'General',
  [EDIT_STEP_KEYS.INSTRUCTIONS]: 'Instructions',
  [EDIT_STEP_KEYS.SUMMARY]: 'Summary',
};

export const SKILL_NAME_MAX_LENGTH = 64;

// "Use suggested" / "Apply changes" flags of the fields a skill draft can change; every field starts applied
export const DEFAULT_SKILL_FIELD_FLAGS = {
  name: true,
  description: true,
  instructions: true,
};
