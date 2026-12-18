import { Suspense, memo, useEffect, useRef, useState } from 'react';

import { Formik } from 'formik';
import { Provider, useStore } from 'react-redux';

import { Box, CircularProgress } from '@mui/material';

import { createPipelineEditorStore } from '@/[fsd]/features/pipelines/lib/helpers/pipelineEditorStore.helpers';
import { ChunkHelpers } from '@/[fsd]/shared/lib/helpers';
import { selectActivePipeline } from '@/slices/pipeline';

// Loaded on demand: the editor imports the AI button, which imports the windows that show this island
const EditorPanel = ChunkHelpers.lazyWithRetry(() => import('@/pages/Pipelines/Components/EditorPanel'));

const NOOP = () => {};

/**
 * The pipeline editor (Flow and Yaml) on a pipeline of its own, for the AI windows. It has its own Redux store and
 * form, so it never touches the pipeline behind the window and two of them can sit side by side.
 *
 * The Flow view is only for looking at the graph (nodes cannot be moved, connected, selected or opened; zoom and fit
 * work); `readOnly` also locks the Yaml view.
 *
 * The YAML is read once, when the island mounts; later `yamlCode` changes are not pushed in. Edits come out
 * through `onYamlChange`.
 */
const PipelineEditorIsland = memo(props => {
  const { yamlCode = '', tools = [], onYamlChange, readOnly = false, miniCardsOnly = false, testId } = props;

  const appStore = useStore();
  // Created once per mount; the first YAML and tools are the start state of this island
  const [{ store, initialValues }] = useState(() => ({
    store: createPipelineEditorStore(appStore.getState(), yamlCode),
    initialValues: { version_details: { instructions: yamlCode, tools } },
  }));

  const onYamlChangeRef = useRef(onYamlChange);
  onYamlChangeRef.current = onYamlChange;

  // Reports every edit of the YAML (typed in Yaml, or produced by the canvas), not the YAML it started with
  useEffect(() => {
    let last = selectActivePipeline(store.getState()).yamlCode;
    return store.subscribe(() => {
      const { yamlCode: current } = selectActivePipeline(store.getState());
      if (current === last) return;
      last = current;
      onYamlChangeRef.current?.(current);
    });
  }, [store]);

  const styles = pipelineEditorIslandStyles();

  return (
    <Provider store={store}>
      <Formik
        initialValues={initialValues}
        onSubmit={NOOP}
      >
        <Box
          sx={styles.root}
          data-testid={testId}
        >
          <Suspense
            fallback={
              <Box sx={styles.loading}>
                <CircularProgress size={24} />
              </Box>
            }
          >
            <EditorPanel
              setYamlDirty={NOOP}
              readOnly={readOnly}
              flowReadOnly
              miniCardsOnly={miniCardsOnly}
              hideTestAndAi
            />
          </Suspense>
        </Box>
      </Formik>
    </Provider>
  );
});

PipelineEditorIsland.displayName = 'PipelineEditorIsland';

/** @type {MuiSx} */
const pipelineEditorIslandStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: '20rem',
    padding: '0.75rem 1rem 1rem',
    boxSizing: 'border-box',
  },
  loading: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default PipelineEditorIsland;
