// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useFieldApplyFlags } from '../useFieldApplyFlags.hooks';

const DEFAULTS = { name: true, description: true };

describe('useFieldApplyFlags', () => {
  it('starts with the default flags', () => {
    const { result } = renderHook(() => useFieldApplyFlags(DEFAULTS));
    expect(result.current.fieldApplyFlags).toEqual(DEFAULTS);
  });

  it('toggles one flag without touching the others', () => {
    const { result } = renderHook(() => useFieldApplyFlags(DEFAULTS));
    act(() => result.current.handleToggleField('name'));
    expect(result.current.fieldApplyFlags).toEqual({ name: false, description: true });
  });

  it('resets every flag to the defaults', () => {
    const { result } = renderHook(() => useFieldApplyFlags(DEFAULTS));
    act(() => result.current.handleToggleField('name'));
    act(() => result.current.handleToggleField('description'));
    act(() => result.current.resetFieldApplyFlags());
    expect(result.current.fieldApplyFlags).toEqual(DEFAULTS);
  });

  it('keeps the same callbacks between renders', () => {
    const { result, rerender } = renderHook(() => useFieldApplyFlags(DEFAULTS));
    const { handleToggleField, resetFieldApplyFlags } = result.current;
    rerender();
    expect(result.current.handleToggleField).toBe(handleToggleField);
    expect(result.current.resetFieldApplyFlags).toBe(resetFieldApplyFlags);
  });
});
