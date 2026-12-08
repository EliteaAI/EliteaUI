/** How tools and skills pair up: by `matchKey` when the side provides one, otherwise by type and id. */
export const dependencyKey = d => d.matchKey ?? `${d.entityType}:${d.id}`;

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
