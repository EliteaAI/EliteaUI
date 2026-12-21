// Not exported from the helpers barrel: it pulls in the whole API layer and the store reducers.
import YAML from 'js-yaml';

import { FlowEditorConstants } from '@/[fsd]/features/pipelines/flow-editor/lib/constants';
import { FlowEditorHelpers } from '@/[fsd]/features/pipelines/flow-editor/lib/helpers';
import { DEFAULT_PIPELINE_KEY } from '@/[fsd]/features/pipelines/lib/constants';
import { getRegisteredReducers } from '@/[fsd]/shared/config/reducerRegistry';
import { staticReducers } from '@/[fsd]/shared/config/store';
import { middleware as eliteaMiddleware } from '@/api/eliteaApi';
import { calculateNodesAndEdges } from '@/pages/Pipelines/useSavePipeline';
import { actions } from '@/slices/pipeline';
import { actions as editorActions } from '@/slices/pipelineEditor';
import { combineReducers, configureStore } from '@reduxjs/toolkit';

// What the editor reads besides its own pipeline state: who the user is, the settings and the API cache
// (so toolkit, model and tool lists the node panel needs are already there). Copied from the app store.
const SHARED_SLICES = ['user', 'settings', 'eliteaApi'];

const parseYaml = yamlCode => {
  try {
    return YAML.load(yamlCode || '') || {};
  } catch {
    return {};
  }
};

/**
 * A Redux store for one pipeline editor instance. The editor (canvas, YAML editor, node panel) reads and writes
 * the global `pipeline` and `pipelineEditor` slices, so two editors, or an editor over the page's own pipeline,
 * would overwrite each other. Giving each its own store keeps them apart; nothing reaches the app store.
 *
 * @param {object} appState the app store's state, for the slices that are shared by copy
 * @param {string} yamlCode the pipeline to show
 * @param {string} [orientation]
 */
export const createPipelineEditorStore = (appState, yamlCode, orientation) => {
  const reducer = combineReducers({ ...staticReducers, ...getRegisteredReducers() });

  const preloadedState = Object.fromEntries(
    SHARED_SLICES.filter(name => appState?.[name] !== undefined).map(name => [name, appState[name]]),
  );

  const store = configureStore({
    reducer,
    preloadedState,
    middleware: getDefaultMiddleware =>
      getDefaultMiddleware({ serializableCheck: false, immutableCheck: false }).concat([eliteaMiddleware]),
  });

  const resolvedOrientation = orientation || FlowEditorConstants.ORIENTATION.vertical;
  const { nodes, edges } = calculateNodesAndEdges(yamlCode, resolvedOrientation);

  store.dispatch(actions.setActivePipelineKey(DEFAULT_PIPELINE_KEY));
  store.dispatch(
    actions.initThePipeline({
      nodes: nodes.map(node => FlowEditorHelpers.convertNode(node, FlowEditorConstants.LAYOUT_VERSION)),
      edges,
      yamlJsonObject: parseYaml(yamlCode),
      yamlCode: yamlCode || '',
      layout_version: FlowEditorConstants.LAYOUT_VERSION,
      orientation: resolvedOrientation,
    }),
  );
  store.dispatch(editorActions.resetPipelineEditor());

  return store;
};
