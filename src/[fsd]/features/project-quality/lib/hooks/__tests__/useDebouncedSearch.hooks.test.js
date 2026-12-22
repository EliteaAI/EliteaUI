// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useDebouncedSearch } from '../useDebouncedSearch.hooks';

describe('useDebouncedSearch', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows the typing at once and commits it after a pause', () => {
    const onCommit = vi.fn();
    const { result } = renderHook(() => useDebouncedSearch('', onCommit));
    act(() => result.current.setText('bot'));
    expect(result.current.text).toBe('bot');
    expect(onCommit).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(400));
    expect(onCommit).toHaveBeenCalledWith('bot');
  });

  it('follows the address when it changes by itself', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedSearch(value, vi.fn()), {
      initialProps: { value: 'a' },
    });
    rerender({ value: '' });
    expect(result.current.text).toBe('');
  });
});
