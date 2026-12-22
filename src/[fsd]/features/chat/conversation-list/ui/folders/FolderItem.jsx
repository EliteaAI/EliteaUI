import React, { memo, useCallback, useMemo, useState } from 'react';

import { useSelector } from 'react-redux';

import { Box, ClickAwayListener, useTheme } from '@mui/material';

import Tooltip from '@/ComponentsLib/Tooltip';
import { FolderAccordion, FolderAccordionItem } from '@/[fsd]/features/chat/conversation-list/ui';
import { AccordionConstants } from '@/[fsd]/shared/lib/constants';
import { Input } from '@/[fsd]/shared/ui';
import CheckedIcon from '@/assets/checked-icon.svg?react';
import {
  ConversationNameRegExp,
  FolderNameWarningMessage,
  MAX_CONVERSATION_LENGTH,
  PERMISSIONS,
} from '@/common/constants';
import CancelIcon from '@/components/Icons/CancelIcon';
import ChatIcon from '@/components/Icons/ChatIcon';
import DeleteIcon from '@/components/Icons/DeleteIcon';
import EditIcon from '@/components/Icons/EditIcon';
import FolderIcon from '@/components/Icons/FolderIcon.jsx';
import PinIcon from '@/components/Icons/PinIcon';
import useCheckPermission from '@/hooks/useCheckPermission';

import DraggableFolderItem from './DraggableFolderItem';
import DroppableFolderItem from './DroppableFolderItem';

const FolderItem = memo(props => {
  const {
    folder = {},
    isActive = false,
    onChangeActiveFolderName,
    onCreateFolder,
    onCancelCreateFolder,
    onEditFolder,
    onPinFolder,
    onDeleteFolder,
    renderConversationItem,
    moveTargetConversationToNewFolder,
    cancelMovingTargetConversationToNewFolder,
    containsActiveConversation,
    enableDragAndDrop = false,
    isDropDisabled = false,
    isDragDisabled = false,
    getDropAreaState,
    onLoadMoreInFolder,
    isLoadingMoreInFolder = false,
    onCreateConversationInFolder,
    folderExpansion,
  } = props;
  const { name, isNew: isNewFolder, owner_id } = folder;

  const theme = useTheme();

  const { checkPermission } = useCheckPermission();

  const { id: userId } = useSelector(state => state.user);

  const [folderName, setFolderName] = useState(name);
  const [isHovering, setIsHovering] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [isFolderEditing, setIsFolderEditing] = useState(isNewFolder);

  const isFolderNameValid = useMemo(() => ConversationNameRegExp.test(folderName ?? ''), [folderName]);

  const isFolderSaveEnabled = useMemo(
    () => isFolderNameValid && (isNewFolder || folderName !== name),
    [isFolderNameValid, isNewFolder, folderName, name],
  );

  const styles = folderItemStyles(isFolderSaveEnabled, isHovering || showMenu);

  const handleDeleteFolder = useCallback(async () => {
    onDeleteFolder(folder);
  }, [folder, onDeleteFolder]);

  const handleEditFolder = useCallback(() => {
    setIsFolderEditing(true);
  }, []);

  const handlePinFolder = useCallback(() => {
    onPinFolder(folder, !folder.meta?.is_pinned);
  }, [folder, onPinFolder]);

  const handleUnpinFolder = useCallback(() => {
    onPinFolder(folder, false);
  }, [folder, onPinFolder]);

  const handleExpandedChange = useCallback(
    expanded => folderExpansion?.set(folder.id, expanded),
    [folder.id, folderExpansion],
  );

  const handleCreateConversationInFolder = useCallback(() => {
    onCreateConversationInFolder?.(folder);
  }, [folder, onCreateConversationInFolder]);

  const menuItems = useMemo(() => {
    const items = [
      // Opening a new chat needs the chat page, so the item is offered there only
      onCreateConversationInFolder && {
        label: 'New chat',
        icon: (
          <ChatIcon
            sx={{ fontSize: '1rem' }}
            fill={
              userId == owner_id && checkPermission(PERMISSIONS.chat.create)
                ? theme.palette.icon.default
                : theme.palette.icon.disabled
            }
          />
        ),
        disabled: userId != owner_id || !checkPermission(PERMISSIONS.chat.create) || !!folder.isNew,
        onClick: handleCreateConversationInFolder,
      },
      {
        label: 'Rename',
        icon: (
          <EditIcon
            sx={{ fontSize: '1rem' }}
            fill={theme.palette.icon.default}
          />
        ),
        disabled: userId != owner_id || !checkPermission(PERMISSIONS.chat.folders.update),
        onClick: handleEditFolder,
      },
      {
        label: folder.meta?.is_pinned ? 'Unpin' : 'Pin on top',
        icon: <PinIcon sx={{ fontSize: '1rem' }} />,
        disabled: userId != owner_id || !checkPermission(PERMISSIONS.chat.folders.update),
        onClick: handlePinFolder,
      },
      {
        label: 'Delete',
        icon: (
          <DeleteIcon
            sx={{ fontSize: '1rem' }}
            fill={theme.palette.icon.default}
          />
        ),
        entityName: name,
        inlineExtraContent: " folder? It can't be restored.",
        shouldRequestInputName: false,
        alarm: true,
        disabled: userId != owner_id || !checkPermission(PERMISSIONS.chat.folders.delete),
        onConfirm: handleDeleteFolder,
      },
    ].filter(Boolean);

    return items;
  }, [
    onCreateConversationInFolder,
    theme.palette.icon.default,
    theme.palette.icon.disabled,
    userId,
    owner_id,
    checkPermission,
    handleDeleteFolder,
    handleEditFolder,
    handlePinFolder,
    handleCreateConversationInFolder,
    folder.meta?.is_pinned,
    folder.isNew,
    name,
  ]);

  const onMouseEnter = useCallback(() => setIsHovering(true), []);

  const onMouseLeave = useCallback(() => setIsHovering(false), []);

  const onCloseMenuList = useCallback(() => {
    setShowMenu(false);
    setIsHovering(false);
  }, []);

  const onShowMenuList = useCallback(() => {
    setShowMenu(true);
  }, []);

  const onChangeFolderName = useCallback(
    event => {
      const newName = event.target.value.slice(0, MAX_CONVERSATION_LENGTH);
      setFolderName(newName);
      if (isNewFolder) {
        onChangeActiveFolderName(newName);
      }
    },
    [isNewFolder, onChangeActiveFolderName],
  );

  const handleOnSaveFolder = useCallback(() => {
    onEditFolder({ ...folder, name: folderName });
    setIsFolderEditing(false);
  }, [folder, folderName, onEditFolder]);

  const handleOnCreateFolder = useCallback(async () => {
    if (!folder.targetConversationId) {
      await onCreateFolder({ ...folder, name: folderName });
      setIsFolderEditing(false);
    } else {
      await moveTargetConversationToNewFolder({ ...folder, name: folderName });
      setIsFolderEditing(false);
    }
  }, [folder, folderName, moveTargetConversationToNewFolder, onCreateFolder]);

  const handleOnCancelCreateFolder = useCallback(async () => {
    if (!folder.targetConversationId) {
      await onCancelCreateFolder(folder);
      setIsFolderEditing(false);
    } else {
      cancelMovingTargetConversationToNewFolder(folder);
      await onCancelCreateFolder(folder);
    }
  }, [cancelMovingTargetConversationToNewFolder, folder, onCancelCreateFolder]);

  const handleOnKeyDownFolder = useCallback(
    event => {
      if (event.key === 'Enter' && isFolderSaveEnabled) {
        isNewFolder ? handleOnCreateFolder() : handleOnSaveFolder();
      }
    },
    [isFolderSaveEnabled, isNewFolder, handleOnCreateFolder, handleOnSaveFolder],
  );

  const handleOnCloseEditFolder = useCallback(() => {
    setFolderName(name);
    setIsFolderEditing(false);
  }, [name]);

  const renderFolderAccordion = useCallback(
    () => (
      <FolderAccordion
        menuItems={menuItems}
        isActive={isActive}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        onShowMenuList={onShowMenuList}
        onCloseMenuList={onCloseMenuList}
        isHovering={isHovering}
        showMenu={showMenu}
        showMode={AccordionConstants.AccordionShowMode.LeftMode}
        defaultExpanded={containsActiveConversation}
        storedExpanded={folderExpansion?.get(folder.id)}
        onExpandedChange={handleExpandedChange}
        isPinned={folder.meta?.is_pinned}
        onUnpin={handleUnpinFolder}
        folderId={folder.id}
        items={[
          {
            title: name || '',
            content: (
              <FolderAccordionItem
                folder={folder}
                renderConversationItem={renderConversationItem}
                hasMore={!folder.exhausted && folder.conversations?.length < (folder.total || 0)}
                onLoadMore={() => onLoadMoreInFolder?.(folder.id)}
                isLoadingMore={isLoadingMoreInFolder}
              />
            ),
          },
        ]}
        slotProps={styles.slotProps}
      />
    ),
    [
      menuItems,
      isActive,
      onMouseEnter,
      onMouseLeave,
      onShowMenuList,
      onCloseMenuList,
      isHovering,
      showMenu,
      containsActiveConversation,
      folderExpansion,
      handleExpandedChange,
      handleUnpinFolder,
      folder,
      name,
      renderConversationItem,
      styles.slotProps,
      onLoadMoreInFolder,
      isLoadingMoreInFolder,
    ],
  );

  return !isFolderEditing ? (
    <>
      {enableDragAndDrop ? (
        <DraggableFolderItem
          folder={folder}
          isDragDisabled={isDragDisabled}
        >
          <DroppableFolderItem
            folder={folder}
            isDropDisabled={isDropDisabled}
            {...(getDropAreaState
              ? getDropAreaState(`folder-${folder.id}`)
              : { isValidDropTarget: true, isActive: true })}
          >
            {renderFolderAccordion()}
          </DroppableFolderItem>
        </DraggableFolderItem>
      ) : (
        renderFolderAccordion()
      )}
    </>
  ) : (
    <ClickAwayListener
      mouseEvent="onMouseDown"
      onClickAway={isNewFolder ? handleOnCancelCreateFolder : handleOnCloseEditFolder}
    >
      <Box sx={styles.editorContainer}>
        <FolderIcon sx={styles.editorFolderIcon} />
        <Input.StyledInputEnhancer
          disableUnderline
          autoComplete="off"
          autoFocus
          maxRows={1}
          variant="standard"
          fullWidth
          label=""
          value={folderName}
          onChange={onChangeFolderName} //splice
          containerProps={{ display: 'flex', flex: 1 }}
          onKeyDown={handleOnKeyDownFolder}
          inputProps={{ 'data-testid': 'chat-folder-name-input' }}
        />
        <Tooltip
          title={isFolderNameValid ? '' : FolderNameWarningMessage}
          placement="top"
          slotProps={{ popper: { 'data-testid': 'chat-folder-name-confirm-tooltip-content' } }}
        >
          <Box
            data-testid="chat-folder-name-confirm-button"
            data-disabled={!isFolderSaveEnabled ? 'true' : 'false'}
            onClick={isFolderSaveEnabled ? (isNewFolder ? handleOnCreateFolder : handleOnSaveFolder) : null}
            sx={styles.checkButton}
          >
            <CheckedIcon
              fill={isFolderSaveEnabled ? theme.palette.icon.default : theme.palette.icon.disabled}
            />
          </Box>
        </Tooltip>
        <Box
          data-testid="chat-folder-name-cancel-button"
          onClick={isNewFolder ? handleOnCancelCreateFolder : handleOnCloseEditFolder}
          sx={styles.cancelButton}
        >
          <CancelIcon fill={theme.palette.icon.default} />
        </Box>
      </Box>
    </ClickAwayListener>
  );
});

/** @type {MuiSx} */
const folderItemStyles = (isFolderSaveEnabled, isMenuShown) => ({
  slotProps: {
    summary: {
      sx: {
        paddingInline: '0 !important',
        minHeight: '0 !important',
        height: '100%',
      },
    },
    summaryContainer: {
      sx: {
        // With the menu button shown, it sits 4px from the right edge, as on a conversation row
        padding: isMenuShown ? '0.25rem 0.25rem 0.25rem 0.75rem' : '0.25rem 0.75rem',
        height: '2.25rem',
      },
    },
    // The folder's chats start under the folder's name, as in the prototype
    detail: {
      sx: {
        paddingLeft: '2.75rem !important',
      },
    },
    sx: {
      background: 'transparent !important',
      boxShadow: 'none',
    },
  },
  // The folder's row while it is named: the row's size, a folder icon, an outline instead of the field's underline
  editorContainer: ({ palette, typography }) => ({
    width: '100%',
    boxSizing: 'border-box',
    height: '2.25rem',
    borderRadius: '0.5rem',
    padding: '0.25rem 0.25rem 0.25rem 0.75rem',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: '0.5rem',
    background: palette.components.conversation.background.hover,
    border: `0.0625rem solid ${palette.components.userMessageEditor.border}`,
    // The name is typed in the row's own 12px text, not the field's default 14px
    '& .MuiInputBase-root input': typography.bodySmall2,
  }),
  editorFolderIcon: ({ palette }) => ({
    width: '1rem',
    height: '1rem',
    flexShrink: 0,
    color: palette.icon.secondary,
  }),
  checkButton: ({ palette }) => ({
    width: '1.75rem',
    height: '1.75rem',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: '1rem',
    cursor: isFolderSaveEnabled ? 'pointer' : 'default',
    boxSizing: 'border-box',
    '&:hover': {
      background: isFolderSaveEnabled ? palette.background.interactiveItem.hover : undefined,
    },
  }),
  cancelButton: ({ palette }) => ({
    width: '1.75rem',
    height: '1.75rem',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: '0.875rem',
    cursor: 'pointer',
    boxSizing: 'border-box',
    paddingTop: '0.125rem',
    paddingLeft: '0.125rem',
    '&:hover': {
      background: palette.background.interactiveItem.hover,
    },
  }),
});

FolderItem.displayName = 'FolderItem';

export default FolderItem;
