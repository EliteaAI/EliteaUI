// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import '@/[fsd]/app/store/registerReducers';
import { store as appStore } from '@/[fsd]/shared/config';
import { selectActivePipeline } from '@/slices/pipeline';

import { createPipelineEditorStore } from '../pipelineEditorStore.helpers';

const YAML_A = `nodes:
  - id: Step A
    type: llm
    transition: END
entry_point: Step A
`;

const YAML_B = `nodes:
  - id: Step B
    type: llm
    transition: END
entry_point: Step B
`;

describe('createPipelineEditorStore', () => {
  it('starts on the given pipeline', () => {
    const store = createPipelineEditorStore(appStore.getState(), YAML_A);
    const { yamlCode, yamlJsonObject, nodes } = selectActivePipeline(store.getState());

    expect(yamlCode).toBe(YAML_A);
    expect(yamlJsonObject.entry_point).toBe('Step A');
    expect(nodes.some(node => node.id === 'Step A')).toBe(true);
  });

  it('keeps two editors apart: each holds its own pipeline', () => {
    const left = createPipelineEditorStore(appStore.getState(), YAML_A);
    const right = createPipelineEditorStore(appStore.getState(), YAML_B);

    expect(selectActivePipeline(left.getState()).yamlJsonObject.entry_point).toBe('Step A');
    expect(selectActivePipeline(right.getState()).yamlJsonObject.entry_point).toBe('Step B');
  });

  it('never touches the pipeline of the app store', () => {
    const before = selectActivePipeline(appStore.getState());

    createPipelineEditorStore(appStore.getState(), YAML_A);

    expect(selectActivePipeline(appStore.getState())).toBe(before);
    expect(appStore.getState().pipeline.activePipelineKey).toBe(null);
  });

  it('copies the shared slices (user, settings, API cache) from the app state', () => {
    const state = appStore.getState();
    const store = createPipelineEditorStore(state, YAML_A);

    expect(store.getState().user).toEqual(state.user);
    expect(store.getState().settings).toEqual(state.settings);
  });

  it('opens on an empty pipeline for a YAML that cannot be read', () => {
    const store = createPipelineEditorStore(appStore.getState(), 'nodes: [unclosed');

    expect(selectActivePipeline(store.getState()).yamlJsonObject).toEqual({});
  });
});
