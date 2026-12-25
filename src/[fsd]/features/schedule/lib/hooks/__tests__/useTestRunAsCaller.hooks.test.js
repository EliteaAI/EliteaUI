// @vitest-environment jsdom
import { createElement } from 'react';

import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useTestRunAsCaller } from '../useTestRunAsCaller.hooks';

// Test run of a saved schedule as the viewer.

const mocks = vi.hoisted(() => ({
  startDraftTestRun: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('@/[fsd]/entities/schedule', async importOriginal => ({
  ...(await importOriginal()),
  useStartDraftTestRunMutation: () => [mocks.startDraftTestRun],
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 3,
  useToast: () => ({
    toastError: mocks.toastError,
    toastInfo: mocks.toastInfo,
    toastSuccess: mocks.toastSuccess,
  }),
}));

const ok = () => ({ unwrap: () => Promise.resolve({ run_id: 31 }) });
const fail = error => ({ unwrap: () => Promise.reject(error) });

const schedule = {
  id: 8,
  name: 'Nightly',
  description: 'Every night',
  trigger_kind: 'cron',
  entity_type: 'agent',
  application_id: 11,
  version_id: 12,
  prompt: 'Say hi',
  variables: [],
  cron: '0 2 * * *',
  timezone: 'UTC',
  expires_at: null,
  approval_rule: 'pause_and_ask',
};

const PAGE = { pathname: '/schedules/8', search: '?viewMode=owner', state: { returnTo: '/agents' } };
const wrapper = ({ children }) => createElement(MemoryRouter, { initialEntries: [PAGE] }, children);
const setup = () => renderHook(() => useTestRunAsCaller(schedule), { wrapper }).result;
const setupWithLocation = (row = schedule) =>
  renderHook(() => ({ ...useTestRunAsCaller(row), location: useLocation() }), { wrapper }).result;

describe('useTestRunAsCaller', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sends the Save body of the schedule and says the run started as the viewer', async () => {
    mocks.startDraftTestRun.mockReturnValue(ok());
    const result = setup();

    let started;
    await act(async () => {
      started = await result.current.start();
    });

    expect(started).toBe(true);
    expect(mocks.startDraftTestRun).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 3,
        name: 'Nightly',
        entity_type: 'agent',
        application_id: 11,
        version_id: 12,
        cron: '0 2 * * *',
        approval_rule: 'pause_and_ask',
      }),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Test run started as you');
    expect(result.current.pending).toBe(false);
  });

  it('asks for approval and leaves out enabled, whatever the owner saved', async () => {
    mocks.startDraftTestRun.mockReturnValue(ok());
    const ownerSchedule = { ...schedule, approval_rule: 'run_without_asking', enabled: true };
    const { result } = renderHook(() => useTestRunAsCaller(ownerSchedule), { wrapper });

    await act(() => result.current.start());

    const body = mocks.startDraftTestRun.mock.calls[0][0];
    expect(body.approval_rule).toBe('pause_and_ask');
    expect(body).not.toHaveProperty('enabled');
  });

  it('shows the server text of a 409 while a run is active and clears the busy flag', async () => {
    mocks.startDraftTestRun.mockReturnValue(
      fail({ status: 409, data: { code: 'run_active', error: 'A run is already active' } }),
    );
    const result = setup();

    let started;
    await act(async () => {
      started = await result.current.start();
    });

    expect(started).toBe(false);
    expect(mocks.toastError).toHaveBeenCalledWith('A run is already active');
    expect(result.current.pending).toBe(false);
  });

  it('shows the server text of a 400 for a rule the project does not allow', async () => {
    mocks.startDraftTestRun.mockReturnValue(
      fail({ status: 400, data: { code: 'approval_rule_not_allowed', error: 'Run without asking is off' } }),
    );
    const result = setup();

    await act(() => result.current.start());

    expect(mocks.toastError).toHaveBeenCalledWith('Run without asking is off');
  });

  it('shows the fixed text for an unavailable server, not the server detail', async () => {
    mocks.startDraftTestRun.mockReturnValue(
      fail({ status: 503, data: { code: 'test_run_unavailable', error: 'relation does not exist' } }),
    );
    const result = setup();

    await act(() => result.current.start());

    expect(mocks.toastError).toHaveBeenCalledWith(expect.stringContaining('Test Run is not ready'));
    expect(mocks.toastError).not.toHaveBeenCalledWith(expect.stringContaining('relation'));
  });

  it('shows a fixed text for any other status and hides the server text', async () => {
    mocks.startDraftTestRun.mockReturnValue(fail({ status: 500, data: { error: 'trace of the server' } }));
    const result = setup();

    await act(() => result.current.start());

    expect(mocks.toastError).toHaveBeenCalledWith('Failed to start the test run');
  });

  it('names the started run in the page URL and keeps the other search and the state of the page', async () => {
    mocks.startDraftTestRun.mockReturnValue(ok());
    const result = setupWithLocation();

    await act(() => result.current.start());

    expect(result.current.location.search).toBe('?viewMode=owner&test_run_id=31');
    expect(result.current.location.state).toEqual({ returnTo: '/agents' });
  });

  it('opens the active Test run of the caller instead of showing an error', async () => {
    mocks.startDraftTestRun.mockReturnValue(
      fail({ status: 409, data: { code: 'run_active', error: 'A test run is active', active_run_id: 27 } }),
    );
    const result = setupWithLocation();

    await act(() => result.current.start());

    expect(result.current.location.search).toContain('test_run_id=27');
    expect(mocks.toastInfo).toHaveBeenCalledWith('You already have an active Test run of this agent');
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it('does not claim the active run of an index, which may belong to someone else', async () => {
    mocks.startDraftTestRun.mockReturnValue(
      fail({
        status: 409,
        data: { code: 'run_active', error: 'A run of this index is active', active_run_id: 27 },
      }),
    );
    const result = setupWithLocation({
      ...schedule,
      entity_type: 'toolkit_index',
      application_id: null,
      toolkit_id: 5,
      index_name: 'docs',
    });

    await act(() => result.current.start());

    expect(result.current.location.search).not.toContain('test_run_id');
    expect(mocks.toastError).toHaveBeenCalledWith('A run of this index is active');
  });

  it('leaves the URL alone when the user left the page while the run was starting', async () => {
    let finish;
    mocks.startDraftTestRun.mockReturnValue({ unwrap: () => new Promise(resolve => (finish = resolve)) });
    const result = setupWithLocation();
    const before = window.location.href;

    try {
      let started;
      act(() => {
        started = result.current.start();
      });
      window.history.replaceState({}, '', '/another-page');
      await act(async () => {
        finish({ run_id: 31 });
        await started;
      });
    } finally {
      window.history.replaceState({}, '', before);
    }

    expect(result.current.location.search).toBe('?viewMode=owner');
  });
});
