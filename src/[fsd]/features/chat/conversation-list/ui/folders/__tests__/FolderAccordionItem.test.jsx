// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('@/ComponentsLib/ListInfiniteMoreLoader', () => ({ default: () => null }));

const { default: FolderAccordionItem } = await import('../FolderAccordionItem');

const theme = createTheme(getDesignTokens('dark'));

// `A` was just updated (a local ISO time), `B` and `C` come from the server without a zone
const FOLDER = {
  total: 3,
  conversations: [
    { id: 'A', updated_at: '2026-12-24T15:00:00.000Z' },
    { id: 'B', updated_at: '2026-12-24T14:00:00' },
    { id: 'C', updated_at: '2026-12-24T11:00:00' },
  ],
};

const renderedOrder = () => screen.getAllByTestId(/^row-/).map(row => row.dataset.testid.slice(4));

const renderItem = props =>
  render(
    <ThemeProvider theme={theme}>
      <FolderAccordionItem
        folder={FOLDER}
        renderConversationItem={chat => (
          <div
            key={chat.id}
            data-testid={`row-${chat.id}`}
          />
        )}
        {...props}
      />
    </ThemeProvider>,
  );

describe('FolderAccordionItem', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('keeps the given order when asked to, whatever the time zone reads from the dates', () => {
    renderItem({ keepOrder: true });

    expect(renderedOrder()).toEqual(['A', 'B', 'C']);
  });

  it('sorts by the update time otherwise', () => {
    renderItem({
      folder: {
        ...FOLDER,
        conversations: [
          { id: 'C', updated_at: '2026-12-24T11:00:00.000Z' },
          { id: 'A', updated_at: '2026-12-24T15:00:00.000Z' },
          { id: 'B', updated_at: '2026-12-24T14:00:00.000Z' },
        ],
      },
    });

    expect(renderedOrder()).toEqual(['A', 'B', 'C']);
  });

  it('shows the empty state for a folder without chats', () => {
    renderItem({ folder: { total: 0, conversations: [] } });

    expect(screen.getByTestId('chat-folder-empty-state')).toBeInTheDocument();
  });
});
