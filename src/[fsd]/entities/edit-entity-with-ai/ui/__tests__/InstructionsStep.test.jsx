// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import { EDIT_ENTITY_LAYOUTS, EDIT_ENTITY_MODES } from '../../lib/constants/editEntityLayout.constants';
import { EditEntityLayoutContext } from '../../lib/context/EditEntityLayoutContext';
import InstructionsStep from '../InstructionsStep';

vi.mock('@/[fsd]/shared/ui', () => ({
  Text: {
    CharacterCounter: ({ value, maxLength }) => (
      <span data-testid="counter">{`${value.length}/${maxLength}`}</span>
    ),
  },
}));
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
      onClick={() => onChange?.('edited')}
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

const renderStep = ({ layout, mode, current = {}, draft = {}, maxLength } = {}) =>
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
        <InstructionsStep
          currentData={current}
          draftData={draft}
          onDraftChange={onDraftChange}
          fieldApplyFlags={{ instructions: true }}
          onToggleField={onToggleField}
          maxLength={maxLength}
        />
      </EditEntityLayoutContext.Provider>
    </ThemeProvider>,
  );

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('InstructionsStep', () => {
  it('compares the current instructions with the suggested ones', () => {
    renderStep({ current: { version_details: { instructions: 'Old' } }, draft: { instructions: 'New' } });

    expect(screen.getByTestId('diff-original').dataset).toMatchObject({ original: 'Old', modified: 'New' });
    expect(screen.getByTestId('diff-modified').dataset).toMatchObject({ original: 'Old', modified: 'New' });
  });

  it('says there are no instructions, or that nothing was filled while building', () => {
    renderStep({ draft: { instructions: 'New' } });
    expect(screen.getByText('No instructions')).toBeInTheDocument();

    cleanup();
    renderStep({ mode: EDIT_ENTITY_MODES.build, draft: { instructions: 'New' } });
    expect(screen.getByText('Not filled')).toBeInTheDocument();
  });

  it('shows the suggestion without highlights in the one-column window', () => {
    renderStep({
      layout: EDIT_ENTITY_LAYOUTS.single,
      current: { version_details: { instructions: 'Old' } },
      draft: { instructions: 'New' },
    });

    expect(screen.getByTestId('diff-modified').dataset.original).toBe('New');
  });

  it('writes an edit back to the draft and toggles the field', () => {
    renderStep({
      current: { version_details: { instructions: 'Old' } },
      draft: { instructions: 'New', name: 'n' },
    });

    fireEvent.click(screen.getByTestId('diff-modified'));
    fireEvent.click(screen.getByTestId('toggle'));

    expect(onDraftChange).toHaveBeenCalledWith({ instructions: 'edited', name: 'n' });
    expect(onToggleField).toHaveBeenCalledWith('instructions');
  });

  it('hides the toggle while building when the user left the instructions empty', () => {
    renderStep({ mode: EDIT_ENTITY_MODES.build, draft: { instructions: 'New' } });

    expect(screen.queryByTestId('toggle')).not.toBeInTheDocument();
  });

  it('shows a character counter only when there is a limit', () => {
    renderStep({ draft: { instructions: 'New' } });
    expect(screen.queryByTestId('counter')).not.toBeInTheDocument();

    cleanup();
    renderStep({ draft: { instructions: 'New' }, maxLength: 100 });
    expect(screen.getByTestId('counter')).toHaveTextContent('3/100');
  });
});
