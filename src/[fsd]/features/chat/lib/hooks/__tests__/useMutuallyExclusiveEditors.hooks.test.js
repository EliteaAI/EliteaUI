// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useMutuallyExclusiveEditors } from '../useMutuallyExclusiveEditors.hooks';

const navBlockerState = vi.hoisted(() => ({ current: {} }));

vi.mock('@/hooks/useNavBlocker', () => ({
  default: () => navBlockerState.current,
}));

const setNavBlocker = (overrides = {}) => {
  navBlockerState.current = {
    isEditingCanvas: false,
    isEditingAgent: false,
    isEditingToolkit: false,
    isEditingPipeline: false,
    isEditingArtifact: false,
    isEditingSkill: false,
    isEditingProjectContext: false,
    ...overrides,
  };
};

describe('useMutuallyExclusiveEditors artifact preview', () => {
  const onShowArtifactEditor = vi.fn();
  const onCloseArtifactEditor = vi.fn();
  const onShowCanvasEditor = vi.fn();

  const renderEditors = (props = {}) =>
    renderHook(() =>
      useMutuallyExclusiveEditors({
        onShowArtifactEditor,
        onCloseArtifactEditor,
        onShowCanvasEditor,
        ...props,
      }),
    );

  beforeEach(() => {
    vi.clearAllMocks();
    setNavBlocker();
  });

  it('opens another artifact without a warning when the open preview has no unsaved changes', () => {
    setNavBlocker({ isEditingArtifact: true });
    const { result } = renderEditors({ hasUnsavedArtifactChanges: false });

    act(() => result.current.onEditArtifact({ name: 'notes.md' }));

    expect(result.current.openEditingAlert).toBe(false);
    expect(onShowArtifactEditor).toHaveBeenCalledWith({ name: 'notes.md' });
  });

  it('warns before opening another artifact when the open preview has unsaved changes', () => {
    setNavBlocker({ isEditingArtifact: true });
    const { result } = renderEditors({ hasUnsavedArtifactChanges: true });

    act(() => result.current.onEditArtifact({ name: 'notes.md' }));

    expect(result.current.openEditingAlert).toBe(true);
    expect(onShowArtifactEditor).not.toHaveBeenCalled();
  });

  it('closes a clean artifact preview instead of warning when another editor opens', () => {
    setNavBlocker({ isEditingArtifact: true });
    const { result } = renderEditors({ hasUnsavedArtifactChanges: false });

    act(() => result.current.onEditCanvas({}, {}));

    expect(result.current.openEditingAlert).toBe(false);
    expect(onCloseArtifactEditor).toHaveBeenCalledTimes(1);
    expect(onShowCanvasEditor).toHaveBeenCalledTimes(1);
  });

  it('still warns when a different editor is open', () => {
    setNavBlocker({ isEditingAgent: true });
    const { result } = renderEditors();

    act(() => result.current.onEditArtifact({ name: 'notes.md' }));

    expect(result.current.openEditingAlert).toBe(true);
  });
});
