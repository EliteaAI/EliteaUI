// Fallback only: the agent's skills endpoint returns the admin-configured max_skills.
export const MAX_ATTACHED_SKILLS = 50;

export const ATTACHED_SKILLS_SEARCH_THRESHOLD = 8;

// Shown on an attached skill whose version was deleted (`version_missing` of the skills API)
export const SKILL_VERSION_MISSING_MESSAGE =
  'The attached skill version no longer exists. Select a valid version or remove this skill.';

export const LOCKED_SKILL_VERSION_STATUSES = ['published', 'embedded'];

export const SKILL_RUN_SEARCH_PARAMS = {
  run: 'run',
  focus: 'focus',
};

export const SKILL_RUN_FOCUS_TARGET = 'run';

export const SKILL_RUN_MATCH = {
  sameVersion: 'sameVersion',
  otherVersion: 'otherVersion',
  otherSkill: 'otherSkill',
};

export const SKILL_RUN_START_ERROR = 'Failed to start the skill run';

export const SKILL_START_MODE = {
  direct: 'direct',
  byName: 'byName',
  assistantOnly: 'assistantOnly',
};

export const RUN_SETTINGS_FIELD = 'version_details.run_settings';

export const SPEC_MAX_DESCRIPTION_LENGTH = 1024;
