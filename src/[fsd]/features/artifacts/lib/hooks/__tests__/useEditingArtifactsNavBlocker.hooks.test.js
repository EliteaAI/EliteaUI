// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useEditingArtifactsNavBlocker } from '../useEditingArtifactsNavBlocker.hooks';

const setArtifactEditingBlockNav = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useNavBlocker', () => ({
  default: () => ({ setArtifactEditingBlockNav }),
}));

describe('useEditingArtifactsNavBlocker unsaved changes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('starts clean', () => {
    const { result } = renderHook(() => useEditingArtifactsNavBlocker());

    expect(result.current.hasUnsavedArtifactChanges).toBe(false);
  });

  it('tracks the unsaved state reported by the preview', () => {
    const { result } = renderHook(() => useEditingArtifactsNavBlocker());

    act(() => result.current.setPreviewingArtifact({ name: 'report.html', bucket: 'qa' }));
    act(() => result.current.onArtifactUnsavedChangesUpdate(true));

    expect(result.current.hasUnsavedArtifactChanges).toBe(true);
  });

  it('coerces a falsy report to a clean state', () => {
    const { result } = renderHook(() => useEditingArtifactsNavBlocker());

    act(() => result.current.onArtifactUnsavedChangesUpdate(true));
    act(() => result.current.onArtifactUnsavedChangesUpdate(''));

    expect(result.current.hasUnsavedArtifactChanges).toBe(false);
  });

  it('resets to clean when another file is previewed', () => {
    const { result } = renderHook(() => useEditingArtifactsNavBlocker());

    act(() => result.current.setPreviewingArtifact({ name: 'report.html', bucket: 'qa' }));
    act(() => result.current.onArtifactUnsavedChangesUpdate(true));
    act(() => result.current.setPreviewingArtifact({ name: 'notes.md', bucket: 'qa' }));

    expect(result.current.hasUnsavedArtifactChanges).toBe(false);
  });

  it('resets to clean when the preview closes', () => {
    const { result } = renderHook(() => useEditingArtifactsNavBlocker());

    act(() => result.current.setPreviewingArtifact({ name: 'report.html', bucket: 'qa' }));
    act(() => result.current.onArtifactUnsavedChangesUpdate(true));
    act(() => result.current.setPreviewingArtifact(null));

    expect(result.current.hasUnsavedArtifactChanges).toBe(false);
    expect(result.current.isEditingArtifact).toBe(false);
  });
});
