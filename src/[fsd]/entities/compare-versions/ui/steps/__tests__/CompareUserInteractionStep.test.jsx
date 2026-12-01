// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  EditEntityComparisonLayout: props => (
    <div>
      <div data-testid="left-header">{props.currentLabel}</div>
      <div data-testid="right-header">{props.suggestedLabel}</div>
      <div data-testid="left">{props.currentContent}</div>
      <div data-testid="right">{props.suggestedContent}</div>
    </div>
  ),
  TextDiffHighlight: props => (
    <div
      data-testid="diff-field"
      data-editable={String(Boolean(props.editable))}
    >
      {props.modified}
    </div>
  ),
}));
vi.mock('@/[fsd]/shared/ui/button', () => ({ CopyIconButton: () => null }));
vi.mock('@/[fsd]/entities/version', () => ({ buildVersionOption: vi.fn(), formatVersionMeta: vi.fn() }));

const { default: CompareUserInteractionStep } = await import('../CompareUserInteractionStep');

const theme = createTheme({ palette: darkPalette });

const renderStep = (leftData, rightData, extraProps) =>
  render(
    <ThemeProvider theme={theme}>
      <CompareUserInteractionStep
        leftVersion={{ name: 'base' }}
        rightVersion={{ name: 'v2' }}
        leftData={leftData}
        rightData={rightData}
        leftEdits={{}}
        rightEdits={{}}
        onLeftEdit={vi.fn()}
        onRightEdit={vi.fn()}
        {...extraProps}
      />
    </ThemeProvider>,
  );

describe('CompareUserInteractionStep', () => {
  afterEach(() => cleanup());

  it('shows Chat Starters with an empty field for a pipeline without starters', () => {
    renderStep(
      { welcome_message: '', conversation_starters: [] },
      { welcome_message: '', conversation_starters: [] },
      { alwaysShowStarters: true },
    );
    ['left', 'right'].forEach(side => {
      const column = screen.getByTestId(side);
      expect(column).toHaveTextContent('Chat Starters');
      expect(column.querySelectorAll('[data-testid="diff-field"]')).toHaveLength(2);
    });
    expect(screen.getAllByText('No differences in this section.')).toHaveLength(4);
  });

  it('shows one row per starter of the longer list', () => {
    renderStep({ conversation_starters: ['a', 'b', 'c'] }, { conversation_starters: ['a'] });
    expect(screen.getByTestId('right').querySelectorAll('[data-testid="diff-field"]')).toHaveLength(4);
  });

  it('keeps an agent without starters as it was: no Chat Starters block', () => {
    renderStep({ conversation_starters: [] }, { conversation_starters: [] });
    ['left', 'right'].forEach(side => {
      expect(screen.getByTestId(side)).not.toHaveTextContent('Chat Starters');
    });
  });

  describe('with one Save in each version header', () => {
    const headerSave = overrides => ({ isDirty: true, isSaving: false, onSave: vi.fn(), ...overrides });
    const data = { welcome_message: 'hi', conversation_starters: ['a'] };

    it('has no Save under the fields', () => {
      renderStep(data, data, { leftHeaderSave: headerSave(), rightHeaderSave: headerSave() });
      expect(within(screen.getByTestId('left')).queryByRole('button')).not.toBeInTheDocument();
      expect(within(screen.getByTestId('right')).queryByRole('button')).not.toBeInTheDocument();
    });

    it('saves a version from its own header', () => {
      const left = headerSave();
      const right = headerSave();
      renderStep(data, data, { leftHeaderSave: left, rightHeaderSave: right });
      fireEvent.click(within(screen.getByTestId('left-header')).getByRole('button', { name: 'Save' }));
      expect(left.onSave).toHaveBeenCalledTimes(1);
      expect(right.onSave).not.toHaveBeenCalled();
    });

    it('stays disabled until that version has an edit, and while it saves', () => {
      renderStep(data, data, {
        leftHeaderSave: headerSave({ isDirty: false }),
        rightHeaderSave: headerSave({ isSaving: true }),
      });
      expect(within(screen.getByTestId('left-header')).getByRole('button', { name: 'Save' })).toBeDisabled();
      expect(
        within(screen.getByTestId('right-header')).getByRole('button', { name: 'Saving...' }),
      ).toBeDisabled();
    });
  });

  describe('when comparing with a public version', () => {
    const left = { welcome_message: 'mine', conversation_starters: ['a'] };
    const right = { welcome_message: 'theirs', conversation_starters: ['b'] };

    it('keeps your version editable, with its header Save, and the public one read only', () => {
      renderStep(left, right, {
        leftReadOnly: false,
        rightReadOnly: true,
        leftHeaderSave: { isDirty: true, isSaving: false, onSave: vi.fn() },
      });
      const leftPane = within(screen.getByTestId('left'));
      const rightPane = within(screen.getByTestId('right'));
      leftPane
        .getAllByTestId('diff-field')
        .forEach(field => expect(field).toHaveAttribute('data-editable', 'true'));
      rightPane
        .getAllByTestId('diff-field')
        .forEach(field => expect(field).toHaveAttribute('data-editable', 'false'));
      expect(within(screen.getByTestId('left-header')).getByRole('button', { name: 'Save' })).toBeEnabled();
      expect(within(screen.getByTestId('right-header')).queryByRole('button', { name: 'Save' })).toBeNull();
    });

    it('shows both sides and lets neither be edited or saved without edit rights', () => {
      renderStep(left, right, { leftReadOnly: true, rightReadOnly: true });
      const fields = screen.getAllByTestId('diff-field');
      expect(fields.length).toBeGreaterThan(0);
      fields.forEach(field => expect(field).toHaveAttribute('data-editable', 'false'));
      expect(screen.queryByRole('button', { name: /^Save/ })).not.toBeInTheDocument();
    });

    it('still shows the text to copy from either side', () => {
      renderStep(left, right, { leftReadOnly: true, rightReadOnly: true });
      expect(screen.getByTestId('left')).toHaveTextContent('mine');
      expect(screen.getByTestId('right')).toHaveTextContent('theirs');
    });

    it('keeps both sides editable otherwise', () => {
      renderStep(left, right);
      screen
        .getAllByTestId('diff-field')
        .forEach(field => expect(field).toHaveAttribute('data-editable', 'true'));
    });
  });
});
