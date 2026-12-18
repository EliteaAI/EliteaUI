// @vitest-environment jsdom
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@/[fsd]/app/store/registerReducers';
import { store as appStore } from '@/[fsd]/shared/config';
import { ToastContext } from '@/[fsd]/shared/lib/context/ToastContext';
import { selectActivePipeline } from '@/slices/pipeline';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

import PipelineEditorIsland from '../PipelineEditorIsland';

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

beforeAll(() => {
  globalThis.ResizeObserver ||= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  globalThis.DOMMatrixReadOnly ||= class {
    constructor() {
      this.m22 = 1;
    }
  };
});

afterEach(() => cleanup());

const theme = createTheme(getDesignTokens('dark'));
const noop = () => {};
const toast = {
  toastHandlers: { toastError: noop, toastSuccess: noop, toastInfo: noop, toastWarning: noop },
  clearToast: noop,
  setTopPosition: noop,
  setIcon: noop,
};

const renderIslands = () =>
  render(
    <Provider store={appStore}>
      <ThemeProvider theme={theme}>
        <MemoryRouter>
          <ToastContext.Provider value={toast}>
            <PipelineEditorIsland
              yamlCode={YAML_A}
              readOnly
              miniCardsOnly
              testId="left"
            />
            <PipelineEditorIsland
              yamlCode={YAML_B}
              testId="right"
            />
          </ToastContext.Provider>
        </MemoryRouter>
      </ThemeProvider>
    </Provider>,
  );

describe('PipelineEditorIsland', () => {
  it('mounts the real editor twice without touching the app pipeline', async () => {
    const before = selectActivePipeline(appStore.getState());

    renderIslands();

    await waitFor(() => expect(screen.getByTestId('left')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId('right')).toBeInTheDocument());
    expect(selectActivePipeline(appStore.getState())).toBe(before);
  });

  it('shows the graph for looking only: zoom and fit work, State is hidden', async () => {
    renderIslands();

    await waitFor(() => expect(screen.getAllByTestId('pipeline-canvas-zoom-in')).toHaveLength(2), {
      timeout: 15000,
    });
    expect(screen.getAllByTestId('pipeline-canvas-fit-view')).toHaveLength(2);
    expect(screen.queryByTestId('pipeline-state-drawer-toggle-button')).not.toBeInTheDocument();
    // The canvas cannot be changed, so nothing can be added to it either
    screen.getAllByTestId('pipeline-add-node-button').forEach(button => expect(button).toBeDisabled());
  }, 20000);
});
