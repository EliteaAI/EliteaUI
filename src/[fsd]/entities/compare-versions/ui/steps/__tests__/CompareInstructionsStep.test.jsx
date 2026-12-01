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

const { default: CompareInstructionsStep } = await import('../CompareInstructionsStep');

const theme = createTheme({ palette: darkPalette });

const renderStep = extraProps =>
  render(
    <ThemeProvider theme={theme}>
      <CompareInstructionsStep
        leftVersion={{ name: 'mine' }}
        rightVersion={{ name: 'public' }}
        leftData={{ instructions: 'my text' }}
        rightData={{ instructions: 'their text' }}
        leftEdits={{}}
        rightEdits={{}}
        onLeftEdit={vi.fn()}
        onRightEdit={vi.fn()}
        {...extraProps}
      />
    </ThemeProvider>,
  );

describe('CompareInstructionsStep', () => {
  afterEach(() => cleanup());

  it('lets both versions be edited', () => {
    renderStep();
    screen
      .getAllByTestId('diff-field')
      .forEach(field => expect(field).toHaveAttribute('data-editable', 'true'));
  });

  describe('with one Save in each version header', () => {
    const headerSave = overrides => ({ isDirty: true, isSaving: false, onSave: vi.fn(), ...overrides });

    it('has no Save under the fields', () => {
      renderStep({ leftHeaderSave: headerSave(), rightHeaderSave: headerSave() });
      expect(within(screen.getByTestId('left')).queryByRole('button')).not.toBeInTheDocument();
      expect(within(screen.getByTestId('right')).queryByRole('button')).not.toBeInTheDocument();
    });

    it('saves a version from its own header', () => {
      const left = headerSave();
      const right = headerSave();
      renderStep({ leftHeaderSave: left, rightHeaderSave: right });
      fireEvent.click(within(screen.getByTestId('right-header')).getByRole('button', { name: 'Save' }));
      expect(right.onSave).toHaveBeenCalledTimes(1);
      expect(left.onSave).not.toHaveBeenCalled();
    });

    it('stays disabled until that version has an edit, and while it saves', () => {
      renderStep({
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
    it('keeps your version editable, with its header Save, and the public one read only', () => {
      renderStep({
        leftReadOnly: false,
        rightReadOnly: true,
        leftHeaderSave: { isDirty: true, isSaving: false, onSave: vi.fn() },
      });
      const [leftField, rightField] = screen.getAllByTestId('diff-field');
      expect(leftField).toHaveAttribute('data-editable', 'true');
      expect(rightField).toHaveAttribute('data-editable', 'false');
      expect(within(screen.getByTestId('left-header')).getByRole('button', { name: 'Save' })).toBeEnabled();
      expect(within(screen.getByTestId('right-header')).queryByRole('button', { name: 'Save' })).toBeNull();
    });

    it('lets neither side be edited or saved for a user without edit rights', () => {
      renderStep({ leftReadOnly: true, rightReadOnly: true });
      const fields = screen.getAllByTestId('diff-field');
      expect(fields).toHaveLength(2);
      fields.forEach(field => expect(field).toHaveAttribute('data-editable', 'false'));
      expect(screen.queryByRole('button', { name: /^Save/ })).not.toBeInTheDocument();
    });

    it('still shows the instructions of both sides', () => {
      renderStep({ leftReadOnly: true, rightReadOnly: true });
      expect(screen.getByTestId('left')).toHaveTextContent('my text');
      expect(screen.getByTestId('right')).toHaveTextContent('their text');
    });
  });
});
