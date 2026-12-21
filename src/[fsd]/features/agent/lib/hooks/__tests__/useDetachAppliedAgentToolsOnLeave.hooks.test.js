// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useDetachAppliedAgentToolsOnLeave } from '../useDetachAppliedAgentToolsOnLeave.hooks';

const mocks = vi.hoisted(() => ({
  entries: [],
  removed: [],
  reattach: vi.fn(),
  dispatch: vi.fn(),
  detach: vi.fn(),
  store: { getState: () => ({}) },
}));

vi.mock('react-redux', () => ({
  useDispatch: () => mocks.dispatch,
  useStore: () => mocks.store,
}));
vi.mock('@/[fsd]/features/agent/model', () => ({
  agentAppliedAttachmentsActions: {
    removeAppliedAttachmentsOfVersion: versionId => ({ type: 'remove', payload: versionId }),
  },
  selectAppliedAttachmentsOfVersion: (state, versionId) =>
    mocks.entries.filter(entry => entry.versionId === versionId),
  selectRemovedAttachmentsOfVersion: (state, versionId) =>
    mocks.removed.filter(entry => entry.versionId === versionId),
}));
vi.mock('../useReattachAgentAttachments.hooks', () => ({
  useReattachAgentAttachments: () => mocks.reattach,
}));
vi.mock('../useDetachAgentAttachments.hooks', () => ({
  useDetachAgentAttachments: () => mocks.detach,
}));

const entry = { kind: 'toolkit', toolkitId: 8, entityId: 2, versionId: 50 };

describe('useDetachAppliedAgentToolsOnLeave', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.removed = [];
    mocks.entries = [entry, { ...entry, toolkitId: 9, versionId: 51 }];
  });

  it('detaches what Apply attached to the open version when the page is left', () => {
    const { unmount } = renderHook(() => useDetachAppliedAgentToolsOnLeave(50));
    expect(mocks.detach).not.toHaveBeenCalled();

    unmount();

    expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'remove', payload: 50 });
    expect(mocks.detach).toHaveBeenCalledWith([entry]);
  });

  it('attaches again what Apply removed from the open version when the page is left', () => {
    const removed = { kind: 'skill', skillId: 4, skillProjectId: 3, skillVersionId: 9, versionId: 50 };
    mocks.entries = [];
    mocks.removed = [removed];
    const { unmount } = renderHook(() => useDetachAppliedAgentToolsOnLeave(50));

    unmount();

    expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'remove', payload: 50 });
    expect(mocks.reattach).toHaveBeenCalledWith([removed]);
  });

  it('does nothing when Apply attached nothing to the open version', () => {
    mocks.entries = [];
    const { unmount } = renderHook(() => useDetachAppliedAgentToolsOnLeave(50));

    unmount();

    expect(mocks.dispatch).not.toHaveBeenCalled();
    expect(mocks.detach).not.toHaveBeenCalled();
  });

  it('detaches the version that was open when another version is opened', () => {
    const { rerender } = renderHook(({ versionId }) => useDetachAppliedAgentToolsOnLeave(versionId), {
      initialProps: { versionId: 50 },
    });

    rerender({ versionId: 51 });

    expect(mocks.detach).toHaveBeenCalledTimes(1);
    expect(mocks.detach).toHaveBeenCalledWith([entry]);
  });

  it('does not detach while the agent loads again (no version id for a moment)', () => {
    const { rerender, unmount } = renderHook(
      ({ versionId }) => useDetachAppliedAgentToolsOnLeave(versionId),
      {
        initialProps: { versionId: 50 },
      },
    );

    rerender({ versionId: undefined });
    rerender({ versionId: 50 });
    expect(mocks.detach).not.toHaveBeenCalled();

    unmount();
    expect(mocks.detach).toHaveBeenCalledTimes(1);
  });

  it('does not detach before anything is open', () => {
    const { unmount } = renderHook(() => useDetachAppliedAgentToolsOnLeave(undefined));

    unmount();

    expect(mocks.detach).not.toHaveBeenCalled();
  });
});
