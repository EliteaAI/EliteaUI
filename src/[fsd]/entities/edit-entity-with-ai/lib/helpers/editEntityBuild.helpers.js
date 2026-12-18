export const hasText = value => typeof value === 'string' && value.trim().length > 0;

export const hasToolSuggestions = draft =>
  [
    draft?.suggested_toolkits,
    draft?.suggested_mcp,
    draft?.suggested_agents,
    draft?.suggested_pipelines,
    draft?.suggested_skills,
  ].some(list => Array.isArray(list) && list.length > 0);

export const EMPTY_BUILD_VALUES = {
  name: '',
  description: '',
  version_details: { instructions: '', welcome_message: '', conversation_starters: [] },
};

// True when the user typed anything, of any length, into the create form before Build with AI.
export const hasBuildFormInput = values => {
  const details = values?.version_details || {};

  return (
    hasText(values?.name) ||
    hasText(values?.description) ||
    hasText(details.instructions) ||
    hasText(details.welcome_message) ||
    (details.conversation_starters || []).some(hasText)
  );
};

// What the model receives: the prompt, and the form input so the suggestion builds on it.
// `bodyLabel` names the entity's main text field ("Instructions" for agents, "Pipeline YAML" for pipelines).
export const buildDraftDescriptionFromForm = (prompt, values, bodyLabel) => {
  if (!hasBuildFormInput(values)) return prompt;

  const details = values.version_details || {};
  const lines = [
    ['Name', values.name],
    ['Description', values.description],
    [bodyLabel, details.instructions],
    ['Welcome message', details.welcome_message],
    ['Conversation starters', (details.conversation_starters || []).filter(hasText).join(' | ')],
  ]
    .filter(([, value]) => hasText(value))
    .map(([label, value]) => `${label}: ${value.trim()}`);

  return `${prompt}\n\nWhat the user has already entered in the form (keep it in mind):\n${lines.join('\n')}`;
};

// A field the user filled and left "Use suggested" unchecked keeps the user's value; every other field takes
// the (possibly edited) AI value. `bodyKey` is the main text field's key in both the flags and the draft
// ("instructions" for agents, "pipeline_yaml" for pipelines); the form always stores it in `instructions`.
export const mergeBuildDraftValues = (values, draft, flags, bodyKey) => {
  const details = values?.version_details || {};
  const keepUser = (flag, userValue) =>
    !flags[flag] && (Array.isArray(userValue) ? userValue.some(hasText) : hasText(userValue));

  return {
    name: keepUser('name', values?.name) ? values.name : draft.name || '',
    description: keepUser('description', values?.description) ? values.description : draft.description || '',
    [bodyKey]: keepUser(bodyKey, details.instructions) ? details.instructions : draft[bodyKey] || '',
    welcome_message: keepUser('welcome_message', details.welcome_message)
      ? details.welcome_message
      : draft.welcome_message || '',
    conversation_starters: keepUser('conversation_starters', details.conversation_starters)
      ? details.conversation_starters
      : draft.conversation_starters || [],
  };
};
