import { memo, useCallback } from 'react';

import { ModalConstants } from '@/[fsd]/shared/lib/constants';
import { Input, Modal } from '@/[fsd]/shared/ui';

/**
 * Asks for the name of a new version before an Edit with AI window saves its changes as a version.
 * Shared by the agent and pipeline windows; the caller owns the state and closes the window.
 *
 * Enter confirms when the name is not blank. While `isSaving` the dialog cannot be closed.
 */
const VersionNameDialog = memo(props => {
  const {
    open,
    title = 'Create version',
    name,
    onNameChange,
    onConfirm,
    onCancel,
    isSaving = false,
    closeButtonTestId,
    cancelButtonTestId,
    confirmButtonTestId,
    inputTestId,
  } = props;

  const hasName = Boolean(name.trim());

  const handleKeyDown = useCallback(
    e => {
      if (e.key === 'Enter' && hasName) {
        e.preventDefault();
        onConfirm();
      }
    },
    [hasName, onConfirm],
  );

  return (
    <Modal.BaseModal
      open={open}
      variant={ModalConstants.MODAL_VARIANT.simple}
      titleIcon={ModalConstants.MODAL_ICON_TYPE.success}
      title={title}
      onClose={isSaving ? undefined : onCancel}
      onConfirm={onConfirm}
      confirmButtonText="Save"
      confirming={!hasName || isSaving}
      onKeyDown={handleKeyDown}
      closeButtonTestId={closeButtonTestId}
      cancelButtonTestId={cancelButtonTestId}
      confirmButtonTestId={confirmButtonTestId}
      content={
        <Input.InputBase
          label="Name"
          value={name}
          onChange={e => onNameChange(e.target.value)}
          inputProps={{ maxLength: 255, ...(inputTestId ? { 'data-testid': inputTestId } : {}) }}
          autoFocus
        />
      }
    />
  );
});

VersionNameDialog.displayName = 'VersionNameDialog';

export default VersionNameDialog;
