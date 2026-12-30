import { describe, expect, it } from 'vitest';

import {
  findRunnableModel,
  hasVersionModelChanged,
  includesProjectContext,
  isSkillChatModelPending,
  isSkillVersionLocked,
  resolveSkillChatLLMSettings,
  resolveSkillChatModel,
  testPanelRequestSettings,
  testPanelSettingsFor,
  toRunSettingsPayload,
  withDefaultSkillModel,
  withDefaultSkillModelForCompare,
  withPinnedSkillVersion,
  withRunSettings,
  withRunStepsLimit,
  withStoredModelSettings,
  withoutSkillChatModel,
} from '@/[fsd]/features/skill/lib/helpers/skillRunSettings.helpers';
import { DEFAULT_MAX_TOKENS, DEFAULT_TEMPERATURE } from '@/[fsd]/shared/lib/constants/llmSettings.constants';

describe('toRunSettingsPayload', () => {
  it('keeps never-configured run settings as null', () => {
    expect(toRunSettingsPayload(null)).toBeNull();
    expect(toRunSettingsPayload(undefined)).toBeNull();
  });

  it('drops unset LLM fields left behind by a model switch', () => {
    expect(
      toRunSettingsPayload({
        llm_settings: {
          model_name: 'gpt-4.1',
          model_project_id: 2,
          selection: null,
          temperature: 0.3,
          reasoning_effort: null,
          max_tokens: 4096,
        },
        ignore_project_context: true,
      }),
    ).toEqual({
      llm_settings: { model_name: 'gpt-4.1', model_project_id: 2, temperature: 0.3, max_tokens: 4096 },
      ignore_project_context: true,
    });
  });

  it('sends a cleared model as no llm_settings at all', () => {
    expect(toRunSettingsPayload({ llm_settings: null, ignore_project_context: false })).toEqual({
      ignore_project_context: false,
    });
  });

  it('keeps an Auto selection without a concrete model', () => {
    const selection = { mode: 'auto', profile_ref: { id: 'p', revision: 1 } };
    expect(toRunSettingsPayload({ llm_settings: { selection, model_name: null } })).toEqual({
      llm_settings: { selection },
      ignore_project_context: false,
    });
  });
});

describe('includesProjectContext', () => {
  it('defaults to on', () => {
    expect(includesProjectContext(null)).toBe(true);
    expect(includesProjectContext({})).toBe(true);
    expect(includesProjectContext({ ignore_project_context: true })).toBe(false);
  });
});

describe('isSkillVersionLocked', () => {
  it.each([
    ['published', true],
    ['embedded', true],
    ['draft', false],
    [null, false],
  ])('%s -> %s', (status, locked) => {
    expect(isSkillVersionLocked(status)).toBe(locked);
  });
});

describe('testPanelSettingsFor', () => {
  const reasoningSaved = { reasoning_effort: 'medium', max_tokens: 900 };

  it('drops a saved effort when the panel runs a non-reasoning model', () => {
    expect(
      testPanelSettingsFor({ ...reasoningSaved, temperature: 0.2 }, { supports_reasoning: false }),
    ).toEqual({
      max_tokens: 900,
      temperature: 0.2,
      reasoning_effort: null,
    });
  });

  it('drops a saved temperature when the panel runs a reasoning model', () => {
    expect(
      testPanelSettingsFor({ temperature: 0.2, reasoning_effort: 'high' }, { supports_reasoning: true }),
    ).toMatchObject({ temperature: null, reasoning_effort: 'high' });
  });

  it('starts a reasoning model on its default effort when none was saved', () => {
    expect(
      testPanelSettingsFor(
        { temperature: 0.2 },
        { supports_reasoning: true, default_effort: 'low', supported_efforts: ['low', 'high'] },
      ),
    ).toMatchObject({ temperature: null, reasoning_effort: 'low' });
  });
});

describe('skill chat model precedence', () => {
  const runSettingsVersion = { run_settings: { llm_settings: { model_name: 'claude', temperature: 0.2 } } };
  const models = [
    { name: 'gpt-4.1', project_id: 2, default: true },
    { name: 'claude', project_id: 2 },
    { name: 'gemini', project_id: 1 },
  ];

  it("prefers the chat's own model over the version's run settings", () => {
    const entitySettings = { version_id: 7, llm_settings: { model_name: 'gemini', model_project_id: 1 } };
    const llmSettings = resolveSkillChatLLMSettings(entitySettings, runSettingsVersion);
    expect(llmSettings).toBe(entitySettings.llm_settings);
    expect(resolveSkillChatModel(models, llmSettings)).toBe(models[2]);
  });

  it('falls back to the run settings, then to the project default model', () => {
    expect(
      resolveSkillChatModel(models, resolveSkillChatLLMSettings({ version_id: 7 }, runSettingsVersion)),
    ).toBe(models[1]);
    expect(resolveSkillChatModel(models, resolveSkillChatLLMSettings({ llm_settings: {} }, undefined))).toBe(
      models[0],
    );
  });
});

describe('isSkillChatModelPending', () => {
  it("waits for the pinned version's run settings when the chat has no model of its own", () => {
    expect(isSkillChatModelPending({ version_id: 7 }, undefined)).toBe(true);
    expect(isSkillChatModelPending({ version_id: 7, llm_settings: { temperature: 0.2 } }, undefined)).toBe(
      true,
    );
  });

  it('is settled once the pinned version is known or the chat picked a model', () => {
    expect(isSkillChatModelPending({ version_id: 7 }, { id: 7, run_settings: null })).toBe(false);
    expect(
      isSkillChatModelPending({ version_id: 7, llm_settings: { model_name: 'gpt-4.1' } }, undefined),
    ).toBe(false);
  });
});

describe('withRunSettings', () => {
  const versionUpdate = { id: 7, instructions: 'x', tags: [] };

  it.each([null, undefined])('leaves run_settings out when the form has none (%s)', runSettings => {
    expect(withRunSettings(versionUpdate, runSettings)).toEqual(versionUpdate);
    expect('run_settings' in withRunSettings(versionUpdate, runSettings)).toBe(false);
  });

  it('sends configured run settings', () => {
    expect(withRunSettings(versionUpdate, { llm_settings: null, ignore_project_context: true })).toEqual({
      ...versionUpdate,
      run_settings: { ignore_project_context: true },
    });
  });
});

describe('withoutSkillChatModel', () => {
  it("drops only the chat's model and keeps the pinned version", () => {
    const skill = {
      id: 4,
      entity_settings: { version_id: 8, icon_meta: {}, llm_settings: { model_name: 'haiku' } },
    };

    expect(withoutSkillChatModel(skill)).toEqual({
      id: 4,
      entity_settings: { version_id: 8, icon_meta: {}, llm_settings: undefined },
    });
    expect(skill.entity_settings.llm_settings).toEqual({ model_name: 'haiku' });
  });
});

describe('withPinnedSkillVersion', () => {
  const unpinned = { id: 4, entity_settings: { icon_meta: {} } };

  it('pins a skill that follows its default version to the loaded one', () => {
    expect(withPinnedSkillVersion(unpinned, 8)).toEqual({
      id: 4,
      entity_settings: { icon_meta: {}, version_id: 8 },
    });
  });

  it('keeps an explicit pin and leaves the skill alone without a loaded version', () => {
    const pinned = { id: 4, entity_settings: { version_id: 7 } };
    expect(withPinnedSkillVersion(pinned, 8)).toBe(pinned);
    expect(withPinnedSkillVersion(unpinned, null)).toBe(unpinned);
    expect(withPinnedSkillVersion(undefined, 8)).toBeUndefined();
  });
});

describe('hasVersionModelChanged', () => {
  const values = (llmSettings, instructions = 'Answer briefly') => ({
    version_details: {
      instructions,
      run_settings: { ignore_project_context: true, llm_settings: llmSettings },
    },
  });

  it('sees a change of the version model or its settings', () => {
    expect(hasVersionModelChanged(values({ model_name: 'sonnet' }), values({ model_name: 'haiku' }))).toBe(
      true,
    );
    expect(
      hasVersionModelChanged(
        values({ model_name: 'haiku', max_tokens: 10 }),
        values({ model_name: 'haiku' }),
      ),
    ).toBe(true);
    expect(hasVersionModelChanged(values(null), values({ model_name: 'haiku' }))).toBe(true);
  });

  it('ignores other fields and key order', () => {
    expect(
      hasVersionModelChanged(
        values({ max_tokens: 10, model_name: 'haiku' }, 'Answer in detail'),
        values({ model_name: 'haiku', max_tokens: 10 }),
      ),
    ).toBe(false);
  });
});

describe('withDefaultSkillModel', () => {
  const DEFAULT_MODEL = { name: 'haiku', project_id: 1 };

  it('pins the default model with its settings when the version has none', () => {
    expect(withDefaultSkillModel({ ignore_project_context: true }, DEFAULT_MODEL)).toEqual({
      ignore_project_context: true,
      llm_settings: {
        model_name: 'haiku',
        model_project_id: 1,
        max_tokens: DEFAULT_MAX_TOKENS,
        temperature: DEFAULT_TEMPERATURE,
      },
    });
  });

  it('keeps settings the user already tuned', () => {
    const { llm_settings } = withDefaultSkillModel({ llm_settings: { max_tokens: 8192 } }, DEFAULT_MODEL);

    expect(llm_settings).toMatchObject({ model_name: 'haiku', max_tokens: 8192 });
  });

  it('keeps a chosen model or Auto', () => {
    const fixed = { llm_settings: { model_name: 'sonnet', model_project_id: 2 } };
    const auto = { llm_settings: { selection: { mode: 'auto' } } };

    expect(withDefaultSkillModel(fixed, DEFAULT_MODEL)).toBe(fixed);
    expect(withDefaultSkillModel(auto, DEFAULT_MODEL)).toBe(auto);
  });

  it('leaves the version alone until the models load', () => {
    expect(withDefaultSkillModel(null, null)).toBeNull();
  });
});

describe('testPanelRequestSettings', () => {
  const AUTO = {
    mode: 'auto',
    profile_ref: { id: 'quality-auto', revision: 1 },
    reasoning: { mode: 'auto' },
  };
  const TUNED = { temperature: 0.3, max_tokens: 8192, reasoning_effort: null };

  it('sends the fixed model with its tuned settings', () => {
    expect(testPanelRequestSettings({ name: 'sonnet', project_id: 1 }, TUNED)).toEqual({
      temperature: 0.3,
      max_tokens: 8192,
      reasoning_effort: null,
      selection: null,
      model_name: 'sonnet',
      model_project_id: 1,
    });
  });

  it('sends Auto as a selection without a fixed model or effort', () => {
    const request = testPanelRequestSettings({ selection: AUTO }, TUNED);

    expect(request).toMatchObject({ selection: AUTO, model_name: null, model_project_id: null });
    expect(request).toMatchObject({ temperature: null, reasoning_effort: null, max_tokens: 8192 });
  });

  it('sends the Auto effort picked in the panel', () => {
    const picked = { ...AUTO, reasoning: { mode: 'explicit', preset: 'high' } };

    expect(testPanelRequestSettings({ selection: AUTO }, { ...TUNED, selection: picked }).selection).toBe(
      picked,
    );
  });
});

describe('testPanelSettingsFor on Auto', () => {
  const AUTO_MODEL = { selection: { mode: 'auto', reasoning: { mode: 'auto' } } };

  it("carries the version's own Auto selection so the panel shows the Auto effort picker", () => {
    const saved = {
      selection: { mode: 'auto', reasoning: { mode: 'explicit', preset: 'high' } },
      max_tokens: 4096,
    };

    expect(testPanelSettingsFor(saved, AUTO_MODEL)).toMatchObject({
      selection: saved.selection,
      temperature: null,
      reasoning_effort: null,
      max_tokens: 4096,
    });
  });

  it('starts a fixed-model version tested on Auto from the Auto default selection', () => {
    expect(testPanelSettingsFor({ model_name: 'sonnet', temperature: 0.3 }, AUTO_MODEL)).toMatchObject({
      selection: AUTO_MODEL.selection,
      temperature: null,
    });
  });
});

describe('findRunnableModel', () => {
  const HAIKU = { name: 'haiku', project_id: 1 };
  const LOCAL_SONNET = { name: 'sonnet', project_id: 2 };
  const AUTO = { name: 'auto', selection: { mode: 'auto' } };
  const MODELS = [HAIKU, LOCAL_SONNET, AUTO];

  it('runs the saved model only on its own project, like a skill Run', () => {
    expect(findRunnableModel(MODELS, { model_name: 'sonnet', model_project_id: 2 })).toBe(LOCAL_SONNET);
  });

  it('does not borrow a same-named model from another project', () => {
    expect(findRunnableModel(MODELS, { model_name: 'sonnet', model_project_id: 9 })).toBeNull();
  });

  it('matches by name when no project is saved', () => {
    expect(findRunnableModel(MODELS, { model_name: 'haiku' })).toBe(HAIKU);
  });

  it('runs Auto only while Auto is offered', () => {
    const auto = { selection: { mode: 'auto' } };
    expect(findRunnableModel(MODELS, auto)).toBe(AUTO);
    expect(findRunnableModel([HAIKU], auto)).toBeNull();
  });
});

describe('withRunStepsLimit', () => {
  const VERSION = { model_name: 'sonnet', model_project_id: 2 };

  it("carries the run's steps limit with the unsaved version model", () => {
    expect(withRunStepsLimit(VERSION, { model_name: 'stale', steps_limit: 12 })).toEqual({
      ...VERSION,
      steps_limit: 12,
    });
  });

  it('keeps the version model when the run has no steps limit', () => {
    expect(withRunStepsLimit(VERSION, null)).toBe(VERSION);
  });

  it('sends nothing once the version model is saved or discarded', () => {
    expect(withRunStepsLimit(null, { model_name: 'stale', steps_limit: 12 })).toBeNull();
  });
});

describe('withDefaultSkillModelForCompare', () => {
  const REASONING_MODEL = {
    name: 'luna',
    project_id: 1,
    reasoning_effort: 'medium',
    supports_reasoning: true,
  };

  it('fills in the default model for a version that has none saved', () => {
    const { llm_settings } = withDefaultSkillModelForCompare(null, REASONING_MODEL);

    expect(llm_settings).toMatchObject({ model_name: 'luna', max_tokens: DEFAULT_MAX_TOKENS });
  });

  it('keeps a temperature the model-less version stores, also when the default model uses reasoning', () => {
    const { llm_settings } = withDefaultSkillModelForCompare(
      { llm_settings: { temperature: 0.2 } },
      REASONING_MODEL,
    );

    expect(llm_settings.temperature).toBe(0.2);
  });

  it('keeps a chosen model as it is', () => {
    const fixed = { llm_settings: { model_name: 'sonnet', model_project_id: 2 } };

    expect(withDefaultSkillModelForCompare(fixed, REASONING_MODEL)).toBe(fixed);
  });
});

describe('withStoredModelSettings', () => {
  it('takes the model settings of the stored version and the rest of the form', () => {
    expect(
      withStoredModelSettings(
        { ignore_project_context: true, llm_settings: { model_name: 'luna' } },
        { ignore_project_context: false, llm_settings: { temperature: 0.2 } },
      ),
    ).toEqual({ ignore_project_context: true, llm_settings: { temperature: 0.2 } });
  });

  it('leaves out the model settings when the stored version has none', () => {
    expect(
      withStoredModelSettings({ ignore_project_context: true, llm_settings: { model_name: 'luna' } }, null),
    ).toEqual({ ignore_project_context: true, llm_settings: undefined });
  });
});
