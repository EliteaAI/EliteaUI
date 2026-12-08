import {
  SKILLS_EDIT_KEY,
  SKILL_CONTENT_EDIT_PREFIX,
  areSkillSelectionsEqual,
  getSavedSkillItems,
  isSkillContentEdit,
  isSkillSelectionEdit,
} from './compareSkills.helpers';
import { areStartersEqual, filterEmptyStarters } from './conversationStarters.helpers';

/**
 * The kinds of edit the compare wizard stages. A kind says which edits it owns (by key, and by value), where its
 * saved counterpart is in the data, when an edit differs from it, and which Save button stores it (`group`).
 * A new kind is one more entry here: the helpers that read edits do not change.
 */
export const EDIT_GROUPS = { fields: 'fields', skills: 'skills' };

const skillSelectionKind = {
  group: EDIT_GROUPS.skills,
  ownsKey: key => key === SKILLS_EDIT_KEY,
  ownsValue: isSkillSelectionEdit,
  // The attached skills are not a field of the data: what is saved is the skills among its tools
  savedValueOf: (key, data) => getSavedSkillItems(data),
  isUnsaved: (value, saved) => !areSkillSelectionsEqual(value.items, saved ?? []),
};

const skillContentKind = {
  group: EDIT_GROUPS.skills,
  ownsKey: key => key.startsWith(SKILL_CONTENT_EDIT_PREFIX),
  ownsValue: isSkillContentEdit,
  // The edit carries the stored text it started from
  savedValueOf: () => undefined,
  isUnsaved: value =>
    value.instructions !== value.saved.instructions ||
    Boolean(value.ignoreProjectContext) !== Boolean(value.saved.ignoreProjectContext),
};

// Any other edit is the new value of a field of the version
const fieldKind = {
  group: EDIT_GROUPS.fields,
  ownsKey: () => true,
  ownsValue: () => true,
  savedValueOf: (key, data) => data?.[key],
  isUnsaved: (value, saved) =>
    Array.isArray(value)
      ? !areStartersEqual(filterEmptyStarters(value), filterEmptyStarters(saved))
      : value !== saved,
};

const EDIT_KINDS = [skillSelectionKind, skillContentKind, fieldKind];

export const editKindOfKey = key => EDIT_KINDS.find(kind => kind.ownsKey(key));
export const editKindOfValue = value => EDIT_KINDS.find(kind => kind.ownsValue(value));

/** Splits the edits of one side by the Save button that stores them: `{ skillEdits, fieldEdits }`. */
export const splitSkillEdits = edits => {
  const skillEdits = {};
  const fieldEdits = {};
  Object.entries(edits ?? {}).forEach(([key, value]) => {
    (editKindOfKey(key).group === EDIT_GROUPS.skills ? skillEdits : fieldEdits)[key] = value;
  });
  return { skillEdits, fieldEdits };
};
