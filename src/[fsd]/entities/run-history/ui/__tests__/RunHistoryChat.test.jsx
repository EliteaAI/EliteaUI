// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen } from '@testing-library/react';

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
  detailsResult: { data: undefined, currentData: undefined, originalArgs: undefined, isFetching: false },
  history: { messages: [] },
}));

vi.mock('@/[fsd]/entities/run-history/api', () => ({
  RunHistoryApi: {
    useLazyGetRunHistoryDetailsQuery: () => [fetchDetails, { ...detailsResult, reset: vi.fn() }],
  },
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => detailsResult.projectId,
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
  { id: 'msg-paused', role: 'assistant', hitlInterrupt, ...extra },
];
const sensitive = { guardrail_type: 'sensitive_tool', decided: false };

beforeEach(() => {
  received.length = 0;
  detailsResult.data = { uuid: 'conv-uuid', message_groups: [] };
  detailsResult.currentData = detailsResult.data;
  detailsResult.originalArgs = { projectId: 7, conversationId: 99 };
  detailsResult.projectId = 7;
  detailsResult.isFetching = false;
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

  it('passes no handler for a message with two pending cards, as one action cannot match two tool calls', () => {
    history.messages = pausedWith(undefined, { hitlInterrupts: [sensitive, sensitive] });

    renderChat({ onHitlResume: vi.fn() });

    expect(received.at(-1).onHitlResume).toBeUndefined();
  });

  it('passes the handler for a list that holds one pending sensitive card', () => {
    history.messages = pausedWith(undefined, { hitlInterrupts: [sensitive] });

    renderChat({ onHitlResume: vi.fn() });

    expect(received.at(-1).onHitlResume).toBeTypeOf('function');
  });

  it('passes no handler when the last message is not from the assistant', () => {
    history.messages = [{ id: 'msg-user', role: 'user', hitlInterrupt: sensitive }];

    renderChat({ onHitlResume: vi.fn() });

    expect(received.at(-1).onHitlResume).toBeUndefined();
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
    detailsResult.currentData = undefined;

    renderChat({ onHitlResume: vi.fn() });

    expect(received.at(-1).onHitlResume).toBeUndefined();
  });

  it('passes no handler while a newly selected run loads and the old run is still in data', () => {
    // The paused card of the old run is still shown from `data`; `currentData` is empty for the new run
    detailsResult.currentData = undefined;
    detailsResult.isFetching = true;

    renderChat({ onHitlResume: vi.fn() });

    expect(received.at(-1).onHitlResume).toBeUndefined();
  });

  it('passes no handler in the first render after the selection changes, while the hook still holds the old run', () => {
    // The fetch of run 100 starts in an effect, so the hook still reports run 99 with its loaded detail
    const view = renderChat({ onHitlResume: vi.fn() });
    expect(received.at(-1).onHitlResume).toBeTypeOf('function');

    view.rerender(
      <RunHistoryChat
        selectedHistoryItem={100}
        ChatMessageListComponent={ListStub}
        onHitlResume={vi.fn()}
      />,
    );

    expect(received.at(-1).onHitlResume).toBeUndefined();
  });

  it('passes no handler in the first render after the project changes, while the hook still holds the old project', () => {
    const view = renderChat({ onHitlResume: vi.fn() });
    expect(received.at(-1).onHitlResume).toBeTypeOf('function');

    // The same run id in another project: the hook still reports the request of project 7
    detailsResult.projectId = 8;
    view.rerender(
      <RunHistoryChat
        selectedHistoryItem={99}
        ChatMessageListComponent={ListStub}
        onHitlResume={vi.fn()}
      />,
    );

    expect(received.at(-1).onHitlResume).toBeUndefined();
  });

  it('passes no handler when the conversation has no uuid', () => {
    detailsResult.data = { message_groups: [] };
    detailsResult.currentData = detailsResult.data;

    renderChat({ onHitlResume: vi.fn() });

    expect(received.at(-1).onHitlResume).toBeUndefined();
  });

  describe('while a decision is on its way', () => {
    afterEach(() => fetchDetails.mockReset());

    const deferred = () => {
      let resolve;
      const promise = new Promise(done => (resolve = done));
      return { promise, resolve };
    };

    it('holds the buttons until the run detail has loaded again, then gives them back', async () => {
      const decision = deferred();
      const reload = deferred();
      const onHitlResume = vi.fn(() => decision.promise);
      // The mount effect calls it again on each render, so only a call after the click waits
      let clicked = false;
      fetchDetails.mockImplementation(() => (clicked ? reload.promise : undefined));
      renderChat({ onHitlResume });

      let pending;
      act(() => {
        clicked = true;
        pending = received.at(-1).onHitlResume({ action: 'approve' });
      });
      expect(received.at(-1).onHitlResume).toBeUndefined();

      await act(async () => decision.resolve());
      // The decision is done, the old card is still shown: still held
      expect(fetchDetails).toHaveBeenLastCalledWith({ projectId: 7, conversationId: 99 });
      expect(received.at(-1).onHitlResume).toBeUndefined();

      await act(async () => {
        reload.resolve();
        await pending;
      });
      expect(received.at(-1).onHitlResume).toBeTypeOf('function');
      expect(onHitlResume).toHaveBeenCalledTimes(1);
    });

    it('gives the buttons back when the decision throws', async () => {
      const onHitlResume = vi.fn(() => Promise.reject(new Error('boom')));
      renderChat({ onHitlResume });

      await act(async () => {
        await received
          .at(-1)
          .onHitlResume({ action: 'reject' })
          .catch(() => {});
      });

      expect(received.at(-1).onHitlResume).toBeTypeOf('function');
    });

    it('does not hold the next run: the lock follows the run and the message', async () => {
      const decision = deferred();
      const view = renderChat({ onHitlResume: vi.fn(() => decision.promise) });
      const tree = item => (
        <RunHistoryChat
          selectedHistoryItem={item}
          ChatMessageListComponent={ListStub}
          onHitlResume={vi.fn()}
        />
      );

      act(() => {
        received.at(-1).onHitlResume({ action: 'approve' });
      });
      expect(received.at(-1).onHitlResume).toBeUndefined();

      // Run 100 has loaded
      detailsResult.originalArgs = { projectId: 7, conversationId: 100 };
      view.rerender(
        <RunHistoryChat
          selectedHistoryItem={100}
          ChatMessageListComponent={ListStub}
          onHitlResume={vi.fn(() => decision.promise)}
        />,
      );
      expect(received.at(-1).onHitlResume).toBeTypeOf('function');

      detailsResult.originalArgs = { projectId: 7, conversationId: 99 };
      view.rerender(tree(99));
      expect(received.at(-1).onHitlResume).toBeUndefined();
    });

    it('does not load the run it left when the decision of an earlier click is done', async () => {
      const decision = deferred();
      const view = renderChat({ onHitlResume: vi.fn(() => decision.promise) });

      let pending;
      act(() => {
        pending = received.at(-1).onHitlResume({ action: 'approve' });
      });
      view.rerender(
        <RunHistoryChat
          selectedHistoryItem={100}
          ChatMessageListComponent={ListStub}
          onHitlResume={vi.fn()}
        />,
      );
      fetchDetails.mockClear();

      await act(async () => {
        decision.resolve();
        await pending;
      });

      expect(fetchDetails).not.toHaveBeenCalledWith({ projectId: 7, conversationId: 99 });
    });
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
