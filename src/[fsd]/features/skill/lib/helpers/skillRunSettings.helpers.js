import { LOCKED_SKILL_VERSION_STATUSES } from '@/[fsd]/features/skill/lib/constants/skill.constants';
import { DEFAULT_MAX_TOKENS, DEFAULT_TEMPERATURE } from '@/[fsd]/shared/lib/constants/llmSettings.constants';
import { autoModel, isAutoSelection, selectionFields } from '@/[fsd]/shared/lib/utils/autoRouting.utils';
import {
  defaultReasoningEffortFor,
  generateLLMSettings,
  modelSupportsReasoning,
} from '@/[fsd]/shared/lib/utils/llmSettings.utils';

const isSet = value => value !== null && value !== undefined;

export const toRunSettingsPayload = runSettings => {
  if (!runSettings) return null;
  const llmSettings = Object.fromEntries(
    Object.entries(runSettings.llm_settings || {}).filter(([, value]) => isSet(value)),
  );
  return {
    ignore_project_context: Boolean(runSettings.ignore_project_context),
    ...(Object.keys(llmSettings).length ? { llm_settings: llmSettings } : {}),
  };
};

export const findSkillSavedModel = (models, llmSettings) => {
  if (isAutoSelection(llmSettings)) return autoModel(llmSettings.selection.profile_ref);
  const name = llmSettings?.model_name;
  if (!name) return null;
  return (
    models.find(model => model.name === name && model.project_id === llmSettings.model_project_id) ||
    models.find(model => model.name === name) || { name, project_id: llmSettings.model_project_id }
  );
};

export const findRunnableModel = (models, llmSettings) => {
  if (isAutoSelection(llmSettings)) return models.find(model => isAutoSelection(model)) || null;
  const name = llmSettings?.model_name;
  if (!name) return null;
  const projectId = llmSettings.model_project_id;
  return (
    models.find(model => model.name === name && (projectId == null || model.project_id === projectId)) || null
  );
};

const choosesModel = llmSettings => !!llmSettings?.model_name || isAutoSelection(llmSettings);

export const withDefaultSkillModel = (runSettings, defaultModel) =>
  choosesModel(runSettings?.llm_settings) || !defaultModel
    ? runSettings
    : {
        ...runSettings,
        llm_settings: generateLLMSettings(defaultModel, runSettings?.llm_settings || {}, {
          includeModelInfo: true,
        }),
      };

/**
 * `withDefaultSkillModel` for the compare: the stored model settings are kept, and the default only fills in what the
 * version does not set. A model-less version that stores a temperature (or a reasoning effort the default model does
 * not use) keeps it, so two versions that store different values are never shown as equal.
 */
export const withDefaultSkillModelForCompare = (runSettings, defaultModel) => {
  const seeded = withDefaultSkillModel(runSettings, defaultModel);
  if (seeded === runSettings) return runSettings;
  const stored = Object.fromEntries(
    Object.entries(runSettings?.llm_settings || {}).filter(([, value]) => isSet(value)),
  );
  return { ...seeded, llm_settings: { ...seeded.llm_settings, ...stored } };
};

/**
 * The run settings to save when the user did not change the model: the form's settings with the model settings the
 * version stores. The form shows the default model for a version that has none saved, and that is not saved onto it.
 */
export const withStoredModelSettings = (runSettings, storedRunSettings) => ({
  ...runSettings,
  llm_settings: storedRunSettings?.llm_settings,
});

export const hasSkillChatModelOverride = entitySettings => choosesModel(entitySettings?.llm_settings);

export const withPinnedSkillVersion = (skill, versionId) =>
  !skill || skill.entity_settings?.version_id || !versionId
    ? skill
    : { ...skill, entity_settings: { ...skill.entity_settings, version_id: versionId } };

export const withoutSkillChatModel = skill => ({
  ...skill,
  entity_settings: { ...skill.entity_settings, llm_settings: undefined },
});

export const resolveSkillChatLLMSettings = (entitySettings, versionDetails) =>
  hasSkillChatModelOverride(entitySettings)
    ? entitySettings.llm_settings
    : versionDetails?.run_settings?.llm_settings || {};

export const isSkillChatModelPending = (entitySettings, pinnedVersionDetails) =>
  !hasSkillChatModelOverride(entitySettings) && !pinnedVersionDetails;

export const resolveSkillChatModel = (models, llmSettings) =>
  findSkillSavedModel(models, llmSettings) || models.find(model => model.default) || models[0] || null;

export const withRunSettings = (versionUpdate, runSettings) => {
  const payload = toRunSettingsPayload(runSettings);
  return payload ? { ...versionUpdate, run_settings: payload } : versionUpdate;
};

export const includesProjectContext = runSettings => !runSettings?.ignore_project_context;

export const isSkillVersionLocked = status => LOCKED_SKILL_VERSION_STATUSES.includes(status);

export const testPanelSettingsFor = (savedLlmSettings, model) => {
  const max_tokens = savedLlmSettings?.max_tokens ?? DEFAULT_MAX_TOKENS;
  if (isAutoSelection(model)) {
    const selection = isAutoSelection(savedLlmSettings) ? savedLlmSettings.selection : model.selection;
    return { max_tokens, ...selectionFields({ selection }) };
  }
  return {
    max_tokens,
    ...(modelSupportsReasoning(model)
      ? {
          temperature: null,
          reasoning_effort: savedLlmSettings?.reasoning_effort ?? defaultReasoningEffortFor(model),
        }
      : { temperature: savedLlmSettings?.temperature ?? DEFAULT_TEMPERATURE, reasoning_effort: null }),
  };
};

export const testPanelRequestSettings = (model, llmSettings) => ({
  temperature: llmSettings.temperature ?? null,
  max_tokens: llmSettings.max_tokens ?? DEFAULT_MAX_TOKENS,
  reasoning_effort: llmSettings.reasoning_effort ?? null,
  ...selectionFields(
    isAutoSelection(model) ? { selection: llmSettings.selection ?? model.selection } : model,
  ),
});

export const withRunStepsLimit = (versionLLMSettings, runLLMSettings) =>
  versionLLMSettings && runLLMSettings?.steps_limit !== undefined
    ? { ...versionLLMSettings, steps_limit: runLLMSettings.steps_limit }
    : versionLLMSettings;

const sortEntriesByKey = record =>
  Object.entries(record || {}).sort(([left], [right]) => left.localeCompare(right));

const buildVersionModelSignature = values =>
  JSON.stringify(sortEntriesByKey(toRunSettingsPayload(values?.version_details?.run_settings)?.llm_settings));

export const hasVersionModelChanged = (values, initialValues) =>
  buildVersionModelSignature(values) !== buildVersionModelSignature(initialValues);

export const hasUnsavedRunChanges = (values, initialValues) =>
  (values?.version_details?.instructions ?? '') !== (initialValues?.version_details?.instructions ?? '') ||
  includesProjectContext(values?.version_details?.run_settings) !==
    includesProjectContext(initialValues?.version_details?.run_settings);
