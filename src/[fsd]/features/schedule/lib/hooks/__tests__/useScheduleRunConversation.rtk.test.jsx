// @vitest-environment jsdom
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createEliteaApiMock,
  jsonResponse,
  makeStore,
} from '@/[fsd]/entities/schedule/api/__tests__/scheduleApi.testSetup.js';
import { act, renderHook, waitFor } from '@testing-library/react';

vi.mock('@/api/eliteaApi.js', () => createEliteaApiMock());
vi.mock('@/common/utils.jsx', () => ({ buildErrorMessage: () => '', filterProps: props => props }));
vi.mock('@/[fsd]/entities/run-history/lib', () => ({ serializeRunHistoryListResponse: list => list }));
vi.mock('@/[fsd]/features/settings', async () => ({
  AnalyticCommonHelpers: await import('@/[fsd]/features/settings/lib/helpers/analyticsCommon.helpers'),
}));
vi.mock('@/[fsd]/entities/schedule', async () => ({
  ...(await import('@/[fsd]/entities/schedule/lib/helpers')),
  ...(await import('@/[fsd]/entities/schedule/api/scheduleApi.js')),
}));
vi.mock('@/[fsd]/entities/run-history', async () => await import('@/[fsd]/entities/run-history/lib/helpers'));
vi.mock('@/common/convertChatConversationMessages', () => ({
  convertConversationToChatHistory: conversation => conversation.messages,
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 5, useToast: () => ({}) }));

const {
  RunHistoryApi: { runHistoryApi },
} = await import('@/[fsd]/entities/run-history/api');
const { useScheduleRunConversation } = await import('../useScheduleRuns.hooks');

const chatPausedFor = path => ({
  uuid: 'conv-uuid',
  messages: [{ id: path, hitlInterrupt: { tool_name: 'delete_file', tool_args: { path } } }],
});
const pause = expiry => ({
  conversation_id: 70,
  status: 'waiting_for_approval',
  approval_expires_at: expiry,
});
const FIRST = pause('2026-12-26T04:00:00Z');
const SECOND = pause('2026-12-26T04:05:00Z');

const setup = (answers, run = FIRST) => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answers.shift());
  const store = makeStore(runHistoryApi);
  const view = renderHook(props => useScheduleRunConversation(props.run), {
    initialProps: { run },
    wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
  });
  return { ...view, fetchSpy };
};
const shownPath = result => result.current.pausedCalls[0]?.args.path;

describe('useScheduleRunConversation with the real query cache', () => {
  afterEach(() => vi.restoreAllMocks());

  it('never shows the action of the first pause during the second one', async () => {
    let answerSecond;
    const second = new Promise(resolve => (answerSecond = resolve));
    const { result, rerender } = setup([jsonResponse(chatPausedFor('X')), second]);
    await waitFor(() => expect(shownPath(result)).toBe('X'));

    rerender({ run: SECOND });
    expect(result.current.pausedCalls).toEqual([]);
    expect(result.current.conversationUuid).toBeUndefined();

    await act(async () => answerSecond(jsonResponse(chatPausedFor('Y'))));
    await waitFor(() => expect(shownPath(result)).toBe('Y'));
  });

  it('leaves nothing to approve when the chat of the second pause fails to load', async () => {
    const { result, rerender, fetchSpy } = setup([
      jsonResponse(chatPausedFor('X')),
      jsonResponse({ error: 'down' }, 500),
    ]);
    await waitFor(() => expect(shownPath(result)).toBe('X'));

    rerender({ run: SECOND });
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    await act(() => new Promise(resolve => setTimeout(resolve, 20)));

    expect(result.current.pausedCalls).toEqual([]);
    expect(result.current.conversationUuid).toBeUndefined();
  });

  it('waits for the run detail, because a row of the list does not name its pause', async () => {
    const { result, rerender, fetchSpy } = setup([jsonResponse(chatPausedFor('Y'))], pause(undefined));
    expect(fetchSpy).not.toHaveBeenCalled();

    rerender({ run: SECOND });

    await waitFor(() => expect(shownPath(result)).toBe('Y'));
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('loads the chat of a waiting run whose loaded detail has no expiry', async () => {
    const { result } = setup([jsonResponse(chatPausedFor('X'))], pause(null));

    await waitFor(() => expect(shownPath(result)).toBe('X'));
    expect(result.current.conversationUuid).toBe('conv-uuid');
  });

  it.each([null, '2026-12-26T04:00:00Z'])(
    'loads the chat of an ended run once when its detail brings the expiry %s',
    async expiry => {
      const row = { conversation_id: 70, status: 'failed' };
      const { result, rerender, fetchSpy } = setup(
        [jsonResponse(chatPausedFor('X')), jsonResponse(chatPausedFor('X'))],
        row,
      );
      await waitFor(() => expect(result.current.conversationUuid).toBe('conv-uuid'));

      rerender({ run: { ...row, approval_expires_at: expiry } });
      expect(result.current.conversationUuid).toBe('conv-uuid');
      await act(() => new Promise(resolve => setTimeout(resolve, 20)));

      expect(fetchSpy).toHaveBeenCalledTimes(1);
    },
  );
});
