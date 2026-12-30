import {
  DEFAULT_MAX_TOKENS,
  REASONING_EFFORT_LABELS,
} from '@/[fsd]/shared/lib/constants/llmSettings.constants';

/** How tools and skills pair up: by `matchKey` when the side provides one, otherwise by type and id. */
export const dependencyKey = d => d.matchKey ?? `${d.entityType}:${d.id}`;

export const SKILL_STATUS = {
  same: 'same',
  changed: 'changed',
  onlyLeft: 'only-left',
  onlyRight: 'only-right',
};

// Whitespace at the end of a text is not a change: an editor adds a final line break when it saves
export const sameText = (left = '', right = '') => (left ?? '').trimEnd() === (right ?? '').trimEnd();

// Only the settings the compare shows are compared: reasoning effort, max tokens and temperature. The model and the
// project id differ between a fork and its public twin, so they are not a change in the skill's content.
const SHOWN_LLM_KEYS = ['reasoning_effort', 'max_tokens', 'temperature'];
// A value that is not set reads the same in every spelling (missing, null or empty), and an unset max tokens is the
// Default option (-1): the status and the rows listed on screen follow this one rule
const isUnset = value => value === null || value === undefined || value === '';
const shownLlmValue = (llm, key) => {
  const value = llm?.[key];
  if (key === 'max_tokens' && (isUnset(value) || value === DEFAULT_MAX_TOKENS)) return DEFAULT_MAX_TOKENS;
  return isUnset(value) ? null : value;
};
const sameLlmSettings = (left, right) =>
  SHOWN_LLM_KEYS.every(key => shownLlmValue(left, key) === shownLlmValue(right, key));

// Files are compared by their content hash; a file present on one side only differs
const sameFiles = (left = [], right = []) => {
  const leftByPath = new Map(left.map(file => [file.path, file.sha256]));
  const rightByPath = new Map(right.map(file => [file.path, file.sha256]));
  if (leftByPath.size !== rightByPath.size) return false;
  return [...leftByPath].every(([path, sha]) => rightByPath.has(path) && rightByPath.get(path) === sha);
};

/**
 * Whether the content of an attached skill differs between its two sides: its instructions, "Include project context",
 * the model and sampling settings (`llm_settings`), and its files. `left` and `right` are skill compare entries with
 * `instructions`, `run_settings` and `files`. A pinned version (same-agent comparison) also differs when the two
 * sides attach different skill versions; a public comparison never compares version ids, as they never agree.
 */
export const isSkillContentChanged = (left, right, { comparePinnedVersion = false } = {}) => {
  if (comparePinnedVersion && left.version_id !== right.version_id) return true;
  // A side whose project context could not be read is unknown, and an unknown value is never shown as equal
  const contextKnown = left.contentUnknown !== true && right.contentUnknown !== true;
  return !(
    contextKnown &&
    sameText(left.instructions, right.instructions) &&
    Boolean(left.run_settings?.ignore_project_context) ===
      Boolean(right.run_settings?.ignore_project_context) &&
    sameLlmSettings(left.run_settings?.llm_settings, right.run_settings?.llm_settings) &&
    sameFiles(left.files, right.files)
  );
};

/**
 * The model settings of a skill version as they are stored: reasoning effort, max tokens and temperature. Each value is
 * shown as it is saved, so the compare shows what the skill really uses. A value that is not saved shows `unsetLabel`.
 * Only these named values are shown; the model and the other settings stay out of the view.
 */
export const buildSkillModelSettingsRows = (runSettings, labels, defaultLabel) => {
  const llm = runSettings?.llm_settings ?? {};
  const valueOf = value =>
    value === null || value === undefined || value === '' ? defaultLabel : String(value);
  // Reasoning effort is stored in lowercase ("medium"); it is shown by the name the app gives that level
  const reasoningEffort = valueOf(llm.reasoning_effort);
  // Max tokens of -1 is the Default option of the model settings, not a number of tokens
  const maxTokens = llm.max_tokens === DEFAULT_MAX_TOKENS ? defaultLabel : valueOf(llm.max_tokens);
  return [
    {
      key: 'reasoning_effort',
      label: labels.reasoning,
      value: REASONING_EFFORT_LABELS[reasoningEffort] ?? reasoningEffort,
    },
    { key: 'max_tokens', label: labels.maxTokens, value: maxTokens },
    { key: 'temperature', label: labels.temperature, value: valueOf(llm.temperature) },
  ];
};

/** Status of one attached skill across two sides, paired by `matchKey` (or by skill id). */
export const getSkillStatus = (left, right, options) => {
  if (!left) return SKILL_STATUS.onlyRight;
  if (!right) return SKILL_STATUS.onlyLeft;
  return isSkillContentChanged(left, right, options) ? SKILL_STATUS.changed : SKILL_STATUS.same;
};

/**
 * Whether two lists of attached skills are the same: the same skills, each with the same content. Skills pair by
 * `matchKey`; order does not matter.
 */
export const sameSkillLists = (leftSkills = [], rightSkills = [], options) => {
  const leftByKey = new Map(leftSkills.map(skill => [dependencyKey(skill), skill]));
  const rightByKey = new Map(rightSkills.map(skill => [dependencyKey(skill), skill]));
  if (leftByKey.size !== rightByKey.size) return false;
  return [...leftByKey].every(([key, skill]) => {
    const other = rightByKey.get(key);
    return Boolean(other) && getSkillStatus(skill, other, options) === SKILL_STATUS.same;
  });
};

// The edits the Tools & Skills step stages. `skills` is the wanted set of attached skills: { items: [skill] }.
// `skill-content:<skillId>` is an edit of the attached skill version itself (see isSkillContentEdit).
export const SKILLS_EDIT_KEY = 'skills';
export const SKILL_CONTENT_EDIT_PREFIX = 'skill-content:';

export const skillContentEditKey = skillId => `${SKILL_CONTENT_EDIT_PREFIX}${skillId}`;

const isPlainObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export const isSkillSelectionEdit = value => isPlainObject(value) && Array.isArray(value.items);

/** { skillId, skillVersionId, instructions, ignoreProjectContext, saved: { instructions, ignoreProjectContext } } */
export const isSkillContentEdit = value => isPlainObject(value) && isPlainObject(value.saved);

export const getSkillTools = tools => (tools ?? []).filter(tool => tool.entityType === 'skill');

export const getSavedSkillItems = data => getSkillTools(data?.tools);

const selectionKey = skill => `${skill.skill_id}:${skill.version_id}`;

export const areSkillSelectionsEqual = (itemsA = [], itemsB = []) => {
  const keysA = itemsA.map(selectionKey).sort();
  const keysB = itemsB.map(selectionKey).sort();
  return keysA.length === keysB.length && keysA.every((key, index) => key === keysB[index]);
};

/** The tools of one side as they would be after the staged skill edits are saved. */
export const getEffectiveTools = (data, edits) => {
  const tools = data?.tools ?? [];
  const selection = edits?.[SKILLS_EDIT_KEY];
  return isSkillSelectionEdit(selection)
    ? [...tools.filter(tool => tool.entityType !== 'skill'), ...selection.items]
    : tools;
};

/**
 * One row per tool or skill. Besides what each side would have after saving (`left`, `right`), a row keeps what is
 * saved now (`savedLeft`, `savedRight`), so a skill detached from its only side stays on screen and can be undone.
 */
export const buildEditedToolRows = ({ leftData, rightData, leftEdits, rightEdits }) => {
  const savedLeft = leftData?.tools ?? [];
  const savedRight = rightData?.tools ?? [];
  const left = getEffectiveTools(leftData, leftEdits);
  const right = getEffectiveTools(rightData, rightEdits);
  const find = (tools, key) => tools.find(tool => dependencyKey(tool) === key) ?? null;
  const keys = [...new Set([...left, ...right, ...savedLeft, ...savedRight].map(dependencyKey))];
  return keys.map(key => ({
    key,
    left: find(left, key),
    right: find(right, key),
    savedLeft: find(savedLeft, key),
    savedRight: find(savedRight, key),
  }));
};

const withoutSkill = (items, skillId) => items.filter(item => item.skill_id !== skillId);

export const attachSkillItem = (items, skill) => [...withoutSkill(items, skill.skill_id), { ...skill }];

export const detachSkillItem = withoutSkill;

export const restoreSkillItem = attachSkillItem;

export const switchSkillItemVersion = (items, skillId, version) =>
  items.map(item =>
    item.skill_id === skillId
      ? { ...item, version_id: version.id, version_name: version.name, version_missing: false }
      : item,
  );

/** What saving changes: a skill whose version changes is detached, then attached again at the new version. */
export const diffSkillSelection = (savedItems = [], wantedItems = []) => {
  const sameVersion = (items, skill) =>
    items.some(item => item.skill_id === skill.skill_id && item.version_id === skill.version_id);
  return {
    detach: savedItems.filter(skill => !sameVersion(wantedItems, skill)),
    attach: wantedItems.filter(skill => !sameVersion(savedItems, skill)),
  };
};
