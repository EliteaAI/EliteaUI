import { AI_EDIT_PIPELINE_STEPS, AI_EDIT_PIPELINE_STEP_KEYS } from '../constants/aiEditPipeline.constants';

const hasText = value => typeof value === 'string' && value.trim().length > 0;

export const EMPTY_PIPELINE_VALUES = {
  name: '',
  description: '',
  version_details: { instructions: '', welcome_message: '', conversation_starters: [] },
};

// True when the user typed anything, of any length, into the create form before Build with AI.
export const hasPipelineFormInput = values => {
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
export const buildPipelineDraftDescription = (prompt, values) => {
  if (!hasPipelineFormInput(values)) return prompt;

  const details = values.version_details || {};
  const lines = [
    ['Name', values.name],
    ['Description', values.description],
    ['Pipeline YAML', details.instructions],
    ['Welcome message', details.welcome_message],
    ['Conversation starters', (details.conversation_starters || []).filter(hasText).join(' | ')],
  ]
    .filter(([, value]) => hasText(value))
    .map(([label, value]) => `${label}: ${typeof value === 'string' ? value.trim() : value}`);

  return `${prompt}\n\nWhat the user has already entered in the form (keep it in mind):\n${lines.join('\n')}`;
};

// A field the user filled and left "Use suggested" unchecked keeps the user's value; every other field takes
// the (possibly edited) AI value.
export const mergePipelineBuildDraft = (values, draft, flags) => {
  const details = values?.version_details || {};
  const keepUser = (flag, userValue) =>
    !flags[flag] && (Array.isArray(userValue) ? userValue.some(hasText) : hasText(userValue));

  return {
    name: keepUser('name', values?.name) ? values.name : draft.name || '',
    description: keepUser('description', values?.description) ? values.description : draft.description || '',
    pipeline_yaml: keepUser('pipeline_yaml', details.instructions)
      ? details.instructions
      : draft.pipeline_yaml || '',
    welcome_message: keepUser('welcome_message', details.welcome_message)
      ? details.welcome_message
      : draft.welcome_message || '',
    conversation_starters: keepUser('conversation_starters', details.conversation_starters)
      ? details.conversation_starters
      : draft.conversation_starters || [],
  };
};

const hasToolSuggestions = draft =>
  [
    draft?.suggested_toolkits,
    draft?.suggested_mcp,
    draft?.suggested_agents,
    draft?.suggested_pipelines,
    draft?.suggested_skills,
  ].some(list => Array.isArray(list) && list.length > 0);

// Build shows every step so the user sees the whole pipeline; tools only when something is suggested.
export const computePipelineBuildSteps = draft =>
  AI_EDIT_PIPELINE_STEPS.filter(
    ({ key }) => key !== AI_EDIT_PIPELINE_STEP_KEYS.TOOLS_SKILLS || hasToolSuggestions(draft),
  );
