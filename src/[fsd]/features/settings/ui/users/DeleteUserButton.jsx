import { memo, useCallback, useState } from 'react';

import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import { Box, IconButton } from '@mui/material';

import Tooltip from '@/ComponentsLib/Tooltip';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { Modal } from '@/[fsd]/shared/ui';
import { useUserDeleteMutation } from '@/api/admin';
import { PRIVATE_PROJECT_NAME } from '@/common/constants';
import { buildErrorMessage } from '@/common/utils';
import { StyledCircleProgress } from '@/components/Chat/StyledComponents';
import DeleteIcon from '@/components/Icons/DeleteIcon';
import RouteDefinitions from '@/routes';
import { actions as settingsActions } from '@/slices/settings.js';

const DeleteUserButton = memo(props => {
  const { users, disabled, setSelectedUsers, useSecondaryButton = false, testId, tooltip, leave } = props;
  const styles = deleteUserButtonStyles(disabled, useSecondaryButton);
  const { toastError, toastSuccess } = useToast();
  const projectId = useSelectedProjectId();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { id: currentUserId, personal_project_id: privateProjectId } = useSelector(state => state.user);
  const [openAlert, setOpenAlert] = useState(false);

  const [deleteUser, { isLoading }] = useUserDeleteMutation();
  const onClickDelete = useCallback(() => {
    setOpenAlert(true);
  }, []);

  const onCloseAlert = useCallback(() => {
    setOpenAlert(false);
  }, []);

  // The users list is refreshed by the mutation's tag invalidation, no manual refetch needed
  const onConfirmAlert = useCallback(async () => {
    onCloseAlert();
    const removesSelf = users.some(({ id }) => Number(id) === Number(currentUserId));
    try {
      await deleteUser({
        projectId,
        removesSelf,
        leave,
        params: {
          ids: users.map(({ id }) => id),
        },
      }).unwrap();
    } catch (err) {
      toastError(buildErrorMessage(err));
      return;
    }

    // Removing only yourself needs no toast: leaving the project is the confirmation
    if (!removesSelf || users.length > 1) {
      toastSuccess(
        users.length > 1
          ? 'The selected users have been successfully deleted.'
          : `The ${users[0]?.name || 'user'} user has been successfully deleted.`,
      );
    }
    setSelectedUsers?.([]);

    if (removesSelf) {
      // The user no longer belongs to this project, so leave it for the private one. Replace the history
      // entry so Back does not return to a page the user can no longer open.
      if (privateProjectId) {
        dispatch(settingsActions.setProject({ id: privateProjectId, name: PRIVATE_PROJECT_NAME }));
      }
      navigate(RouteDefinitions.SettingsProjectGeneral, { replace: true });
    }
  }, [
    currentUserId,
    deleteUser,
    dispatch,
    leave,
    navigate,
    onCloseAlert,
    privateProjectId,
    projectId,
    users,
    toastSuccess,
    toastError,
    setSelectedUsers,
  ]);

  return (
    <>
      <Tooltip
        title={tooltip || (leave ? 'Leave project' : 'Delete user')}
        placement="top"
      >
        <Box
          component="span"
          sx={styles.tooltipAnchor}
        >
          <IconButton
            data-testid={testId}
            sx={styles.iconButton}
            variant="elitea"
            color={useSecondaryButton ? 'secondary' : 'tertiary'}
            aria-label={leave ? 'leave project' : 'delete user'}
            onClick={onClickDelete}
            disabled={disabled || isLoading}
          >
            <DeleteIcon sx={styles.deleteIcon} />
            {isLoading && <StyledCircleProgress />}
          </IconButton>
        </Box>
      </Tooltip>
      <Modal.DeleteEntityModal
        open={openAlert}
        onClose={onCloseAlert}
        onConfirm={onConfirmAlert}
        textContent={
          leave
            ? 'Are you sure to leave this project'
            : users.length > 1
              ? 'Are you sure to delete the selected users'
              : 'Are you sure to delete the selected user '
        }
        name={leave || users.length > 1 ? '' : users[0]?.name || ''}
        inlineExtraContent="?"
      />
    </>
  );
});

DeleteUserButton.displayName = 'DeleteUserButton';

/** @type {MuiSx} */
const deleteUserButtonStyles = disabled => ({
  // A disabled button ignores the pointer, so this wrapper must cover exactly the button for the tooltip to open
  tooltipAnchor: {
    display: 'inline-flex',
  },
  iconButton: {
    marginLeft: 0,
    '& svg': {
      fill: ({ palette }) => (!disabled ? palette.icon.default : palette.icon.disabled),
    },
  },
  deleteIcon: {
    fontSize: '1rem',
  },
});

export default DeleteUserButton;
