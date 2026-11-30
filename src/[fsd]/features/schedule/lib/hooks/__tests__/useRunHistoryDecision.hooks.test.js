// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { OWNER_ONLY_NOTE, TEST_RUN_ONLY_NOTE } from '../../helpers/waitingRun.helpers';
import { useRunHistoryDecision } from '../useRunHistoryDecision.hooks';

const mocks = vi.hoisted(() => ({
  decide: vi.fn(),
  decideWithoutChat: vi.fn(),
  decideTestRun: vi.fn(),
  user: { id: 5 },
  toastError: vi.fn(),
  toastInfo: vi.fn(),
}));

vi.mock('react-redux', () => ({ useSelector: select => select({ user: mocks.user }) }));
vi.mock('@/[fsd]/features/mcp', () => ({ McpAuthHelpers: { getAllTokens: () => ({}) } }));
vi.mock('@/[fsd]/entities/run-history/api', () => ({
  RunHistoryApi: { useDecideWaitingRunMutation: () => [mocks.decide] },
}));
vi.mock('@/[fsd]/entities/schedule', () => ({
  useDecideRunWithoutChatMutation: () => [mocks.decideWithoutChat],
  useDecideTestRunWithoutChatMutation: () => [mocks.decideTestRun],
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 3,
  useToast: () => ({ toastError: mocks.toastError, toastInfo: mocks.toastInfo }),
}));

const ok = () => ({ unwrap: () => Promise.resolve({}) });
const fail = error => ({ unwrap: () => Promise.reject(error) });
const request = { action: 'approve', conversationUuid: 'c-1', messageId: 'm-1' };

const waiting = { status: 'waiting_for_approval' };
const testRunRow = { id: 1, schedule_run: { ...waiting, schedule_id: null, decider_id: 5 } };
const scheduleRunRow = { id: 2, schedule_run: { ...waiting, schedule_id: 8, decider_id: 5 } };
const apiRow = { id: 3, execution_type: 'api', author_id: 5, schedule_run: null };

const setup = (row, onDecided) =>
  renderHook(props => useRunHistoryDecision(props), {
    initialProps: { row, onDecided },
  });

describe('useRunHistoryDecision', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.user = { id: 5 };
  });

  it('gives the starter of a Test run a handler and no note', () => {
    const { result } = setup(testRunRow);

    expect(result.current.onHitlResume).toBeTypeOf('function');
    expect(result.current.hitlNote).toBeNull();
  });

  it('gives the decider of a schedule run a handler and no note', () => {
    const { result } = setup(scheduleRunRow);

    expect(result.current.onHitlResume).toBeTypeOf('function');
    expect(result.current.hitlNote).toBeNull();
  });

  it('gives the caller of an API run a handler and no note', () => {
    const { result } = setup(apiRow);

    expect(result.current.onHitlResume).toBeTypeOf('function');
    expect(result.current.hitlNote).toBeNull();
  });

  it('gives another user no handler and the Test run note for a Test run', () => {
    mocks.user = { id: 9 };
    const { result } = setup(testRunRow);

    expect(result.current.onHitlResume).toBeUndefined();
    expect(result.current.hitlNote).toBe(TEST_RUN_ONLY_NOTE);
  });

  it('gives another user no handler and the owner note for a schedule run', () => {
    mocks.user = { id: 9 };
    const { result } = setup(scheduleRunRow);

    expect(result.current.onHitlResume).toBeUndefined();
    expect(result.current.hitlNote).toBe(OWNER_ONLY_NOTE);
  });

  it('gives another user no handler and no note for an API run', () => {
    mocks.user = { id: 9 };
    const { result } = setup(apiRow);

    expect(result.current.onHitlResume).toBeUndefined();
    expect(result.current.hitlNote).toBeNull();
  });

  it('gives no handler and no note for a chat row, a run without a decider and no row', () => {
    const chatRow = { id: 4, execution_type: 'chat', author_id: 5, schedule_run: null };
    const noDecider = { id: 5, schedule_run: { ...waiting, schedule_id: 8, decider_id: null } };

    expect(setup(chatRow).result.current).toEqual({ onHitlResume: undefined, hitlNote: null });
    expect(setup(noDecider).result.current).toEqual({ onHitlResume: undefined, hitlNote: OWNER_ONLY_NOTE });
    expect(setup(null).result.current).toEqual({ onHitlResume: undefined, hitlNote: null });
  });

  it('gives no handler while the user is not known', () => {
    mocks.user = { id: undefined };

    expect(setup(testRunRow).result.current.onHitlResume).toBeUndefined();
  });

  it('gives no note for a run that no longer waits', () => {
    mocks.user = { id: 9 };
    const ended = { id: 6, schedule_run: { status: 'completed', schedule_id: null, decider_id: null } };

    expect(setup(ended).result.current.hitlNote).toBeNull();
  });

  it('sends the decision through the chat route with the comment of Block with Comment', async () => {
    mocks.decide.mockReturnValue(ok());
    const { result } = setup(testRunRow);

    await act(() => result.current.onHitlResume({ ...request, action: 'block_with_comment', value: 'No' }));

    expect(mocks.decide).toHaveBeenCalledWith({
      projectId: 3,
      conversationUuid: 'c-1',
      messageId: 'm-1',
      action: 'block_with_comment',
      value: 'No',
    });
    expect(mocks.decideTestRun).not.toHaveBeenCalled();
  });

  it('calls onDecided after a decision', async () => {
    mocks.decide.mockReturnValue(ok());
    const onDecided = vi.fn();
    const { result } = setup(apiRow, onDecided);

    await act(() => result.current.onHitlResume(request));

    expect(onDecided).toHaveBeenCalledTimes(1);
  });

  it('clears the lock after a decision that went through', async () => {
    mocks.decide.mockReturnValue(ok());
    const { result } = setup(testRunRow);

    await act(() => result.current.onHitlResume(request));

    expect(result.current.onHitlResume).toBeTypeOf('function');
  });

  it('clears the lock after a request that failed', async () => {
    mocks.decide.mockReturnValue(fail({ status: 500, data: {} }));
    const { result } = setup(testRunRow);

    await act(() => result.current.onHitlResume(request));

    expect(mocks.toastError).toHaveBeenCalledTimes(1);
    expect(result.current.onHitlResume).toBeTypeOf('function');
  });

  it('clears the lock after a throw outside the request', async () => {
    mocks.decide.mockImplementation(() => {
      throw new Error('boom');
    });
    const { result } = setup(testRunRow);

    await act(async () => {
      await result.current.onHitlResume(request).catch(() => {});
    });

    expect(result.current.onHitlResume).toBeTypeOf('function');
  });

  it('gives no handler while a decision is on its way, so a second click sends nothing', async () => {
    let finish;
    mocks.decide.mockReturnValue({ unwrap: () => new Promise(resolve => (finish = resolve)) });
    const { result } = setup(testRunRow);

    let pending;
    act(() => {
      pending = result.current.onHitlResume(request);
    });

    expect(result.current.onHitlResume).toBeUndefined();
    expect(result.current.hitlNote).toBeNull();

    await act(async () => {
      finish({});
      await pending;
    });

    expect(result.current.onHitlResume).toBeTypeOf('function');
    expect(mocks.decide).toHaveBeenCalledTimes(1);
  });

  it('keeps one handler when the list reloads and rebuilds the row', () => {
    const { result, rerender } = setup(testRunRow);
    const first = result.current.onHitlResume;

    rerender({ row: { ...testRunRow, schedule_run: { ...testRunRow.schedule_run } } });

    expect(result.current.onHitlResume).toBe(first);
  });

  it('follows the open row: a handler for the row of its decider, none for the next row of another', () => {
    const other = { id: 7, schedule_run: { ...waiting, schedule_id: 8, decider_id: 9 } };
    const { result, rerender } = setup(testRunRow);
    expect(result.current.onHitlResume).toBeTypeOf('function');

    rerender({ row: other });

    expect(result.current.onHitlResume).toBeUndefined();
    expect(result.current.hitlNote).toBe(OWNER_ONLY_NOTE);
  });
});
