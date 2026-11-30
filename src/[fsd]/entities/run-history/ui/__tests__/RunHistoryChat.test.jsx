// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import RunHistoryChat from '../RunHistoryChat';

vi.hoisted(() => {
  const entries = new Map();

  globalThis.localStorage = {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: key => entries.delete(key),
    clear: () => entries.clear(),
  };
});

const { fetchDetails, getTraces, detailsResult, history } = vi.hoisted(() => ({
  fetchDetails: vi.fn(),
  getTraces: vi.fn(() => Promise.resolve({ data: null })),
  detailsResult: { data: undefined, isFetching: false },
  history: { messages: [] },
}));

vi.mock('@/[fsd]/entities/run-history/api', () => ({
  RunHistoryApi: {
    useLazyGetRunHistoryDetailsQuery: () => [fetchDetails, { ...detailsResult, reset: vi.fn() }],
  },
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 7,
  useIsSmallWindow: () => ({ isSmallWindow: false }),
  useCopyChatMessage: () => vi.fn(),
}));
vi.mock('@/api', () => ({ useLazyMessageTracesQuery: () => [getTraces] }));
vi.mock('@/common/convertChatConversationMessages', () => ({
  buildTraceListParams: () => ({}),
  convertConversationToChatHistory: () => history.messages,
}));
vi.mock('@/hooks/useIsSmallWindow', () => ({ default: () => ({ isSmallWindow: false }) }));
vi.mock('@/components/Chat/StyledComponents', async () => ({
  ChatBodyContainer: ({ children }) => <div>{children}</div>,
}));
vi.mock('@/pages/Common', async () => ({ ContentContainer: ({ children }) => <div>{children}</div> }));

const received = [];
const ListStub = props => {
  received.push(props);

  return null;
};

const renderChat = extra =>
  render(
    <RunHistoryChat
      selectedHistoryItem={99}
      ChatMessageListComponent={ListStub}
      {...extra}
    />,
  );

const pausedWith = (hitlInterrupt, extra = {}) => [
  { id: 'msg-1' },
  { id: 'msg-paused', hitlInterrupt, ...extra },
];
const sensitive = { guardrail_type: 'sensitive_tool', decided: false };

beforeEach(() => {
  received.length = 0;
  detailsResult.data = { uuid: 'conv-uuid', message_groups: [] };
  history.messages = pausedWith(sensitive);
});

afterEach(cleanup);

describe('RunHistoryChat', () => {
  it('passes a handler that adds the conversation uuid and the paused message id', () => {
    const onHitlResume = vi.fn();

    renderChat({ onHitlResume });
    const passed = received.at(-1).onHitlResume;

    expect(passed).toBeTypeOf('function');
    passed({ action: 'approve', toolCallId: 't1' });
    expect(onHitlResume).toHaveBeenCalledWith({
      action: 'approve',
      toolCallId: 't1',
      conversationUuid: 'conv-uuid',
      messageId: 'msg-paused',
    });
  });

  it('passes no handler when none is given, so the buttons stay disabled', () => {
    renderChat();

    expect(received.at(-1).onHitlResume).toBeUndefined();
  });

  it('passes the handler for a pending list of sensitive actions', () => {
    history.messages = pausedWith(undefined, { hitlInterrupts: [sensitive, sensitive] });

    renderChat({ onHitlResume: vi.fn() });

    expect(received.at(-1).onHitlResume).toBeTypeOf('function');
  });

  it.each([
    'clarifying_question',
    'credential_form',
    'parallel_sensitive_tools',
    'builder_changeset',
    undefined,
  ])('passes no handler for a card of kind %s', kind => {
    history.messages = pausedWith({ guardrail_type: kind, decided: false });

    renderChat({ onHitlResume: vi.fn() });

    expect(received.at(-1).onHitlResume).toBeUndefined();
  });

  it('passes no handler when one card of a pending list is not a sensitive action', () => {
    history.messages = pausedWith(undefined, {
      hitlInterrupts: [sensitive, { guardrail_type: 'clarifying_question', decided: false }],
    });

    renderChat({ onHitlResume: vi.fn() });

    expect(received.at(-1).onHitlResume).toBeUndefined();
  });

  it('ignores a decided card when it looks at the pending ones', () => {
    history.messages = pausedWith(undefined, {
      hitlInterrupts: [sensitive, { guardrail_type: 'clarifying_question', decided: true }],
    });

    renderChat({ onHitlResume: vi.fn() });

    expect(received.at(-1).onHitlResume).toBeTypeOf('function');
  });

  it('passes no handler when every card is decided, when there is no card and when the chat is empty', () => {
    const decided = { ...sensitive, decided: true };
    for (const messages of [
      pausedWith(decided),
      pausedWith(undefined),
      [],
      pausedWith(undefined, { hitlInterrupts: [] }),
    ]) {
      history.messages = messages;
      received.length = 0;

      renderChat({ onHitlResume: vi.fn() });

      expect(received.at(-1).onHitlResume).toBeUndefined();
      cleanup();
    }
  });

  it('passes no handler while the conversation is not loaded, so no decision goes without its chat', () => {
    detailsResult.data = undefined;

    renderChat({ onHitlResume: vi.fn() });

    expect(received.at(-1).onHitlResume).toBeUndefined();
  });

  it('passes no handler when the conversation has no uuid', () => {
    detailsResult.data = { message_groups: [] };

    renderChat({ onHitlResume: vi.fn() });

    expect(received.at(-1).onHitlResume).toBeUndefined();
  });

  it('shows the note above the chat when it is given', () => {
    renderChat({ hitlNote: 'Only the user who started this Test run can approve or reject it' });

    expect(screen.getByTestId('run-history-hitl-note')).toHaveTextContent(
      'Only the user who started this Test run can approve or reject it',
    );
  });

  it.each([undefined, null, ''])('shows no note for %j', hitlNote => {
    renderChat({ hitlNote });

    expect(screen.queryByTestId('run-history-hitl-note')).not.toBeInTheDocument();
  });
});
