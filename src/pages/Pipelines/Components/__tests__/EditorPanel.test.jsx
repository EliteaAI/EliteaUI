// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import EditorPanel from '../EditorPanel';

const mocks = vi.hoisted(() => ({
  toolbarProps: null,
  flowProps: null,
  aiButtonProps: null,
  isFromChat: false,
  isYamlCodeDirty: false,
  isLayoutDirty: false,
}));

vi.mock('react-error-boundary', () => ({ ErrorBoundary: ({ children }) => children }));
vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: () => ({ yamlJsonObject: {}, yamlCode: '' }),
}));
vi.mock('@/ComponentsLib/Tooltip.jsx', () => ({ default: ({ children }) => children }));
vi.mock('@/[fsd]/features/pipelines/ai-edit-pipeline', () => ({
  AIEditPipelineButton: props => {
    mocks.aiButtonProps = props;
    return <span data-testid="ai-button">{props.label}</span>;
  },
}));
vi.mock('@/[fsd]/features/pipelines/flow-editor/lib/helpers', () => ({
  DumpYamlHelpers: { dumpYaml: () => '' },
  NodeRenameSyncHelpers: { parseYamlCodeWithRenames: () => ({}) },
  PipelineReadinessHelpers: { getTestBlockReason: () => '' },
}));
vi.mock('@/[fsd]/features/pipelines/yaml-editor/ui', () => ({ YamlCodeEditor: () => null }));
vi.mock('@/[fsd]/shared/lib/helpers', async () => {
  return {
    ChunkHelpers: {
      lazyWithRetry: () => {
        const FlowWrapperStub = props => {
          mocks.flowProps = props;
          return <span data-testid="flow-wrapper" />;
        };
        return FlowWrapperStub;
      },
    },
    FunctionHelpers: { isFunction: value => typeof value === 'function' },
    PipelineNodeIdHelpers: { getYamlDuplicateNodeIdError: () => '' },
  };
});
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useIsFrom: () => mocks.isFromChat,
  useIsPipelineLayoutDirty: () => mocks.isLayoutDirty,
  useIsSmallWindow: () => ({ isSmallWindow: false }),
  useToast: () => ({ toastError: vi.fn() }),
}));
vi.mock('@/[fsd]/shared/ui', () => ({ Button: { BaseBtn: () => null } }));
vi.mock('@/[fsd]/shared/ui/button/BaseBtn', () => ({ BUTTON_COLORS: {}, BUTTON_VARIANTS: {} }));
vi.mock('@/[fsd]/widgets/pipeline-canvas-toolbar', () => ({
  CanvasToolbar: props => {
    mocks.toolbarProps = props;
    return <div data-testid="toolbar">{props.extraActions}</div>;
  },
}));
vi.mock('@/assets/refresh-icon.svg?react', () => ({ default: () => null }));
vi.mock('@/common/constants.js', () => ({ PipelineEditorMode: { Flow: 'flow', Yaml: 'yaml' } }));
vi.mock('@/pages/Common/index.js', () => ({ ContentContainer: ({ children }) => <div>{children}</div> }));
vi.mock('@/routes.js', () => ({ default: { Chat: '/chat' } }));
vi.mock('@/slices/pipeline.js', () => ({
  actions: { setYamlCode: code => ({ type: 'setYamlCode', code }), setYamlJsonObject: p => p },
  selectActivePipeline: state => state,
}));
vi.mock('../../useIsPipelineYamlCodeDirty.js', () => ({ default: () => mocks.isYamlCodeDirty }));

const renderPanel = (props = {}) =>
  render(
    <ThemeProvider theme={createTheme({ palette: { border: { lines: '#ccc' } } })}>
      <EditorPanel
        setYamlDirty={vi.fn()}
        {...props}
      />
    </ThemeProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.toolbarProps = null;
  mocks.flowProps = null;
  mocks.aiButtonProps = null;
  mocks.isFromChat = false;
  mocks.isYamlCodeDirty = false;
  mocks.isLayoutDirty = false;
});
afterEach(cleanup);

describe('EditorPanel', () => {
  it('offers Edit with AI on an existing pipeline and Build with AI on the create page', async () => {
    renderPanel();
    expect(await screen.findByTestId('ai-button')).toHaveTextContent('Edit with AI');
    expect(mocks.aiButtonProps.isCreateMode).toBe(false);

    cleanup();
    renderPanel({ isCreateMode: true });
    expect(await screen.findByTestId('ai-button')).toHaveTextContent('Build with AI');
    expect(mocks.aiButtonProps.isCreateMode).toBe(true);
  });

  it('leaves the AI button out in the chat and in an editor that hides it', () => {
    mocks.isFromChat = true;
    renderPanel();
    expect(screen.queryByTestId('ai-button')).not.toBeInTheDocument();

    cleanup();
    mocks.isFromChat = false;
    renderPanel({ hideTestAndAi: true });
    expect(screen.queryByTestId('ai-button')).not.toBeInTheDocument();
  });

  it('is editable by default and passes nothing read-only to the canvas', async () => {
    renderPanel();
    await screen.findByTestId('flow-wrapper');

    expect(mocks.toolbarProps.disabled).toBeFalsy();
    expect(mocks.flowProps.disabled).toBeFalsy();
    expect(mocks.flowProps.readOnly).toBe(false);
    expect(mocks.flowProps.miniCardsOnly).toBe(false);
  });

  it('disables the toolbar and the canvas when the editor is read-only, and tells the canvas', async () => {
    renderPanel({ readOnly: true, miniCardsOnly: true });
    await screen.findByTestId('flow-wrapper');

    expect(mocks.toolbarProps.disabled).toBe(true);
    expect(mocks.flowProps.disabled).toBe(true);
    expect(mocks.flowProps.readOnly).toBe(true);
    expect(mocks.flowProps.miniCardsOnly).toBe(true);
  });

  it('makes only the canvas read only with flowReadOnly, so the Yaml view stays editable', async () => {
    renderPanel({ flowReadOnly: true });
    await screen.findByTestId('flow-wrapper');

    expect(mocks.toolbarProps.disabled).toBe(true);
    expect(mocks.flowProps.disabled).toBe(true);
    expect(mocks.flowProps.readOnly).toBe(true);
  });

  it('keeps a disabled editor disabled without making it read-only', async () => {
    renderPanel({ disabled: true });
    await screen.findByTestId('flow-wrapper');

    expect(mocks.toolbarProps.disabled).toBe(true);
    expect(mocks.flowProps.readOnly).toBe(false);
  });

  it('reports whether the YAML or the layout was changed', () => {
    const setYamlDirty = vi.fn();
    renderPanel({ setYamlDirty });
    expect(setYamlDirty).toHaveBeenLastCalledWith(false);

    cleanup();
    mocks.isLayoutDirty = true;
    renderPanel({ setYamlDirty });
    expect(setYamlDirty).toHaveBeenLastCalledWith(true);
  });
});
