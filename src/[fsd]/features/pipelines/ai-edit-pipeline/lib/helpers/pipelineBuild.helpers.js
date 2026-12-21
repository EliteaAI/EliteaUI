import {
  EMPTY_BUILD_VALUES,
  buildDraftDescriptionFromForm,
  hasBuildFormInput,
  hasToolSuggestions,
  mergeBuildDraftValues,
} from '@/[fsd]/entities/edit-entity-with-ai/lib/helpers';

import { AI_EDIT_PIPELINE_STEPS, AI_EDIT_PIPELINE_STEP_KEYS } from '../constants/aiEditPipeline.constants';

export const EMPTY_PIPELINE_VALUES = EMPTY_BUILD_VALUES;

export const hasPipelineFormInput = hasBuildFormInput;

export const buildPipelineDraftDescription = (prompt, values) =>
  buildDraftDescriptionFromForm(prompt, values, 'Pipeline YAML');

// A field the user filled and left "Use suggested" unchecked keeps the user's value; every other field takes
// the (possibly edited) AI value.
export const mergePipelineBuildDraft = (values, draft, flags) =>
  mergeBuildDraftValues(values, draft, flags, 'pipeline_yaml');

// Build shows every step so the user sees the whole pipeline; tools only when something is suggested.
export const computePipelineBuildSteps = draft =>
  AI_EDIT_PIPELINE_STEPS.filter(
    ({ key }) => key !== AI_EDIT_PIPELINE_STEP_KEYS.TOOLS_SKILLS || hasToolSuggestions(draft),
  );
