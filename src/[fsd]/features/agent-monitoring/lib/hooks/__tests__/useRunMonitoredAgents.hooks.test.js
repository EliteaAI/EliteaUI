// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useRunMonitoredAgents } from '../useRunMonitoredAgents.hooks';

const mocks = vi.hoisted(() => ({
  runNow: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
}));

vi.mock('../../../api/agentMonitoringApi', () => ({
  useRunMonitoredAgentsNowMutation: () => [mocks.runNow, { isLoading: true }],
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 4,
  useToast: () => ({
    toastSuccess: mocks.toastSuccess,
    toastError: mocks.toastError,
    toastInfo: mocks.toastInfo,
  }),
}));

const unwrapping = value => () => ({ unwrap: () => Promise.resolve(value) });
const rejecting = error => () => ({ unwrap: () => Promise.reject(error) });

describe('useRunMonitoredAgents', () => {
  beforeEach(() => vi.clearAllMocks());

  it('runs the listed agents of the selected project and reports a started job as a success', async () => {
    mocks.runNow.mockImplementation(unwrapping({ started: true, counters: { queued: 2 } }));
    const { result } = renderHook(() => useRunMonitoredAgents());

    await act(() => result.current.run([1, 2]));

    expect(mocks.runNow).toHaveBeenCalledWith({ projectId: 4, applicationIds: [1, 2] });
    expect(mocks.toastSuccess).toHaveBeenCalledWith('2 agent(s) queued for evaluation.');
  });

  it('runs every monitored agent when no list is given', async () => {
    mocks.runNow.mockImplementation(unwrapping({ joined: true, counters: { queued: 1 } }));
    const { result } = renderHook(() => useRunMonitoredAgents());

    await act(() => result.current.run());

    expect(mocks.runNow).toHaveBeenCalledWith({ projectId: 4, applicationIds: undefined });
  });

  it('reports a skipped run as information, not a success', async () => {
    mocks.runNow.mockImplementation(unwrapping({ already_in_job: [5] }));
    const { result } = renderHook(() => useRunMonitoredAgents());

    await act(() => result.current.run([5]));

    expect(mocks.toastInfo).toHaveBeenCalledWith('1 already queued.');
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it('explains a refusal', async () => {
    mocks.runNow.mockImplementation(rejecting({ data: { reason: 'cooldown', retry_after: 120 } }));
    const { result } = renderHook(() => useRunMonitoredAgents());

    await act(() => result.current.run([5]));

    expect(mocks.toastError).toHaveBeenCalledWith(
      'These agents ran less than 5 minutes ago. Try again in about 2 min.',
    );
  });

  it('calls onBeforeRun before the request and passes the loading state through', async () => {
    const order = [];
    const onBeforeRun = vi.fn(() => order.push('before'));
    mocks.runNow.mockImplementation(() => {
      order.push('request');
      return { unwrap: () => Promise.resolve({ started: true, counters: { queued: 1 } }) };
    });
    const { result } = renderHook(() => useRunMonitoredAgents({ onBeforeRun }));

    await act(() => result.current.run([1]));

    expect(order).toEqual(['before', 'request']);
    expect(result.current.isRunning).toBe(true);
  });
});
