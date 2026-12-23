// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import { autoModel } from '@/[fsd]/shared/lib/utils';
import { normalizeLlmSettings } from '@/[fsd]/widgets/llm-model-selector/lib/helpers/normalize.helpers';
import { cleanup, render, screen } from '@testing-library/react';

import LLMModelSelectorWrapper from '../LLMModelSelectorWrapper';

const fixture = vi.hoisted(() => ({
  version_details: {},
  setFieldValue: vi.fn(),
  selector: vi.fn(() => null),
  items: [],
}));
vi.mock('formik', () => ({
  useFormikContext: () => ({
    values: { version_details: fixture.version_details },
    setFieldValue: fixture.setFieldValue,
  }),
}));
vi.mock('@/[fsd]/widgets/llm-model-selector', () => ({ LLMModelSelector: props => fixture.selector(props) }));
vi.mock('@/api/configurations', async importOriginal => ({
  ...(await importOriginal()),
  useListModelsQuery: () => ({
    data: {
      items: fixture.items,
      auto_routing: { enabled: true, limits: { context_window: 128000, max_output_tokens: 8000, models: 2 } },
      default_selection: { mode: 'auto' },
    },
  }),
}));
const theme = createTheme(getDesignTokens('dark'));
const renderEditor = props =>
  render(
    <ThemeProvider theme={theme}>
      <LLMModelSelectorWrapper
        projectId={1}
        {...props}
      />
    </ThemeProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  fixture.selector.mockImplementation(() => null);
  fixture.items = [{ name: 'concrete', project_id: 1, default: true }];
});
afterEach(cleanup);

describe('saved agent selection ownership', () => {
  it.each([{ model_name: 'concrete', model_project_id: 1 }, { selection: autoModel().selection }])(
    'never overwrites an existing selection with a new project default',
    llm_settings => {
      fixture.version_details = { agent_type: 'agent', llm_settings };
      renderEditor();
      expect(fixture.setFieldValue).not.toHaveBeenCalled();
    },
  );
  it('repairs missing legacy settings with a concrete model, not a new Auto opt-in', () => {
    fixture.version_details = { agent_type: 'agent', llm_settings: {} };
    renderEditor();
    expect(fixture.setFieldValue).toHaveBeenCalledWith('version_details.llm_settings', {
      model_name: 'concrete',
      model_project_id: 1,
    });
  });
  it('keeps pipeline model options concrete even when project default is Auto', () => {
    fixture.version_details = { agent_type: 'pipeline', llm_settings: { model_name: 'concrete' } };
    renderEditor();
    expect(fixture.selector.mock.lastCall[0].models.map(model => model.name)).toEqual(['concrete']);
    expect(fixture.setFieldValue).not.toHaveBeenCalled();
  });
  it('gives a saved Auto selection the project Auto window', () => {
    fixture.version_details = { agent_type: 'agent', llm_settings: { selection: autoModel().selection } };
    renderEditor();
    expect(fixture.selector.mock.lastCall[0].selectedModel.context_window).toBe(128000);
  });
});

describe('published agent whose model is not available in the project', () => {
  const NOTICE = 'agent-model-unavailable-notice';
  const reasoningSettings = {
    max_tokens: -1,
    model_name: 'gone',
    temperature: null,
    model_project_id: 1,
    reasoning_effort: 'high',
  };
  const plainSettings = { ...reasoningSettings, temperature: 0.4, reasoning_effort: null };
  const applyMaxTokens = () => {
    const { llmSettings, selectedModel, onSetLLMSettings } = fixture.selector.mock.lastCall[0];
    onSetLLMSettings({ ...normalizeLlmSettings(llmSettings, selectedModel), max_tokens: 2048 });
  };
  const renderPublished = llm_settings => {
    fixture.version_details = { agent_type: 'agent', llm_settings };
    const onPublicLlmOverride = vi.fn();
    renderEditor({ onPublicLlmOverride });
    return onPublicLlmOverride;
  };

  it.each([
    ['reasoning', reasoningSettings, false, { temperature: 0.6 }],
    ['reasoning', reasoningSettings, true, { reasoning_effort: 'high' }],
    ['plain', plainSettings, false, { temperature: 0.4 }],
    ['plain', plainSettings, true, { reasoning_effort: 'medium' }],
  ])(
    'applies settings of the project default over a %s model (case %#)',
    (_, saved, supports_reasoning, family) => {
      fixture.items = [{ name: 'fallback', project_id: 2, default: true, supports_reasoning }];
      const onPublicLlmOverride = renderPublished(saved);
      applyMaxTokens();
      expect(onPublicLlmOverride).toHaveBeenCalledExactlyOnceWith({
        max_tokens: 2048,
        model_name: 'fallback',
        model_project_id: 2,
        ...family,
      });
    },
  );

  it.each([
    ['plain', reasoningSettings, false, { temperature: 0.6, reasoning_effort: null }],
    ['reasoning', plainSettings, true, { temperature: null, reasoning_effort: 'medium' }],
  ])('saves only the settings of a chosen %s model', (_, saved, supports_reasoning, family) => {
    const chosen = { name: 'chosen', project_id: 3, supports_reasoning };
    fixture.items = [...fixture.items, chosen];
    const onPublicLlmOverride = renderPublished(saved);
    expect(screen.getByTestId(NOTICE)).toBeTruthy();
    fixture.selector.mock.lastCall[0].onSelectModel(chosen);
    expect(onPublicLlmOverride).toHaveBeenCalledExactlyOnceWith({
      max_tokens: -1,
      model_name: 'chosen',
      model_project_id: 3,
      selection: null,
      ...family,
    });
  });

  it('names both models and saves nothing on open with the real selector', async () => {
    const { LLMModelSelector } = await vi.importActual('@/[fsd]/widgets/llm-model-selector');
    fixture.selector.mockImplementation(props => <LLMModelSelector {...props} />);
    const onPublicLlmOverride = renderPublished(reasoningSettings);
    expect(screen.getByTestId(NOTICE).textContent).toMatch(/"gone".*concrete/);
    expect(screen.getByTestId('model-selector-name').textContent).toBe('concrete');
    expect(onPublicLlmOverride).not.toHaveBeenCalled();
    expect(fixture.setFieldValue).not.toHaveBeenCalled();
  });

  it.each([[{ ...reasoningSettings, model_name: 'concrete' }], [{ selection: autoModel().selection }]])(
    'leaves an available or Auto choice untouched',
    saved => {
      renderPublished(saved);
      expect(screen.queryByTestId(NOTICE)).toBeNull();
      expect(fixture.selector.mock.lastCall[0].llmSettings).toBe(saved);
    },
  );

  it('does not replace the model of an agent without a chat override', () => {
    fixture.version_details = { agent_type: 'agent', llm_settings: reasoningSettings };
    renderEditor();
    expect(screen.queryByTestId(NOTICE)).toBeNull();
    expect(fixture.selector.mock.lastCall[0].selectedModel).toBeNull();
  });
});
