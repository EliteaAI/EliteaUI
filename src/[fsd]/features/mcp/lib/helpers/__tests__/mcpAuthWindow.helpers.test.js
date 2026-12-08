import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { watchAuthPopupClosed } from '@/[fsd]/features/mcp/lib/helpers/mcpAuthWindow.helpers';

describe('watchAuthPopupClosed', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('calls back once, and only after the popup reads closed', () => {
    const popup = { closed: false };
    const onClosed = vi.fn();
    watchAuthPopupClosed(popup, onClosed);

    vi.advanceTimersByTime(3000);
    expect(onClosed).not.toHaveBeenCalled();

    popup.closed = true;
    vi.advanceTimersByTime(3000);
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it('never calls back after stop', () => {
    const popup = { closed: false };
    const onClosed = vi.fn();
    const stop = watchAuthPopupClosed(popup, onClosed);

    stop();
    popup.closed = true;
    vi.advanceTimersByTime(3000);

    expect(onClosed).not.toHaveBeenCalled();
  });
});
