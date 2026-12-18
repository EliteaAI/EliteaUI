// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import { EDIT_ENTITY_LAYOUTS, EDIT_ENTITY_MODES } from '../../lib/constants/editEntityLayout.constants';
import { EditEntityLayoutContext } from '../../lib/context/EditEntityLayoutContext';
import GeneralStep from '../GeneralStep';

vi.mock('@/[fsd]/shared/ui', () => ({
  Text: {
    CharacterCounter: ({ value, maxLength }) => (
      <span data-testid="counter">{`${value.length}/${maxLength}`}</span>
    ),
  },
}));
vi.mock('@/common/constants', () => ({ MAX_DESCRIPTION_LENGTH: 20, MAX_NAME_LENGTH: 10 }));
vi.mock('../EditEntityComparisonLayout', () => ({
  default: ({ currentContent, suggestedContent }) => (
    <div>
      <div data-testid="current-side">{currentContent}</div>
      <div data-testid="suggested-side">{suggestedContent}</div>
    </div>
  ),
}));
vi.mock('../ApplyChangesToggle', () => ({
  default: ({ checked, hidden, onChange }) =>
    hidden ? null : (
      <input
        type="checkbox"
        data-testid="toggle"
        checked={checked}
        onChange={onChange}
      />
    ),
}));
vi.mock('../TextDiffHighlight', () => ({
  default: ({ original, modified, mode, onChange }) => (
    <button
      data-testid={`diff-${mode}`}
      data-original={original}
      data-modified={modified}
      onClick={() => onChange?.('x'.repeat(40))}
    />
  ),
}));

const theme = createTheme({
  palette: {
    background: { surface: { interactive: { default: '#fff' } } },
    border: { lines: '#ccc', hover: '#999' },
  },
});

const onDraftChange = vi.fn();
const onToggleField = vi.fn();

const renderStep = ({
  layout,
  mode,
  current = {},
  draft = {},
  flags = { name: true, description: false },
  ...rest
} = {}) =>
  render(
    <ThemeProvider theme={theme}>
      <EditEntityLayoutContext.Provider
        value={{
          layout: layout ?? EDIT_ENTITY_LAYOUTS.comparison,
          mode: mode ?? EDIT_ENTITY_MODES.edit,
          currentLabel: 'CURRENT',
          suggestedLabel: 'SUGGESTED',
        }}
      >
        <GeneralStep
          currentData={current}
          draftData={draft}
          onDraftChange={onDraftChange}
          fieldApplyFlags={flags}
          onToggleField={onToggleField}
          {...rest}
        />
      </EditEntityLayoutContext.Provider>
    </ThemeProvider>,
  );

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('GeneralStep', () => {
  it('compares the current name and description with the suggested ones', () => {
    renderStep({
      current: { name: 'Old', description: 'Old text' },
      draft: { name: 'New', description: 'New text' },
    });

    const original = within(screen.getByTestId('current-side')).getAllByTestId('diff-original');
    const modified = within(screen.getByTestId('suggested-side')).getAllByTestId('diff-modified');

    expect(original.map(el => [el.dataset.original, el.dataset.modified])).toEqual([
      ['Old', 'New'],
      ['Old text', 'New text'],
    ]);
    expect(modified.map(el => [el.dataset.original, el.dataset.modified])).toEqual([
      ['Old', 'New'],
      ['Old text', 'New text'],
    ]);
  });

  it('shows "No description" for an empty current description, and "Not filled" while building', () => {
    renderStep({ draft: { name: 'New', description: 'New text' } });
    expect(screen.getByText('No description')).toBeInTheDocument();

    cleanup();
    renderStep({ mode: EDIT_ENTITY_MODES.build, draft: { name: 'New', description: 'New text' } });
    expect(screen.getByText('Not filled')).toBeInTheDocument();
  });

  it('shows the suggestion without highlights in the one-column window', () => {
    renderStep({
      layout: EDIT_ENTITY_LAYOUTS.single,
      current: { name: 'Old' },
      draft: { name: 'New', description: 'New text' },
    });

    const modified = within(screen.getByTestId('suggested-side')).getAllByTestId('diff-modified');

    expect(modified.map(el => el.dataset.original)).toEqual(['New', 'New text']);
  });

  it('cuts an edited name and description to their limits', () => {
    renderStep({ draft: { name: 'New', description: 'New text' } });

    const [nameField, descriptionField] = within(screen.getByTestId('suggested-side')).getAllByTestId(
      'diff-modified',
    );
    fireEvent.click(nameField);
    fireEvent.click(descriptionField);

    expect(onDraftChange).toHaveBeenNthCalledWith(1, { name: 'x'.repeat(10), description: 'New text' });
    expect(onDraftChange).toHaveBeenNthCalledWith(2, { name: 'New', description: 'x'.repeat(20) });
  });

  it('takes the name limit from the caller', () => {
    renderStep({ draft: { name: 'New' }, nameMaxLength: 4 });

    fireEvent.click(within(screen.getByTestId('suggested-side')).getAllByTestId('diff-modified')[0]);

    expect(onDraftChange).toHaveBeenCalledWith({ name: 'xxxx' });
  });

  it('toggles the field that was clicked', () => {
    renderStep({
      current: { name: 'Old', description: 'Old text' },
      draft: { name: 'New', description: 'New text' },
    });

    const [nameToggle, descriptionToggle] = screen.getAllByTestId('toggle');
    expect(nameToggle).toBeChecked();
    expect(descriptionToggle).not.toBeChecked();

    fireEvent.click(nameToggle);
    fireEvent.click(descriptionToggle);

    expect(onToggleField).toHaveBeenNthCalledWith(1, 'name');
    expect(onToggleField).toHaveBeenNthCalledWith(2, 'description');
  });

  it('hides the toggle of a field the user left empty while building', () => {
    renderStep({
      mode: EDIT_ENTITY_MODES.build,
      current: { name: 'Typed name', description: '' },
      draft: { name: 'New', description: 'New text' },
    });

    expect(screen.getAllByTestId('toggle')).toHaveLength(1);
  });

  it('counts the characters of a filled suggestion only', () => {
    renderStep({ draft: { name: 'New', description: '' } });

    expect(screen.getAllByTestId('counter').map(el => el.textContent)).toEqual(['3/10']);
  });
});
