// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import { EDIT_ENTITY_LAYOUTS, EDIT_ENTITY_MODES } from '../../lib/constants/editEntityLayout.constants';
import { EditEntityLayoutContext } from '../../lib/context/EditEntityLayoutContext';
import ApplyChangesToggle from '../ApplyChangesToggle';
import EditEntityComparisonLayout from '../EditEntityComparisonLayout';

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

const theme = createTheme({ palette: { border: { lines: '#ccc' } } });

const renderWithLayout = (ui, value) =>
  render(
    <ThemeProvider theme={theme}>
      {value ? <EditEntityLayoutContext.Provider value={value}>{ui}</EditEntityLayoutContext.Provider> : ui}
    </ThemeProvider>,
  );

const buildValue = (overrides = {}) => ({
  layout: EDIT_ENTITY_LAYOUTS.comparison,
  mode: EDIT_ENTITY_MODES.edit,
  currentLabel: 'CURRENT',
  suggestedLabel: 'SUGGESTED',
  ...overrides,
});

const columns = (
  <EditEntityComparisonLayout
    currentContent={<span>left column</span>}
    suggestedContent={<span>right column</span>}
    bottomContent={<span>bottom area</span>}
  />
);

describe('EditEntityComparisonLayout', () => {
  it('shows CURRENT and SUGGESTED columns without a provider', () => {
    renderWithLayout(columns);

    expect(screen.getByText('CURRENT')).toBeInTheDocument();
    expect(screen.getByText('SUGGESTED')).toBeInTheDocument();
    expect(screen.getByText('left column')).toBeInTheDocument();
    expect(screen.getByText('right column')).toBeInTheDocument();
  });

  it('uses the labels of the build mode', () => {
    renderWithLayout(columns, buildValue({ mode: EDIT_ENTITY_MODES.build, currentLabel: 'YOUR INPUT' }));

    expect(screen.getByText('YOUR INPUT')).toBeInTheDocument();
    expect(screen.queryByText('CURRENT')).not.toBeInTheDocument();
  });

  it('lets a caller label override the provided one', () => {
    renderWithLayout(
      <EditEntityComparisonLayout
        currentLabel="BEFORE"
        currentContent={<span>left column</span>}
        suggestedContent={<span>right column</span>}
      />,
      buildValue(),
    );

    expect(screen.getByText('BEFORE')).toBeInTheDocument();
  });

  it('lets each column scroll on its own when independentScroll is set', () => {
    renderWithLayout(
      <EditEntityComparisonLayout
        independentScroll
        currentContent={<span>left column</span>}
        suggestedContent={<span>right column</span>}
        bottomContent={<span>bottom area</span>}
      />,
    );

    const leftColumn = screen.getByText('left column').parentElement;
    const rightColumn = screen.getByText('right column').parentElement;

    expect(getComputedStyle(leftColumn).overflowY).toBe('auto');
    expect(getComputedStyle(rightColumn).overflowY).toBe('auto');
    // the area around the columns does not scroll, so the headers and bottom area stay in place
    expect(getComputedStyle(leftColumn.parentElement.parentElement).overflowY).not.toBe('auto');
  });

  it('scrolls the columns together by default', () => {
    renderWithLayout(columns);

    const leftColumn = screen.getByText('left column').parentElement;

    expect(getComputedStyle(leftColumn).overflowY).not.toBe('auto');
    expect(getComputedStyle(leftColumn.parentElement.parentElement).overflowY).toBe('auto');
  });

  it('renders only the suggested column and the bottom area in the one-column window', () => {
    renderWithLayout(columns, buildValue({ layout: EDIT_ENTITY_LAYOUTS.single }));

    expect(screen.queryByText('left column')).not.toBeInTheDocument();
    expect(screen.queryByText('CURRENT')).not.toBeInTheDocument();
    expect(screen.getByText('right column')).toBeInTheDocument();
    expect(screen.getByText('bottom area')).toBeInTheDocument();
  });
});

describe('ApplyChangesToggle', () => {
  it('says "Apply changes" when editing', () => {
    renderWithLayout(
      <ApplyChangesToggle
        checked
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByText('Apply changes')).toBeInTheDocument();
  });

  it('says "Use suggested" when building', () => {
    renderWithLayout(
      <ApplyChangesToggle
        checked
        onChange={vi.fn()}
      />,
      buildValue({ mode: EDIT_ENTITY_MODES.build }),
    );

    expect(screen.getByText('Use suggested')).toBeInTheDocument();
  });

  it('renders nothing in the one-column window', () => {
    renderWithLayout(
      <ApplyChangesToggle
        checked
        onChange={vi.fn()}
      />,
      buildValue({ layout: EDIT_ENTITY_LAYOUTS.single, mode: EDIT_ENTITY_MODES.build }),
    );

    expect(screen.queryByText('Use suggested')).not.toBeInTheDocument();
    expect(screen.queryByText('Apply changes')).not.toBeInTheDocument();
  });
});
