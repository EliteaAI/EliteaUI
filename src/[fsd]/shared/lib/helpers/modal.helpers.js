export const getContentPadding = (isFullscreen, isSimple) => {
  if (isFullscreen) return '0 !important';
  if (isSimple) return '0 1.5rem 0.25rem !important';
  return '1.5rem !important';
};

const MODAL_CLASS_NAMES = ['MuiDialog-root', 'MuiModal-root'];

/**
 * True when the element is inside a modal window. A modal is portaled out of the popper that opened it, so
 * a press inside it has to be told apart from a press outside the app.
 */
export const isInsideModal = element => {
  let current = element;

  while (current) {
    if (
      MODAL_CLASS_NAMES.some(className => current.classList?.contains(className)) ||
      current.getAttribute?.('role') === 'dialog'
    )
      return true;

    current = current.parentElement;
  }

  return false;
};

// Not `[role="tooltip"]`: MUI Popper puts that role on every popper, including dropdown menus.
const TOOLTIP_POPPER_SELECTOR = '.MuiTooltip-popper';

/**
 * True when the element is inside an MUI tooltip. A tooltip is portaled to the document body, so it sits outside
 * the popper whose row opened it, yet an interactive one (such as a documentation link) still belongs to that popper.
 */
export const isInsideTooltip = element => Boolean(element?.closest?.(TOOLTIP_POPPER_SELECTOR));
