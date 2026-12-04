import { useEffect } from 'react';

import { ModalHelpers } from '@/[fsd]/shared/lib/helpers';

/**
 * Closes a popper when a press lands outside it.
 *
 * Listens for pointerdown in the capture phase, which runs before any click handler. A click whose propagation is
 * stopped (such as a row's "⋮" menu) never reaches a click-away listener, so the popper would stay open above the
 * window that click opens. The anchor is ignored so its own click handler can toggle the popper, presses inside
 * a modal are ignored so a dialog opened from the popper keeps working, and presses inside a tooltip are ignored so
 * an interactive tooltip (such as a documentation link) stays usable.
 *
 * `anchorEl` and `onAway` should be stable between renders, because they are re-subscribed when they change.
 */
export const usePointerDownAway = ({ open, anchorEl, contentRef, onAway }) => {
  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = event => {
      const { target } = event;

      if (
        contentRef?.current?.contains(target) ||
        anchorEl?.contains(target) ||
        ModalHelpers.isInsideModal(target) ||
        ModalHelpers.isInsideTooltip(target)
      )
        return;

      onAway?.(event);
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [open, anchorEl, contentRef, onAway]);
};
