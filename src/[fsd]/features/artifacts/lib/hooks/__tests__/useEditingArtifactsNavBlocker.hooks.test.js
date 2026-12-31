// @vitest-environment jsdom
import { createElement } from 'react';

import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';

import settingsReducer from '@/slices/settings';
import { configureStore } from '@reduxjs/toolkit';
import { act, renderHook } from '@testing-library/react';

import { useEditingArtifactsNavBlocker } from '../useEditingArtifactsNavBlocker.hooks';

// The settings slice listens to endpoints other modules inject; the nav blocker state under test needs none of them
vi.mock('@/api/eliteaApi.js', () => {
  const endpoint = { matchFulfilled: () => false };

  return {
    eliteaApi: {
      endpoints: new Proxy({}, { get: () => endpoint }),
    },
  };
});

const renderBlocker = () => {
  const store = configureStore({
    reducer: { settings: settingsReducer },
    middleware: getDefaultMiddleware => getDefaultMiddleware({ serializableCheck: false }),
  });
  const wrapper = ({ children }) => createElement(Provider, { store }, children);

  return { store, ...renderHook(() => useEditingArtifactsNavBlocker(), { wrapper }) };
};

const navBlocker = store => store.getState().settings.navBlocker;

describe('useEditingArtifactsNavBlocker unsaved changes', () => {
  it('starts clean', () => {
    const { result } = renderBlocker();

    expect(result.current.hasUnsavedArtifactChanges).toBe(false);
  });

  it('shares the unsaved state reported by the preview through the nav blocker store', () => {
    const { result, store } = renderBlocker();

    act(() => result.current.setPreviewingArtifact({ name: 'report.html', bucket: 'qa' }));
    act(() => result.current.onArtifactUnsavedChangesUpdate(true));

    expect(result.current.hasUnsavedArtifactChanges).toBe(true);
    expect(navBlocker(store).isEditingArtifact).toBe(true);
    expect(navBlocker(store).hasUnsavedArtifactChanges).toBe(true);
  });

  it('coerces a falsy report to a clean state', () => {
    const { result } = renderBlocker();

    act(() => result.current.onArtifactUnsavedChangesUpdate(true));
    act(() => result.current.onArtifactUnsavedChangesUpdate(''));

    expect(result.current.hasUnsavedArtifactChanges).toBe(false);
  });

  it('resets to clean when another file is previewed', () => {
    const { result } = renderBlocker();

    act(() => result.current.setPreviewingArtifact({ name: 'report.html', bucket: 'qa' }));
    act(() => result.current.onArtifactUnsavedChangesUpdate(true));
    act(() => result.current.setPreviewingArtifact({ name: 'notes.md', bucket: 'qa' }));

    expect(result.current.hasUnsavedArtifactChanges).toBe(false);
  });

  it('resets to clean when the preview closes', () => {
    const { result, store } = renderBlocker();

    act(() => result.current.setPreviewingArtifact({ name: 'report.html', bucket: 'qa' }));
    act(() => result.current.onArtifactUnsavedChangesUpdate(true));
    act(() => result.current.setPreviewingArtifact(null));

    expect(result.current.hasUnsavedArtifactChanges).toBe(false);
    expect(navBlocker(store).isEditingArtifact).toBe(false);
    expect(navBlocker(store).hasUnsavedArtifactChanges).toBe(false);
  });
});
