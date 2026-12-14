// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, fireEvent, render } from '@testing-library/react';

import UserMentionList from '../UserMentionList';

vi.mock('@mui/material', () => ({
  Box: ({ children, ...props }) => <div {...props}>{children}</div>,
  ClickAwayListener: ({ children }) => children,
  Typography: ({ children, ...props }) => <span {...props}>{children}</span>,
}));

vi.mock('@/[fsd]/features/chat/ui/user-mention-list/UserMentionItem', () => ({
  default: ({ user }) => <div>{user.name}</div>,
}));

describe('UserMentionList', () => {
  afterEach(() => cleanup());

  it('preserves the active user when equivalent user props are recreated', () => {
    const users = [
      { id: 1, name: 'Alex' },
      { id: 2, name: 'Sam' },
    ];
    const onSelectUser = vi.fn();
    const renderList = list => (
      <UserMentionList
        users={list}
        query="@"
        onSelectUser={onSelectUser}
        onClose={vi.fn()}
      />
    );
    const { rerender } = render(renderList(users));

    fireEvent.keyDown(document, { key: 'ArrowDown' });
    rerender(renderList(users.map(user => ({ ...user }))));
    fireEvent.keyDown(document, { key: 'Enter' });

    expect(onSelectUser).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
  });
});
