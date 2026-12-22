// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import QualityNeedsChips from '../QualityNeedsChips';

const ITEMS = [
  { id: 'failed', label: 'Score below 50' },
  { id: 'oauth', label: 'Needs an OAuth sign-in' },
];

const renderChips = props =>
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <QualityNeedsChips
        items={ITEMS}
        testId="needs"
        {...props}
      />
    </ThemeProvider>,
  );

describe('QualityNeedsChips', () => {
  afterEach(() => cleanup());

  it('shows nothing without chips', () => {
    renderChips({ items: [] });
    expect(screen.queryByTestId('needs')).not.toBeInTheDocument();
  });

  it('picks a chip, and drops the picked one on a second click', () => {
    const onToggle = vi.fn();
    const { unmount } = renderChips({ onToggle, selected: undefined });
    fireEvent.click(screen.getByTestId('needs-chip-oauth'));
    expect(onToggle).toHaveBeenLastCalledWith('oauth');
    unmount();
    renderChips({ onToggle, selected: 'oauth' });
    expect(screen.getByTestId('needs-chip-oauth')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('needs-chip-oauth'));
    expect(onToggle).toHaveBeenLastCalledWith(null);
  });
});
