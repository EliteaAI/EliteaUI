import { useEffect, useState } from 'react';

const isVisible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';

// Whether the browser tab is in front. RTK Query's `skipPollingIfUnfocused` only works once the store
// calls `setupListeners`, which this app does not, so a poll gates on this instead.
export const usePageVisible = () => {
  const [visible, setVisible] = useState(isVisible);

  useEffect(() => {
    const onChange = () => setVisible(isVisible());
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  return visible;
};
