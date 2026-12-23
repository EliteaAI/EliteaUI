// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, renderHook } from '@testing-library/react';

import { useAgentMonitoring } from '../useAgentMonitoring.hooks';

const mocks = vi.hoisted(() => ({
  useAgentMonitoringViewQuery: vi.fn(),
  useMonitoredAgentsQuery: vi.fn(),
  runNow: vi.fn(),
  removeAgent: vi.fn(),
  projectId: 4,
  canManageSettings: true,
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
  refetch: vi.fn(),
  visibility: 'visible',
}));

Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => mocks.visibility });

vi.mock('../../../api/agentMonitoringApi', () => ({
  useAgentMonitoringViewQuery: mocks.useAgentMonitoringViewQuery,
  useMonitoredAgentsQuery: mocks.useMonitoredAgentsQuery,
  useRunMonitoredAgentsNowMutation: () => [mocks.runNow, { isLoading: false }],
  useRemoveMonitoredAgentMutation: () => [mocks.removeAgent],
}));
vi.mock('@/[fsd]/features/settings/lib/hooks', () => ({
  useCanManageProjectSettings: () => ({ canManageSettings: mocks.canManageSettings }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => mocks.projectId,
  useToast: () => ({
    toastSuccess: mocks.toastSuccess,
    toastError: mocks.toastError,
    toastInfo: mocks.toastInfo,
  }),
}));
vi.mock('@/common/utils', () => ({ buildErrorMessage: error => error?.data?.error ?? 'Request failed' }));

const unwrapping = value => () => ({ unwrap: () => Promise.resolve(value) });
const rejecting = value => () => ({ unwrap: () => Promise.reject(value) });

const VIEW = {
  tiles: { monitored: 2, passed: 1, warning: 0, failed: 0, not_evaluated: 1 },
  items: [{ application_id: 5 }, { application_id: 9 }],
  active: false,
  limit: 25,
  history_consent: true,
};

describe('useAgentMonitoring', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.projectId = 4;
    mocks.canManageSettings = true;
    mocks.useAgentMonitoringViewQuery.mockReturnValue({
      currentData: VIEW,
      isFetching: false,
      isError: false,
    });
    mocks.useMonitoredAgentsQuery.mockReturnValue({ currentData: { items: [], limit: 25 } });
  });
  afterEach(() => cleanup());

  it('polls only while agents are queued or running, in a visible tab, and stops after 30 minutes', () => {
    vi.useFakeTimers();
    try {
      const { result, rerender } = renderHook(() => useAgentMonitoring());
      const polling = () => mocks.useAgentMonitoringViewQuery.mock.calls.at(-1)[1].pollingInterval;
      // The whole selection is one page
      expect(mocks.useAgentMonitoringViewQuery.mock.calls.at(-1)[0]).toEqual(
        expect.objectContaining({ projectId: 4, limit: 500 }),
      );
      expect(polling()).toBe(0);

      mocks.useAgentMonitoringViewQuery.mockReturnValue({
        currentData: { ...VIEW, active: true },
        isFetching: false,
        isError: false,
        refetch: mocks.refetch,
      });
      rerender();
      expect(polling()).toBe(15_000);

      // A hidden tab stops it; showing the tab again resumes it
      mocks.visibility = 'hidden';
      act(() => document.dispatchEvent(new Event('visibilitychange')));
      expect(polling()).toBe(0);
      mocks.visibility = 'visible';
      act(() => document.dispatchEvent(new Event('visibilitychange')));
      expect(polling()).toBe(15_000);

      act(() => vi.advanceTimersByTime(30 * 60_000));
      expect(polling()).toBe(0);
      expect(result.current.pollExpired).toBe(true);
      act(() => result.current.handleReload());
      expect(mocks.refetch).toHaveBeenCalled();
      expect(polling()).toBe(15_000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('backs off while the job stays open (15 s, 30 s, 60 s) and starts over after a Run now', async () => {
    vi.useFakeTimers();
    try {
      mocks.useAgentMonitoringViewQuery.mockReturnValue({
        currentData: { ...VIEW, active: true },
        isFetching: false,
        isError: false,
        refetch: mocks.refetch,
      });
      const { result } = renderHook(() => useAgentMonitoring());
      const polling = () => mocks.useAgentMonitoringViewQuery.mock.calls.at(-1)[1].pollingInterval;
      expect(polling()).toBe(15_000);
      act(() => vi.advanceTimersByTime(15_000));
      expect(polling()).toBe(30_000);
      act(() => vi.advanceTimersByTime(30_000));
      expect(polling()).toBe(60_000);
      act(() => vi.advanceTimersByTime(60_000));
      expect(polling()).toBe(60_000);
      mocks.runNow.mockImplementation(unwrapping({ joined: true, counters: { queued: 1 } }));
      await act(() => result.current.handleRunOne(5));
      expect(polling()).toBe(15_000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('reads the platform switch, treating an older server that omits it as on', () => {
    const { result, rerender } = renderHook(() => useAgentMonitoring());
    expect(result.current.monitoringEnabled).toBe(true);
    mocks.useAgentMonitoringViewQuery.mockReturnValue({
      currentData: { ...VIEW, monitoring_enabled: false },
      isFetching: false,
      isError: false,
    });
    rerender();
    expect(result.current.monitoringEnabled).toBe(false);
  });

  it('keeps the same empty selection across renders while it loads', () => {
    mocks.useMonitoredAgentsQuery.mockReturnValue({ currentData: undefined });
    const { result, rerender } = renderHook(() => useAgentMonitoring());
    const first = result.current.selection;
    rerender();
    expect(result.current.selection).toBe(first);
    expect(result.current.selectionLoaded).toBe(false);
  });

  it('reads the stored selection only for project admins', () => {
    mocks.canManageSettings = false;
    const { result } = renderHook(() => useAgentMonitoring());
    expect(mocks.useMonitoredAgentsQuery).toHaveBeenLastCalledWith({ projectId: 4 }, { skip: true });
    expect(result.current.canManage).toBe(false);
    expect(result.current.rows).toHaveLength(2);
  });

  it('clears the filters when the project changes', () => {
    const { result, rerender } = renderHook(() => useAgentMonitoring());
    act(() => result.current.setFilters({ search: 'traffic', status: 'passed', reason: '', mode: '' }));
    expect(result.current.hasFilters).toBe(true);
    mocks.projectId = 7;
    rerender();
    expect(result.current.filters).toEqual({ search: '', status: '', reason: '', mode: '' });
    expect(mocks.useAgentMonitoringViewQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ projectId: 7, search: '', status: '' }),
      expect.anything(),
    );
  });

  it('a status tile sets only the status filter', () => {
    const { result } = renderHook(() => useAgentMonitoring());
    act(() => result.current.setFilters({ search: 'x', status: '', reason: 'NO_TRAFFIC', mode: '' }));
    act(() => result.current.handleSelectStatus('not_evaluated'));
    expect(result.current.filters).toEqual({
      search: 'x',
      status: 'not_evaluated',
      reason: 'NO_TRAFFIC',
      mode: '',
    });
  });

  it('reports a started, joined or skipped Run now, and explains a refusal', async () => {
    const { result } = renderHook(() => useAgentMonitoring());

    mocks.runNow.mockImplementation(unwrapping({ started: true, counters: { queued: 2 } }));
    await act(() => result.current.handleRunAll());
    expect(mocks.runNow).toHaveBeenLastCalledWith({ projectId: 4, applicationIds: undefined });
    expect(mocks.toastSuccess).toHaveBeenLastCalledWith('2 agent(s) queued for evaluation.');

    mocks.runNow.mockImplementation(
      unwrapping({ joined: false, reason: 'already_in_job', already_in_job: [5] }),
    );
    await act(() => result.current.handleRunOne(5));
    expect(mocks.runNow).toHaveBeenLastCalledWith({ projectId: 4, applicationIds: [5] });
    expect(mocks.toastInfo).toHaveBeenLastCalledWith('1 already queued.');

    mocks.runNow.mockImplementation(
      rejecting({ status: 429, data: { reason: 'cooldown', retry_after: 120 } }),
    );
    await act(() => result.current.handleRunOne(5));
    expect(mocks.toastError).toHaveBeenLastCalledWith(
      'These agents ran less than 5 minutes ago. Try again in about 2 min.',
    );
  });

  it.each([
    [
      { status: 409, data: { reason: 'job_full', deferred: [5, 9] } },
      /already running is full: 2 agent\(s\) were not added/,
    ],
    [{ status: 409, data: { reason: 'agent_busy', job_id: 52 } }, /already being evaluated in job 52/],
    [{ status: 409, data: { reason: 'monitoring_disabled' } }, /turned off by the platform administrator/],
    [
      { status: 409, data: { reason: 'project_excluded' } },
      /^The platform administrator excluded this project from agent evaluation\.$/,
    ],
    [{ status: 429, data: { reason: 'daily_limit', retry_after: 90 } }, /daily limit .* about 2 min/],
    [{ status: 400, data: { error: 'application_ids must not be empty' } }, /must not be empty/],
  ])('explains the Run now refusal %o', async (error, message) => {
    const { result } = renderHook(() => useAgentMonitoring());
    mocks.runNow.mockImplementation(rejecting(error));
    await act(() => result.current.handleRunAll());
    expect(mocks.toastError).toHaveBeenLastCalledWith(expect.stringMatching(message));
  });

  it('removes an agent and reports a failed removal', async () => {
    const { result } = renderHook(() => useAgentMonitoring());
    mocks.removeAgent.mockImplementation(unwrapping({ ok: true }));
    await act(() => result.current.handleRemove(9));
    expect(mocks.removeAgent).toHaveBeenCalledWith({ projectId: 4, applicationId: 9 });
    expect(mocks.toastSuccess).toHaveBeenLastCalledWith(
      'Removed from monitoring. Its past results are kept.',
    );

    mocks.removeAgent.mockImplementation(rejecting({ data: { error: 'the agent is not monitored' } }));
    await act(() => result.current.handleRemove(9));
    expect(mocks.toastError).toHaveBeenLastCalledWith('the agent is not monitored');
  });

  it('shows no rows when the view fails to load', () => {
    mocks.useAgentMonitoringViewQuery.mockReturnValue({
      currentData: undefined,
      isFetching: false,
      isError: true,
      error: { data: { error: 'The monitoring view could not be loaded' } },
    });
    const { result } = renderHook(() => useAgentMonitoring());
    expect(result.current.rows).toEqual([]);
    expect(mocks.toastError).toHaveBeenCalledWith('The monitoring view could not be loaded');
  });
  it('uses a filter pair the caller owns, and queries with its filters', () => {
    const setFilters = vi.fn();
    const filters = { search: 'bot', status: 'failed', reason: '', mode: '' };
    const { result } = renderHook(() => useAgentMonitoring({ filterState: [filters, setFilters] }));
    expect(result.current.filters).toBe(filters);
    expect(result.current.hasFilters).toBe(true);
    expect(mocks.useAgentMonitoringViewQuery).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 4, search: 'bot', status: 'failed' }),
      expect.anything(),
    );
    act(() => result.current.handleSelectStatus('passed'));
    expect(setFilters).toHaveBeenCalledWith(expect.any(Function));
    act(() => result.current.handleClearFilters());
    expect(setFilters).toHaveBeenLastCalledWith({ search: '', status: '', reason: '', mode: '' });
  });

  it('reports a failed load as isError', () => {
    mocks.useAgentMonitoringViewQuery.mockReturnValue({
      currentData: undefined,
      isFetching: false,
      isError: true,
      error: {},
    });
    const { result } = renderHook(() => useAgentMonitoring());
    expect(result.current.isError).toBe(true);
  });
});
