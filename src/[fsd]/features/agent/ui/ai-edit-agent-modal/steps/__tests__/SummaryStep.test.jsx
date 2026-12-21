// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import { ToastContext } from '@/[fsd]/shared/lib/context/ToastContext';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import SummaryStep from '../SummaryStep';

const shared = vi.hoisted(() => ({ max: 5 }));

vi.mock('@/[fsd]/features/agent/lib/hooks', () =>
  vi.importActual('@/[fsd]/features/agent/lib/hooks/useConversationStartersAddGate.hooks'),
);
vi.mock('@/[fsd]/features/agent/lib/hooks/useConversationStartersLimit.hooks', () => ({
  useConversationStartersLimit: () => shared.max,
}));

vi.mock('@/[fsd]/entities/edit-entity-with-ai/ui/ToolItemCard', () => ({
  default: ({ item, entityType }) => <div data-testid={`tool-${entityType}`}>{item.name}</div>,
}));

vi.mock('@/[fsd]/features/toolkits/ui', () => ({
  ValidatedToolItemCard: ({ item, validationScope }) => (
    <div
      data-testid="validated-tool"
      data-version={validationScope?.versionId}
    >
      {item.name}
    </div>
  ),
}));

const theme = createTheme(getDesignTokens('dark'));
const noop = () => {};
const toast = {
  toastHandlers: { toastError: noop, toastSuccess: noop, toastInfo: noop, toastWarning: noop },
  clearToast: noop,
  setTopPosition: noop,
  setIcon: noop,
};
const starters = n => Array.from({ length: n }, (_, i) => `Starter ${i + 1}`);
const flags = applyStarters => ({
  name: false,
  description: false,
  instructions: false,
  welcome_message: false,
  conversation_starters: applyStarters,
});

const renderStep = ({ current = [], suggested = [], applyStarters = true, onDraftChange = vi.fn() }) =>
  render(
    <ThemeProvider theme={theme}>
      <ToastContext.Provider value={toast}>
        <SummaryStep
          currentData={{ name: 'Agent', version_details: { conversation_starters: current } }}
          draftData={{ conversation_starters: suggested }}
          onDraftChange={onDraftChange}
          fieldApplyFlags={flags(applyStarters)}
          onToggleField={vi.fn()}
          toolSelections={{}}
          onValidationChange={vi.fn()}
        />
      </ToastContext.Provider>
    </ThemeProvider>,
  );

const counter = () => screen.getByTestId('ai-edit-agent-summary-starters-limit-counter');
const addButton = () => screen.getByTestId('ai-edit-agent-summary-starter-add');

describe('SummaryStep chat starters limit', () => {
  afterEach(() => cleanup());

  it('counts the applied suggestions against the limit and allows adding below it', () => {
    shared.max = 5;
    const onDraftChange = vi.fn();
    renderStep({ suggested: starters(2), onDraftChange });
    expect(counter()).toHaveTextContent('2/5 added.');
    fireEvent.click(addButton());
    expect(onDraftChange).toHaveBeenCalledWith(
      expect.objectContaining({ conversation_starters: [...starters(2), ''] }),
    );
  });

  it('counts the current starters when the suggestions are not applied', () => {
    shared.max = 5;
    renderStep({ current: starters(5), suggested: starters(1), applyStarters: false });
    expect(counter()).toHaveTextContent('5/5 added.');
    expect(addButton()).toBeDisabled();
  });

  it('marks a version saved above the limit as over limit and blocks adding', () => {
    shared.max = 4;
    renderStep({ current: starters(7), applyStarters: false });
    expect(counter()).toHaveTextContent('7/4 added.');
    expect(counter()).toHaveAttribute('data-over-limit', 'true');
    expect(addButton()).toBeDisabled();
  });
});

describe('SummaryStep tools and skills', () => {
  afterEach(() => cleanup());

  const renderTools = ({ currentTools, draftData, toolSelections }) =>
    render(
      <ThemeProvider theme={theme}>
        <ToastContext.Provider value={toast}>
          <SummaryStep
            currentData={{ name: 'Agent', version_details: {} }}
            currentTools={currentTools}
            draftData={draftData}
            onDraftChange={vi.fn()}
            fieldApplyFlags={flags(false)}
            onToggleField={vi.fn()}
            toolSelections={toolSelections}
            onValidationChange={vi.fn()}
            validationScope={{ projectId: 1, applicationId: 2, versionId: 33 }}
          />
        </ToastContext.Provider>
      </ThemeProvider>,
    );

  it('lists the kept tools, kept skills and the added suggestions in one list', () => {
    renderTools({
      currentTools: [
        { id: 1, name: 'Kept toolkit', type: 'jira' },
        { id: 2, name: 'Removed toolkit', type: 'github' },
        { id: 5, name: 'Kept skill', type: 'skill' },
      ],
      draftData: {
        suggested_toolkits: [{ id: 3, name: 'Added toolkit', type: 'confluence' }],
        suggested_skills: [{ id: 9, name: 'Added skill' }],
      },
      toolSelections: {
        toAdd: new Set(['toolkit:3', 'skill:9']),
        toKeep: new Set(),
        toRemove: new Set(['toolkit:2']),
      },
    });

    expect(screen.getAllByText('Tools & Skills:')).toHaveLength(1);
    ['Kept toolkit', 'Kept skill', 'Added toolkit', 'Added skill'].forEach(name =>
      expect(screen.getByText(name)).toBeInTheDocument(),
    );
    expect(screen.queryByText('Removed toolkit')).not.toBeInTheDocument();
  });

  it('shows every tool of the list with the validated card, in the scope of the version', () => {
    renderTools({
      currentTools: [{ id: 1, name: 'Kept toolkit', type: 'jira' }],
      draftData: { suggested_toolkits: [{ id: 3, name: 'Added toolkit', type: 'confluence' }] },
      toolSelections: { toAdd: new Set(['toolkit:3']), toKeep: new Set(), toRemove: new Set() },
    });

    const cards = screen.getAllByTestId('validated-tool');
    expect(cards.map(card => card.textContent)).toEqual(['Kept toolkit', 'Added toolkit']);
    cards.forEach(card => expect(card).toHaveAttribute('data-version', '33'));
  });

  it('shows nothing for tools when nothing is attached or selected', () => {
    renderTools({ currentTools: [], draftData: {}, toolSelections: {} });

    expect(screen.queryByText('Tools & Skills:')).not.toBeInTheDocument();
  });
});

describe('SummaryStep validation', () => {
  afterEach(() => cleanup());

  const renderValidation = ({ name, description, isBuildMode = true }) => {
    const onValidationChange = vi.fn();
    render(
      <ThemeProvider theme={theme}>
        <ToastContext.Provider value={toast}>
          <SummaryStep
            currentData={{ name: '', description: '', version_details: {} }}
            draftData={{ name, description }}
            onDraftChange={vi.fn()}
            fieldApplyFlags={{ ...flags(false), name: true, description: true }}
            onToggleField={vi.fn()}
            toolSelections={{}}
            onValidationChange={onValidationChange}
            isBuildMode={isBuildMode}
          />
        </ToastContext.Provider>
      </ThemeProvider>,
    );
    return onValidationChange;
  };

  it('is valid with a name and a description', () => {
    expect(renderValidation({ name: 'Bot', description: 'Helps' })).toHaveBeenLastCalledWith(true);
  });

  it('is invalid without a name, and says so', () => {
    const onValidationChange = renderValidation({ name: '  ', description: 'Helps' });
    expect(onValidationChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByText('Name is required')).toBeInTheDocument();
  });

  it('is invalid without a description, as in the create form, and says so', () => {
    const onValidationChange = renderValidation({ name: 'Bot', description: '' });
    expect(onValidationChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByText('Description is required')).toBeInTheDocument();
  });

  it('does not require a name or a description when editing an existing agent', () => {
    const onValidationChange = renderValidation({ name: '', description: '', isBuildMode: false });
    expect(onValidationChange).toHaveBeenLastCalledWith(true);
    expect(screen.queryByText('Name is required')).not.toBeInTheDocument();
    expect(screen.queryByText('Description is required')).not.toBeInTheDocument();
  });
});
