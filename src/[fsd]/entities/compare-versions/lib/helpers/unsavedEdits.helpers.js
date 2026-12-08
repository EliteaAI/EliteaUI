import { editKindOfKey, editKindOfValue } from './editKinds.helpers';

// The saved value is compared by the kind the edit's value belongs to
export const isEditUnsaved = (value, savedValue) => editKindOfValue(value).isUnsaved(value, savedValue);

const isUnsavedAt = (key, value, data) => isEditUnsaved(value, editKindOfKey(key).savedValueOf(key, data));

/**
 * True when at least one edit differs from what is saved, so an edit reverted to the saved text is not unsaved.
 * An edit with no saved counterpart in `data` (for example a file whose text is not loaded into it) counts as unsaved.
 */
export const hasUnsavedEdits = (edits, data) =>
  Object.entries(edits ?? {}).some(([key, value]) => isUnsavedAt(key, value, data));

/** The edits that still differ from what is saved: the ones worth sending. */
export const pickUnsavedEdits = (edits, data) =>
  Object.fromEntries(Object.entries(edits ?? {}).filter(([key, value]) => isUnsavedAt(key, value, data)));
