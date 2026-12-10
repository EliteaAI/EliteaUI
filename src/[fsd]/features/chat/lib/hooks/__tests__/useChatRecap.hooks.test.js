// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useChatRecap } from '../useChatRecap.hooks';

let socketHandler;
vi.mock('@/[fsd]/features/auth/lib/hooks', () => ({
  useSocket: (_event, handler) => {
    socketHandler = handler;
  },
}));

const OLD = { text: 'old recap', updated_at: '2026-12-10T10:00:00+00:00' };
const NEW = { text: 'new recap', updated_at: '2026-12-10T10:05:00+00:00' };

describe('useChatRecap', () => {
  it('keeps a newer live recap when a refetch brings older stored meta', () => {
    const { result, rerender } = renderHook(props => useChatRecap(props), {
      initialProps: { conversationUuid: 'c1', storedRecap: OLD },
    });
    act(() => socketHandler({ conversation_id: 'c1', recap: NEW }));
    expect(result.current).toEqual(NEW);

    // Refetch returns a fresh object with the same, older recap
    rerender({ conversationUuid: 'c1', storedRecap: { ...OLD } });
    expect(result.current).toEqual(NEW);
  });

  it('takes a newer stored recap and ignores events for other chats', () => {
    const { result, rerender } = renderHook(props => useChatRecap(props), {
      initialProps: { conversationUuid: 'c1', storedRecap: OLD },
    });
    act(() => socketHandler({ conversation_id: 'other', recap: NEW }));
    expect(result.current).toEqual(OLD);

    rerender({ conversationUuid: 'c1', storedRecap: NEW });
    expect(result.current).toEqual(NEW);
  });

  it('shows the stored recap of the chat it switches to', () => {
    const { result, rerender } = renderHook(props => useChatRecap(props), {
      initialProps: { conversationUuid: 'c1', storedRecap: NEW },
    });
    rerender({ conversationUuid: 'c2', storedRecap: OLD });
    expect(result.current).toEqual(OLD);
  });
});
