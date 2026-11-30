// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useWholeTeamMentionMembers } from '../useWholeTeamMentionMembers.hooks';

const userList = vi.hoisted(() => vi.fn());

vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useUserList: args => userList(args),
  useDebounceValue: value => value,
}));

const renderMembers = props => renderHook(() => useWholeTeamMentionMembers(props)).result.current;

describe('useWholeTeamMentionMembers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userList.mockReturnValue({ data: { rows: [{ id: 5, name: 'Ann' }], total: 1 } });
  });

  it('lists the project members as participants of a whole-team chat', () => {
    expect(renderMembers({ isWholeTeamChat: true, isOpen: true, atQuery: '@' })).toEqual([
      { id: 'member-5', entity_name: 'user', entity_meta: { id: 5 }, meta: { user_name: 'Ann' } },
    ]);
    expect(userList).toHaveBeenCalledWith(expect.objectContaining({ query: '', forceSkip: false }));
  });

  it('asks the server for the text typed after "@"', () => {
    renderMembers({ isWholeTeamChat: true, isOpen: true, atQuery: '@ann ' });
    expect(userList).toHaveBeenCalledWith(expect.objectContaining({ query: 'ann' }));
  });

  it.each([
    ['the chat is not shared with the whole team', { isWholeTeamChat: false, isOpen: true }],
    ['the "@" list is closed', { isWholeTeamChat: true, isOpen: false }],
  ])('does not ask for the members when %s', (_, props) => {
    userList.mockReturnValue({ data: undefined });
    expect(renderMembers({ ...props, atQuery: '' })).toEqual([]);
    expect(userList).toHaveBeenCalledWith(expect.objectContaining({ forceSkip: true }));
  });
});
