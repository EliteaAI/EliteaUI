// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/components/DotMenu.jsx', () => ({ default: () => null }));
vi.mock('@/ComponentsLib/ListInfiniteMoreLoader', () => ({ default: () => null }));

const { default: DateGroupAccordion } = await import('../DateGroupAccordion');

const theme = createTheme(getDesignTokens('dark'));
const GROUP = { name: 'today', total: 1, conversations: [{ id: 1, name: 'Release notes' }] };

const renderGroup = props =>
  render(
    <ThemeProvider theme={theme}>
      <DateGroupAccordion
        group={GROUP}
        expanded
        onToggle={vi.fn()}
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

describe('DateGroupAccordion', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('shows the display name of the group with its chats, under the group test id', () => {
    renderGroup();

    expect(screen.getByRole('button', { name: /Today/ })).toBeInTheDocument();
    expect(screen.getByTestId('chat-conversation-group-header-today')).toContainElement(
      screen.getByTestId('row-1'),
    );
    expect(screen.getByTestId('chat-group-arrow')).toBeInTheDocument();
    expect(screen.queryByTestId('chat-folder-icon')).not.toBeInTheDocument();
  });

  it('reports the group name when it is toggled', () => {
    const onToggle = vi.fn();
    renderGroup({ onToggle });

    fireEvent.click(screen.getByRole('button', { name: /Today/ }));

    expect(onToggle).toHaveBeenCalledExactlyOnceWith('today');
  });
});
