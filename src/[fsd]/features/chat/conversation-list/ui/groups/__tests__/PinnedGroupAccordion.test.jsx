// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/components/DotMenu.jsx', () => ({ default: () => null }));

const { default: PinnedGroupAccordion } = await import('../PinnedGroupAccordion');

const theme = createTheme(getDesignTokens('dark'));

const renderGroup = (expanded, onToggle = vi.fn()) =>
  render(
    <ThemeProvider theme={theme}>
      <PinnedGroupAccordion
        expanded={expanded}
        onToggle={onToggle}
      >
        <div data-testid="pinned-content">Roadmap Q1</div>
      </PinnedGroupAccordion>
    </ThemeProvider>,
  );

describe('PinnedGroupAccordion', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('shows the Pinned header with its items when open', () => {
    renderGroup(true);

    const header = screen.getByRole('button', { name: /Pinned/ });
    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('pinned-content')).toBeVisible();
    expect(screen.getByTestId('chat-conversation-group-header-pinned')).toContainElement(header);
  });

  it('marks the header folded when closed', () => {
    renderGroup(false);

    expect(screen.getByRole('button', { name: /Pinned/ })).toHaveAttribute('aria-expanded', 'false');
  });

  it('toggles on click', () => {
    const onToggle = vi.fn();
    renderGroup(true, onToggle);

    fireEvent.click(screen.getByRole('button', { name: /Pinned/ }));

    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
