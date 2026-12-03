// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useLlmModelCatalogPrefill } from '../useLlmModelCatalogPrefill.hooks.js';

const baseProps = overrides => ({
  catalogEntry: null,
  storedCatalogEntry: null,
  isCatalogPending: false,
  isEditing: false,
  isModelNameFocused: false,
  initialName: undefined,
  settings: {},
  settledName: undefined,
  editSetting: vi.fn(),
  ...overrides,
});

describe('useLlmModelCatalogPrefill', () => {
  it('does not crash when a new model opens with the catalog already loaded and no name yet', () => {
    const { result } = renderHook(props => useLlmModelCatalogPrefill(props), { initialProps: baseProps() });

    expect(result.current.isCatalogFillPending).toBe(false);
  });

  it('does not crash when the model name is focused before any name is typed', () => {
    expect(() =>
      renderHook(props => useLlmModelCatalogPrefill(props), {
        initialProps: baseProps({ isModelNameFocused: true }),
      }),
    ).not.toThrow();
  });
});
