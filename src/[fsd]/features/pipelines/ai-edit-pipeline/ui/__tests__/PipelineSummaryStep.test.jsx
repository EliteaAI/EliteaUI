// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import PipelineSummaryStep from '../PipelineSummaryStep';

vi.mock('@/[fsd]/entities/edit-entity-with-ai/ui/ToolItemCard', () => ({ default: () => null }));
vi.mock('../PipelineEditorIsland', () => ({
  default: ({ yamlCode, onYamlChange, testId }) => (
    <div
      data-testid={testId}
      data-yaml={yamlCode}
    >
      <button
        data-testid={`${testId}-edit`}
        onClick={() => onYamlChange?.('nodes:\n  - id: b\n')}
      />
    </div>
  ),
}));
vi.mock('@/[fsd]/features/agent/lib/hooks', () => ({
  useConversationStartersAddGate: ({ count }) => ({
    maxStarters: 4,
    isOverLimit: count > 4,
    disableAdd: count >= 4,
    addTooltip: '',
  }),
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Input: {
    InputBase: ({ value, onChange, inputProps = {} }) => (
      <input
        value={value}
        onChange={onChange}
        data-testid={inputProps['data-testid']}
      />
    ),
  },
  Text: { CharacterCounter: () => null },
}));
vi.mock('@/[fsd]/shared/ui/button/BaseBtn', () => ({
  default: ({ children, onClick, disabled, ...rest }) => (
    <button
      onClick={onClick}
      disabled={disabled}
      data-testid={rest['data-testid']}
    >
      {children}
    </button>
  ),
  BUTTON_VARIANTS: { iconLabel: 'iconLabel' },
}));
vi.mock('@/assets/plus-icon.svg?react', () => ({ default: () => null }));
vi.mock('@/components/Icons/CloseIcon', () => ({ default: () => null }));

const theme = createTheme({
  palette: {
    background: { surface: { interactive: { default: '#fff' } }, interactiveItem: { hover: '#eee' } },
    border: { lines: '#ccc', hover: '#999' },
    components: { button: { background: { tertiary: { pressed: '#ddd' } } } },
  },
});

const ALL_ON = {
  name: true,
  description: true,
  pipeline_yaml: true,
  welcome_message: true,
  conversation_starters: true,
};

const setup = (overrides = {}) => {
  const props = {
    currentData: { name: 'Current', description: '', version_details: { instructions: 'a: 1' } },
    currentTools: [],
    draftData: {
      name: 'AI name',
      description: 'AI description',
      pipeline_yaml: 'nodes:\n  - id: a\n',
      welcome_message: 'Hello there',
      conversation_starters: ['Start one'],
    },
    onDraftChange: vi.fn(),
    fieldApplyFlags: ALL_ON,
    onToggleField: vi.fn(),
    onValidationChange: vi.fn(),
    ...overrides,
  };
  render(
    <ThemeProvider theme={theme}>
      <PipelineSummaryStep {...props} />
    </ThemeProvider>,
  );
  return props;
};

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe('PipelineSummaryStep', () => {
  it('shows the welcome message and chat starters of the draft', () => {
    setup();
    expect(screen.getByTestId('ai-edit-pipeline-summary-welcome').value).toBe('Hello there');
    expect(screen.getByTestId('ai-edit-pipeline-summary-starter-0').value).toBe('Start one');
  });

  it('shows the current value of a field whose "Apply changes" is off', () => {
    setup({ fieldApplyFlags: { ...ALL_ON, name: false } });
    expect(screen.getByTestId('ai-edit-pipeline-summary-name').value).toBe('Current');
  });

  it('switches the flag on when the user edits a field that was off', () => {
    const props = setup({ fieldApplyFlags: { ...ALL_ON, welcome_message: false } });
    fireEvent.change(screen.getByTestId('ai-edit-pipeline-summary-welcome'), { target: { value: 'New' } });
    expect(props.onToggleField).toHaveBeenCalledWith('welcome_message');
    expect(props.onDraftChange).toHaveBeenCalledWith(expect.objectContaining({ welcome_message: 'New' }));
  });

  it('adds and removes a chat starter', () => {
    const props = setup();
    fireEvent.click(screen.getByTestId('ai-edit-pipeline-summary-starter-add'));
    expect(props.onDraftChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ conversation_starters: ['Start one', ''] }),
    );

    fireEvent.click(screen.getByTestId('ai-edit-pipeline-summary-starter-remove-0'));
    expect(props.onDraftChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ conversation_starters: [] }),
    );
  });

  it('shows the pipeline in the editor and writes its edits back to the draft', () => {
    const props = setup();
    expect(screen.getByTestId('ai-edit-pipeline-summary-editor')).toHaveAttribute(
      'data-yaml',
      'nodes:\n  - id: a\n',
    );

    fireEvent.click(screen.getByTestId('ai-edit-pipeline-summary-editor-edit'));

    expect(props.onToggleField).not.toHaveBeenCalled();
    expect(props.onDraftChange).toHaveBeenCalledWith(
      expect.objectContaining({ pipeline_yaml: 'nodes:\n  - id: b\n' }),
    );
  });

  it('switches the flag on when the pipeline is edited while its "Apply changes" is off', () => {
    const props = setup({ fieldApplyFlags: { ...ALL_ON, pipeline_yaml: false } });

    fireEvent.click(screen.getByTestId('ai-edit-pipeline-summary-editor-edit'));

    expect(props.onToggleField).toHaveBeenCalledWith('pipeline_yaml');
  });

  it('reports invalid when the YAML repeats a node id', () => {
    const props = setup({ draftData: { name: 'n', pipeline_yaml: 'nodes:\n  - id: a\n  - id: a\n' } });
    expect(props.onValidationChange).toHaveBeenLastCalledWith(false);
  });

  it('shows why the YAML is not valid under the editor', () => {
    setup({ draftData: { name: 'n', pipeline_yaml: 'nodes:\n  - id: a\n  - id: a\n' } });
    expect(screen.getByTestId('ai-edit-pipeline-summary-yaml-error')).toBeInTheDocument();
  });

  it('shows no YAML error for sound YAML', () => {
    setup();
    expect(screen.queryByTestId('ai-edit-pipeline-summary-yaml-error')).not.toBeInTheDocument();
  });

  it('reports valid with a name and sound YAML', () => {
    const props = setup();
    expect(props.onValidationChange).toHaveBeenLastCalledWith(true);
  });
});
