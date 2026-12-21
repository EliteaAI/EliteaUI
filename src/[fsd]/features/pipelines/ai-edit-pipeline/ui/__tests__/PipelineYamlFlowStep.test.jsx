// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import PipelineYamlFlowStep from '../PipelineYamlFlowStep';

const layoutState = { isSingleLayout: false, isBuildMode: false };

vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  useEditEntityLayout: () => layoutState,
  EditEntityComparisonLayout: ({ currentContent, suggestedContent }) => (
    <div>
      <div data-testid="current-side">{currentContent}</div>
      <div data-testid="suggested-side">{suggestedContent}</div>
    </div>
  ),
  ApplyChangesToggle: ({ checked, onChange, hidden, testId }) =>
    hidden ? null : (
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        data-testid={testId}
      />
    ),
}));

vi.mock('../PipelineEditorIsland', () => ({
  default: ({ yamlCode, readOnly, miniCardsOnly, onYamlChange, testId }) => (
    <div
      data-testid={testId}
      data-yaml={yamlCode}
      data-readonly={String(Boolean(readOnly))}
      data-mini={String(Boolean(miniCardsOnly))}
    >
      <button
        data-testid={`${testId}-edit`}
        onClick={() => onYamlChange?.('edited: true')}
      />
    </div>
  ),
}));

const theme = createTheme({ palette: { border: { lines: '#ccc' } } });

const renderStep = props =>
  render(
    <ThemeProvider theme={theme}>
      <PipelineYamlFlowStep
        originalYaml="current: yaml"
        proposedYaml="suggested: yaml"
        {...props}
      />
    </ThemeProvider>,
  );

describe('PipelineYamlFlowStep', () => {
  beforeEach(() => {
    layoutState.isSingleLayout = false;
    layoutState.isBuildMode = false;
  });
  afterEach(() => cleanup());

  it('shows the current pipeline read only on mini cards and the suggestion editable', () => {
    renderStep();

    const current = screen.getByTestId('ai-edit-pipeline-current-editor');
    const suggested = screen.getByTestId('ai-edit-pipeline-suggested-editor');

    expect(current).toHaveAttribute('data-yaml', 'current: yaml');
    expect(current).toHaveAttribute('data-readonly', 'true');
    expect(current).toHaveAttribute('data-mini', 'true');
    expect(suggested).toHaveAttribute('data-yaml', 'suggested: yaml');
    expect(suggested).toHaveAttribute('data-readonly', 'false');
    expect(suggested).toHaveAttribute('data-mini', 'false');
  });

  it('reports edits of the suggested pipeline', () => {
    const onYamlChange = vi.fn();
    renderStep({ onYamlChange });

    fireEvent.click(screen.getByTestId('ai-edit-pipeline-suggested-editor-edit'));

    expect(onYamlChange).toHaveBeenCalledWith('edited: true');
  });

  it('toggles whether the suggested pipeline is applied', () => {
    const onToggleApply = vi.fn();
    renderStep({ onToggleApply });

    fireEvent.click(screen.getByTestId('ai-edit-pipeline-yaml-apply'));

    expect(onToggleApply).toHaveBeenCalled();
  });

  it('in build mode with nothing entered shows "Not filled" and hides the toggle', () => {
    layoutState.isBuildMode = true;
    renderStep({ originalYaml: '   ' });

    expect(screen.getByText('Not filled')).toBeInTheDocument();
    expect(screen.queryByTestId('ai-edit-pipeline-current-editor')).not.toBeInTheDocument();
    expect(screen.queryByTestId('ai-edit-pipeline-yaml-apply')).not.toBeInTheDocument();
    expect(screen.getByTestId('ai-edit-pipeline-suggested-editor')).toBeInTheDocument();
  });

  it('in build mode with a typed pipeline keeps both editors and the toggle', () => {
    layoutState.isBuildMode = true;
    renderStep();

    expect(screen.getByTestId('ai-edit-pipeline-current-editor')).toBeInTheDocument();
    expect(screen.getByTestId('ai-edit-pipeline-yaml-apply')).toBeInTheDocument();
  });
});
