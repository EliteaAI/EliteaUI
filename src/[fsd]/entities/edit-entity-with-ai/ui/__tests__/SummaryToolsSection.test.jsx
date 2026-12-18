// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import SummaryToolsSection from '../SummaryToolsSection';

vi.mock('../ToolItemCard', () => ({
  default: ({ item }) => <div data-testid="plain-card">{item.name}</div>,
}));

const theme = createTheme(getDesignTokens('dark'));
const items = [
  { id: 1, name: 'First', entityType: 'toolkit' },
  { id: 2, name: 'Second', entityType: 'agent' },
];

const renderSection = props =>
  render(
    <ThemeProvider theme={theme}>
      <SummaryToolsSection
        items={items}
        {...props}
      />
    </ThemeProvider>,
  );

describe('SummaryToolsSection', () => {
  afterEach(() => cleanup());

  it('lists every item in one list under one heading', () => {
    renderSection();

    expect(screen.getAllByText('Tools & Skills:')).toHaveLength(1);
    expect(screen.getAllByTestId('plain-card').map(card => card.textContent)).toEqual(['First', 'Second']);
  });

  it('draws the items with renderItem when the host gives one', () => {
    renderSection({ renderItem: item => <div data-testid="custom-card">{item.name}</div> });

    expect(screen.queryByTestId('plain-card')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('custom-card')).toHaveLength(2);
  });

  it('keeps each item in a block that is not shrunk, so a warning under a card is not cut off', () => {
    renderSection();

    const entry = screen.getAllByTestId('plain-card')[0].parentElement;
    expect(getComputedStyle(entry).flexShrink).toBe('0');
  });

  it('shows the empty text, or nothing without one', () => {
    renderSection({ items: [], emptyText: 'Nothing attached' });
    expect(screen.getByText('Nothing attached')).toBeInTheDocument();

    cleanup();
    const { container } = renderSection({ items: [] });
    expect(container).toBeEmptyDOMElement();
  });
});
