// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

const state = vi.hoisted(() => ({ permitted: true, files: [], error: undefined, queryCalls: [] }));

vi.mock('@/[fsd]/features/skill/api', () => ({
  useSkillVersionFilesQuery: (scope, options) => {
    state.queryCalls.push({ scope, options });
    return {
      currentData: options.skip ? undefined : state.files,
      error: options.skip ? undefined : state.error,
    };
  },
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 2 }));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({ checkPermission: () => state.permitted }),
}));
vi.mock('@/common/constants', async importOriginal => ({
  ...(await importOriginal()),
  PUBLIC_PROJECT_ID: 1,
}));

const { useSkillEditorFiles } = await import('../useSkillEditorFiles.hooks');

const details = status => ({ id: 7, version_details: { id: 70, status } });
const lastQuery = () => state.queryCalls[state.queryCalls.length - 1];

describe('useSkillEditorFiles', () => {
  beforeEach(() => {
    state.permitted = true;
    state.files = [{ path: 'FORMS.md' }];
    state.error = undefined;
    state.queryCalls = [];
  });

  it('passes on why the files could not be read', () => {
    state.files = undefined;
    state.error = { status: 403 };
    const { result } = renderHook(() =>
      useSkillEditorFiles({ details: details('published'), isPublic: true }),
    );
    expect(result.current.error).toEqual({ status: 403 });
    expect(result.current.files).toEqual([]);
  });

  it('reads the files of the participant version in the chat project', () => {
    const { result } = renderHook(() => useSkillEditorFiles({ details: details('draft'), isPublic: false }));
    expect(lastQuery().scope).toEqual({ projectId: 2, skillId: 7, versionId: 70, isPublic: false });
    expect(result.current.files).toEqual([{ path: 'FORMS.md' }]);
    expect(result.current.readOnly).toBe(false);
  });

  it('reads a catalog skill from the public project, read only', () => {
    const { result } = renderHook(() =>
      useSkillEditorFiles({ details: details('published'), isPublic: true }),
    );
    expect(lastQuery().scope).toEqual({ projectId: 1, skillId: 7, versionId: 70, isPublic: true });
    expect(result.current.readOnly).toBe(true);
  });

  it.each(['published', 'embedded'])('keeps a %s version read only', status => {
    const { result } = renderHook(() => useSkillEditorFiles({ details: details(status), isPublic: false }));
    expect(result.current.readOnly).toBe(true);
  });

  it('keeps files read only without the right to update skills', () => {
    state.permitted = false;
    const { result } = renderHook(() => useSkillEditorFiles({ details: details('draft'), isPublic: false }));
    expect(result.current.readOnly).toBe(true);
  });

  it('asks for nothing until the version is known, and allows no change meanwhile', () => {
    const { result } = renderHook(() => useSkillEditorFiles({ details: undefined, isPublic: false }));
    expect(lastQuery().options.skip).toBe(true);
    expect(result.current.files).toEqual([]);
    expect(result.current.isLoading).toBe(true);
    expect(result.current.readOnly).toBe(true);
  });

  it('allows no change while the list of the version is loading', () => {
    state.files = undefined;
    const { result } = renderHook(() => useSkillEditorFiles({ details: details('draft'), isPublic: false }));
    expect(result.current.isLoading).toBe(true);
    expect(result.current.readOnly).toBe(true);
  });

  it('stops waiting and says why when the skill itself could not be loaded', () => {
    const { result } = renderHook(() =>
      useSkillEditorFiles({ details: undefined, detailsError: { status: 404 }, isPublic: false }),
    );
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toEqual({ status: 404 });
    expect(result.current.readOnly).toBe(true);
  });

  it('keeps the files of the details it still holds when a refetch of the details fails', () => {
    const { result } = renderHook(() =>
      useSkillEditorFiles({ details: details('draft'), detailsError: { status: 500 }, isPublic: false }),
    );
    expect(result.current.error).toBeUndefined();
    expect(result.current.files).toEqual([{ path: 'FORMS.md' }]);
    expect(result.current.readOnly).toBe(false);
  });

  it('allows no change when the list could not be read', () => {
    state.files = undefined;
    state.error = { status: 500 };
    const { result } = renderHook(() => useSkillEditorFiles({ details: details('draft'), isPublic: false }));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.readOnly).toBe(true);
  });
});
