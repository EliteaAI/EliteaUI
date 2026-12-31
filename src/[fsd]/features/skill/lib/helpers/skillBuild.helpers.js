import {
  EMPTY_BUILD_VALUES,
  buildDraftDescriptionFromForm,
  hasBuildFormInput,
  mergeBuildDraftValues,
} from '@/[fsd]/entities/edit-entity-with-ai/lib/helpers';

import { EDIT_STEP_KEYS, STEP_LABELS } from '../constants';

export const EMPTY_SKILL_VALUES = EMPTY_BUILD_VALUES;

// True when the user typed anything, of any length, into the create form before Build with AI
export const hasSkillFormInput = hasBuildFormInput;

// What the model receives: the prompt, and the form input so the suggestion builds on it
export const buildDraftDescription = (prompt, values) =>
  buildDraftDescriptionFromForm(prompt, values, 'Instructions');

// Build always shows every step so the user sees the whole skill
export const computeBuildSteps = () =>
  [EDIT_STEP_KEYS.GENERAL, EDIT_STEP_KEYS.INSTRUCTIONS, EDIT_STEP_KEYS.SUMMARY].map(key => ({
    key,
    label: STEP_LABELS[key],
  }));

// A field the user filled and left "Use suggested" unchecked keeps the user's text; every other field
// takes the (possibly edited) AI value.
export const mergeBuildDraft = (values, draft, flags) => {
  const { name, description, instructions } = mergeBuildDraftValues(values, draft, flags, 'instructions');

  return { name, description, instructions };
};
