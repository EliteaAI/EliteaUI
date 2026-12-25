// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, renderHook } from '@testing-library/react';

import { useOpenScheduleNested } from '../useOpenScheduleNested.hooks';

const mocks = vi.hoisted(() => ({ navigate: vi.fn(), search: '?viewMode=owner' }));

vi.mock('react-router-dom', () => ({
  useNavigate: () => mocks.navigate,
  useLocation: () => ({ pathname: '/pipelines/all/9', search: mocks.search }),
}));
vi.mock('@/common/constants', () => ({ SearchParams: { VersionId: 'versionId', TestRunId: 'test_run_id' } }));

describe('useOpenScheduleNested', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.search = '?viewMode=owner';
  });

  it('keeps the editor view mode, adds the schedule version and comes back to the editor', () => {
    const { result } = renderHook(() => useOpenScheduleNested());
    result.current({ pathname: '/pipelines/all/9/schedules/77' }, 5);

    expect(mocks.navigate).toHaveBeenCalledWith(
      { pathname: '/pipelines/all/9/schedules/77', search: '?viewMode=owner&versionId=5' },
      { state: { returnTo: '/pipelines/all/9?viewMode=owner' } },
    );
  });

  it('lets the params of the link win over the editor search', () => {
    const { result } = renderHook(() => useOpenScheduleNested());
    result.current({ pathname: '/runs', search: '?viewMode=public&tab=runs' });

    expect(mocks.navigate.mock.calls[0][0].search).toBe('?viewMode=public&tab=runs');
  });

  it('does not carry the Test run of one schedule to the page of another', () => {
    mocks.search = '?viewMode=owner&test_run_id=31';
    const { result } = renderHook(() => useOpenScheduleNested());
    result.current({ pathname: '/pipelines/all/9/schedules/78' }, 5);

    expect(mocks.navigate.mock.calls[0][0].search).toBe('?viewMode=owner&versionId=5');
  });
});
