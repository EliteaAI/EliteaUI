import { useCallback, useEffect, useRef, useState } from 'react';

import { useDebounceValue } from '@/[fsd]/shared/lib/hooks';

const SEARCH_DEBOUNCE_MS = 300;

// A search box whose value lives in the address: typing is shown at once and written to the address after a pause;
// when the address changes by itself (Back, a link) the box follows it.
// Only what the user typed is ever written back. The text that follows the address is not typed, so the pause that
// still holds the old text can never put it back into the address and undo the navigation.
export const useDebouncedSearch = (value, onCommit) => {
  const [text, setText] = useState(value);
  // the text the user typed and has not been written yet; null when there is nothing to write
  const typed = useRef(null);
  const debounced = useDebounceValue(text.trim(), SEARCH_DEBOUNCE_MS);

  const handleChange = useCallback(next => {
    typed.current = typeof next === 'function' ? next(typed.current ?? '') : next;
    setText(next);
  }, []);

  // The address changed by itself: follow it and forget what was typed but not written
  useEffect(() => {
    typed.current = null;
    setText(previous => (previous.trim() === value ? previous : value));
  }, [value]);

  useEffect(() => {
    if (typed.current === null || debounced !== typed.current.trim()) return;
    typed.current = null;
    if (debounced !== value) onCommit(debounced);
  }, [debounced, value, text, onCommit]);

  return { text, setText: handleChange };
};
