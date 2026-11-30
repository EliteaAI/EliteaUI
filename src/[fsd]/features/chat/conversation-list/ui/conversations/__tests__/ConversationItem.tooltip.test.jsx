// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import ConversationItem from '../ConversationItem';

const overflow = vi.hoisted(() => ({ isOverflowing: false }));

vi.mock('react-redux', () => ({ useSelector: selector => selector({ user: { id: 1 } }) }));
vi.mock('@/[fsd]/features/chat/conversation-list/lib/hooks', () => ({ useCopyChatLink: () => vi.fn() }));
vi.mock('@/[fsd]/features/chat/conversation-list/ui', () => ({
  ConversationRunIndicator: () => null,
  DraggableConversationItem: props => props.children,
}));
vi.mock('@/[fsd]/features/chat/lib/hooks', async () => ({
  ...(await vi.importActual('@/[fsd]/features/chat/lib/hooks/useChatRights.hooks')),
  useConversationRunStatus: () => ({ isRunning: false, unread: null }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 406,
  useDeleteConfirmationDisabled: () => false,
  useTextOverflow: () => ({ textRef: { current: null }, isOverflowing: overflow.isOverflowing }),
}));
vi.mock('@/hooks/useCheckPermission', () => ({ default: () => ({ checkPermission: () => true }) }));

const theme = createTheme(getDesignTokens('dark'));
const LONG_NAME = 'Who you and your communication style should be in this long chat';

const renderItem = (conversation = {}) =>
  render(
    <MemoryRouter>
      <ThemeProvider theme={theme}>
        <ConversationItem
          conversation={{ id: 5, name: LONG_NAME, is_private: true, author_id: 1, ...conversation }}
          onSelectConversation={vi.fn()}
        />
      </ThemeProvider>
    </MemoryRouter>,
  );

const hoverName = async text => {
  vi.useFakeTimers();
  fireEvent.mouseOver(screen.getByText(text));
  await act(async () => vi.advanceTimersByTime(500));
  vi.useRealTimers();
};

describe('ConversationItem name tooltip', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    overflow.isOverflowing = false;
  });
  afterEach(() => cleanup());

  it('shows the full name on hover when the name is truncated', async () => {
    overflow.isOverflowing = true;
    renderItem();

    await hoverName(LONG_NAME);

    expect(screen.getByRole('tooltip')).toHaveTextContent(LONG_NAME);
  });

  it('shows no tooltip when the name fits', async () => {
    renderItem({ name: 'Short' });

    await hoverName('Short');

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('shows the first message in the tooltip of an unnamed chat', async () => {
    overflow.isOverflowing = true;
    renderItem({ name: '', chat_history: [{ content: LONG_NAME }] });

    await hoverName(LONG_NAME);

    expect(screen.getByRole('tooltip')).toHaveTextContent(LONG_NAME);
  });
});
