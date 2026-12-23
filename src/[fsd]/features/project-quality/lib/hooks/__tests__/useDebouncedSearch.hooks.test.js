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

  it('does not write the old text back when the address changes by itself (Back)', () => {
    const onCommit = vi.fn();
    const { result, rerender } = renderHook(({ value }) => useDebouncedSearch(value, onCommit), {
      initialProps: { value: '' },
    });
    // the user types «abc»; after the pause it is written to the address
    act(() => result.current.setText('abc'));
    act(() => vi.advanceTimersByTime(400));
    expect(onCommit).toHaveBeenCalledTimes(1);
    rerender({ value: 'abc' });
    onCommit.mockClear();

    // Back: the address becomes empty by itself
    rerender({ value: '' });
    act(() => vi.advanceTimersByTime(400));

    expect(onCommit).not.toHaveBeenCalled();
    expect(result.current.text).toBe('');
  });

  it('still commits what the user types after the address changed by itself', () => {
    const onCommit = vi.fn();
    const { result, rerender } = renderHook(({ value }) => useDebouncedSearch(value, onCommit), {
      initialProps: { value: 'abc' },
    });
    rerender({ value: '' });
    act(() => result.current.setText('xyz'));
    act(() => vi.advanceTimersByTime(400));
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith('xyz');
  });

  it('commits the same text again after the user typed it a second time', () => {
    const onCommit = vi.fn();
    const { result, rerender } = renderHook(({ value }) => useDebouncedSearch(value, onCommit), {
      initialProps: { value: '' },
    });
    act(() => result.current.setText('abc'));
    act(() => vi.advanceTimersByTime(400));
    rerender({ value: 'abc' });
    // Back clears the box; the user types the same word again
    rerender({ value: '' });
    onCommit.mockClear();
    act(() => result.current.setText('abc'));
    act(() => vi.advanceTimersByTime(400));
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith('abc');
  });

  it('commits clearing the box, and only once', () => {
    const onCommit = vi.fn();
    const { result, rerender } = renderHook(({ value }) => useDebouncedSearch(value, onCommit), {
      initialProps: { value: 'abc' },
    });
    act(() => result.current.setText(''));
    act(() => vi.advanceTimersByTime(400));
    rerender({ value: 'abc' });
    act(() => vi.advanceTimersByTime(400));
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith('');
  });

  it('follows the address when it changes by itself', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedSearch(value, vi.fn()), {
      initialProps: { value: 'a' },
    });
    rerender({ value: '' });
    expect(result.current.text).toBe('');
  });
});
