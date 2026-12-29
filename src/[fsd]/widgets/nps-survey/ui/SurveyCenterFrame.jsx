import { memo } from 'react';

import { Modal } from '@/[fsd]/shared/ui';

/**
 * Middle of the window over a dimmed page. No onClose is given on purpose: Escape and a click outside do
 * nothing, so the page stays blocked until the user submits or selects "Not now". The modal keeps the focus
 * inside the card and gives it back to the page when the card closes. The card brings its own look, so the
 * title bar and the panel styling of the modal are switched off here.
 */
const SurveyCenterFrame = memo(props => {
  const { open, children } = props;

  const styles = surveyCenterFrameStyles();

  return (
    <Modal.BaseModal
      open={open}
      ariaLabel="Survey"
      showCloseButton={false}
      hideSections
      content={children}
      sx={styles.paper}
      dialogSx={styles.content}
      data-testid="nps-survey-frame-center"
    />
  );
});

SurveyCenterFrame.displayName = 'SurveyCenterFrame';

/** @type {MuiSx} */
const surveyCenterFrameStyles = () => ({
  paper: {
    width: '42rem',
    maxWidth: 'calc(100vw - 2rem)',
    margin: '1rem',
    border: 'none',
    borderRadius: '1rem',
    background: 'transparent',
    boxShadow: 'none',
    overflow: 'visible',
    '& .MuiDialogTitle-root': {
      display: 'none',
    },
  },
  content: {
    width: '100%',
    maxHeight: 'none',
    // BaseModal sets its own padding with !important, so this has to carry it too
    padding: '0 !important',
    overflow: 'visible',
    overflowY: 'visible',
    background: 'transparent',
  },
});

export default SurveyCenterFrame;
