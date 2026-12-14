// @vitest-environment jsdom
import { createRef, useState } from 'react';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import MessageMentionInput from '../MessageMentionInput';

const state = vi.hoisted(() => ({
  members: [],
  everyoneIds: [1, 2, 3],
  fetching: false,
  toastError: vi.fn(),
}));
vi.mock('@/[fsd]/features/chat/participants/lib/hooks', () => ({
  useWholeTeamMentionMembers: () => state.members,
}));
vi.mock('@/[fsd]/features/chat/lib/hooks/useEveryoneMentionIds.hooks', () => ({
  useEveryoneMentionIds: () => ({
    everyoneMemberIds: state.everyoneIds,
    isFetchingEveryoneIds: state.fetching,
    canSendToEveryone: () => true,
  }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useToast: () => ({ toastError: state.toastError }) }));
vi.mock('@/components/UserAvatar', () => ({ default: () => null }));

const participant = (id, name) => ({
  id: `participant-${id}`,
  entity_name: 'user',
  entity_meta: { id },
  meta: { user_name: name },
});
const sam = participant(2, 'Sam');
const mariam = participant(3, 'Mariam Hakobyan');
const theme = createTheme({ palette: darkPalette });

const Fixture = ({ inputRef }) => {
  const [value, setValue] = useState('');
  return (
    <ThemeProvider theme={theme}>
      <MessageMentionInput
        ref={inputRef}
        value={value}
        onChange={setValue}
        mentionContext={{ projectId: 1, userId: 1, isWholeTeamChat: true, participants: [sam] }}
      />
    </ThemeProvider>
  );
};

describe('message edit mentions', () => {
  afterEach(() => {
    cleanup();
    state.members = [];
    state.fetching = false;
    state.toastError.mockClear();
  });

  it('does not mention a participant whose name is only a substring', () => {
    const ref = createRef();
    render(<Fixture inputRef={ref} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Here is a sample report' } });
    expect(ref.current.getMentionedUserIds()).toEqual([]);
  });

  it('keeps a selected whole-team member after search results change', () => {
    state.members = [mariam];
    const ref = createRef();
    const { rerender } = render(<Fixture inputRef={ref} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '@Mari' } });
    fireEvent.click(screen.getByTestId('chat-user-mention-item-participant-3'));
    state.members = [];
    rerender(<Fixture inputRef={ref} />);
    expect(ref.current.getMentionedUserIds()).toEqual([3]);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'No mention' } });
    expect(ref.current.getMentionedUserIds()).toEqual([]);
  });

  it('uses project member ids for everyone and waits while they load', () => {
    const ref = createRef();
    const { rerender } = render(<Fixture inputRef={ref} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '@Everyone ' } });
    expect(ref.current.getMentionedUserIds()).toEqual([2, 3]);
    state.fetching = true;
    rerender(<Fixture inputRef={ref} />);
    expect(ref.current.getMentionedUserIds()).toBeNull();
    expect(state.toastError).toHaveBeenCalledWith('Project members are still loading. Please try again.');
  });
});
