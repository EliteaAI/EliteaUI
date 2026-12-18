import {
  EMPTY_BUILD_VALUES,
  buildDraftDescriptionFromForm,
  hasBuildFormInput,
  hasToolSuggestions,
  mergeBuildDraftValues,
} from '@/[fsd]/entities/edit-entity-with-ai/lib/helpers';

import { EDIT_STEP_KEYS, STEP_LABELS } from '../constants';

export const EMPTY_AGENT_VALUES = EMPTY_BUILD_VALUES;

export const hasAgentFormInput = hasBuildFormInput;

export const buildDraftDescription = (prompt, values) =>
  buildDraftDescriptionFromForm(prompt, values, 'Instructions');

// Build always shows every step so the user sees the whole agent; tools only when something is suggested.
export const computeBuildSteps = draft => {
  const keys = [EDIT_STEP_KEYS.GENERAL, EDIT_STEP_KEYS.INSTRUCTIONS, EDIT_STEP_KEYS.USER_INTERACTION];
  if (hasToolSuggestions(draft)) keys.push(EDIT_STEP_KEYS.TOOLS_SKILLS);
  keys.push(EDIT_STEP_KEYS.SUMMARY);

  return keys.map(key => ({ key, label: STEP_LABELS[key] }));
};

// A field the user filled and left "Use suggested" unchecked keeps the user's text; every other field
// takes the (possibly edited) AI value.
export const mergeBuildDraft = (values, draft, flags) =>
  mergeBuildDraftValues(values, draft, flags, 'instructions');

// The suggestions the user left checked, by kind, as the create hook consumes them
export const pickSelectedSuggestions = (draft, selectedKeys) => ({
  toolkits: [
    ...(draft?.suggested_toolkits || []).filter(t => selectedKeys.has(`toolkit:${t.id}`)),
    ...(draft?.suggested_mcp || []).filter(m => selectedKeys.has(`mcp:${m.id}`)),
  ],
  applications: [
    ...(draft?.suggested_agents || []).filter(a => selectedKeys.has(`agent:${a.id}`)),
    ...(draft?.suggested_pipelines || []).filter(p => selectedKeys.has(`pipeline:${p.id}`)),
  ],
  skills: (draft?.suggested_skills || []).filter(s => selectedKeys.has(`skill:${s.id}`)),
});
