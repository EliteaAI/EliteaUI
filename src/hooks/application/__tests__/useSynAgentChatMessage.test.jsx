// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { ROLES } from '@/common/constants';
import { act, renderHook } from '@testing-library/react';

import useSynAgentChatMessage from '../useSynAgentChatMessage';

const userItem = { uuid: 'text-1', item_type: 'text_message', item_details: { content: '[redacted]' } };

const setup = conversation => {
  let state = conversation;
  const setActiveConversation = vi.fn(update => {
    state = update(state);
  });
  const { result } = renderHook(() => useSynAgentChatMessage({ setActiveConversation }));
  const sync = async group => {
    await act(async () => result.current.onRemoteChatMessageSync(group));
    return state;
  };
  return { sync };
};

describe('test chat message synchronization', () => {
  it('updates an edited user message without changing its role or author when no user participant is loaded', async () => {
    const user = {
      id: 'question-1',
      role: ROLES.User,
      name: 'Author',
      user_id: 4,
      participant_id: 20,
      content: 'old text',
      message_items: [],
    };
    const { sync } = setup({ participants: [], chat_history: [user] });
    const state = await sync({
      id: 101,
      uuid: 'question-1',
      is_streaming: false,
      message_items: [userItem],
      meta: { input_guardrail: { action: 'redact' } },
    });

    expect(state.chat_history[0]).toMatchObject({
      id: 'question-1',
      role: ROLES.User,
      name: 'Author',
      user_id: 4,
      participant_id: 20,
      content: '[redacted]',
      message_items: [userItem],
      inputGuardrail: { action: 'redact' },
    });
  });

  it('clears a stale guardrail notice when the saved edit is clean', async () => {
    const user = {
      id: 'question-1',
      role: ROLES.User,
      inputGuardrail: { action: 'redact' },
      message_items: [],
    };
    const { sync } = setup({ participants: [], chat_history: [user] });
    const state = await sync({
      uuid: 'question-1',
      is_streaming: false,
      message_items: [{ ...userItem, item_details: { content: 'clean' } }],
      meta: {},
    });

    expect(state.chat_history[0]).toMatchObject({ role: ROLES.User, content: 'clean' });
    expect(state.chat_history[0].inputGuardrail).toBeUndefined();
  });

  it('preserves answer tool actions and updates the related question item uuid', async () => {
    const question = { id: 'question-1', role: ROLES.User, message_items: [{ ...userItem, uuid: 'old' }] };
    const answer = {
      id: 'answer-1',
      role: ROLES.Assistant,
      question_id: 'question-1',
      toolActions: [{ id: 1 }],
    };
    const { sync } = setup({ participants: [], chat_history: [question, answer] });
    const state = await sync({
      id: 102,
      uuid: 'answer-1',
      author_participant_id: 20,
      reply_to_id: 101,
      reply_to_first_message_item_uuid: 'new',
      is_streaming: false,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
      message_items: [],
      meta: {},
    });

    expect(state.chat_history[0].message_items[0].uuid).toBe('new');
    expect(state.chat_history[1]).toMatchObject({
      role: ROLES.Assistant,
      question_id: 'question-1',
      toolActions: [{ id: 1 }],
    });
  });
});
