import { useEffect, useState } from 'react';

import { useDebounceValue } from '@/[fsd]/shared/lib/hooks';

const SEARCH_DEBOUNCE_MS = 300;

// A search box whose value lives in the address: typing is shown at once and written to the address after a pause;
// when the address changes by itself (Back, a link) the box follows it.
export const useDebouncedSearch = (value, onCommit) => {
  const [text, setText] = useState(value);
  const debounced = useDebounceValue(text.trim(), SEARCH_DEBOUNCE_MS);

  useEffect(() => {
    setText(previous => (previous.trim() === value ? previous : value));
  }, [value]);

  useEffect(() => {
    if (debounced !== value && debounced === text.trim()) onCommit(debounced);
  }, [debounced, value, text, onCommit]);

  return { text, setText };
};
