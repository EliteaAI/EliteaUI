import { useCallback, useMemo, useRef, useState } from 'react';

import { SKILL_FILE_ACTIONS } from '@/[fsd]/features/skill/lib/constants';
import { isPathInFolder } from '@/[fsd]/features/skill/lib/helpers';

import { useSkillFileActions } from './useSkillFileActions.hooks';

const RENAME_ACTIONS = [SKILL_FILE_ACTIONS.rename, SKILL_FILE_ACTIONS.renameFolder];
const DELETE_ACTIONS = [SKILL_FILE_ACTIONS.delete, SKILL_FILE_ACTIONS.deleteFolder];
const FOLDER_ACTIONS = [
  SKILL_FILE_ACTIONS.renameFolder,
  SKILL_FILE_ACTIONS.deleteFolder,
  SKILL_FILE_ACTIONS.uploadHere,
];

/**
 * The file tree's menu actions of one skill version, with the file picker and the rename and delete dialogs
 * they open; the open file follows a rename and closes on a delete.
 */
export const useSkillFileTreeActions = props => {
  const { scope, files, openPath, onOpenPathChange } = props;

  const onPathMoved = useCallback(
    (path, newPath) => {
      if (path === openPath) onOpenPathChange(newPath);
    },
    [openPath, onOpenPathChange],
  );
  const onPathRemoved = useCallback(
    path => {
      if (path === openPath) onOpenPathChange(null);
    },
    [openPath, onOpenPathChange],
  );
  const { isBusy, uploadFiles, renamePath, deletePath, downloadPath, copyPath } = useSkillFileActions({
    ...scope,
    files,
    onPathMoved,
    onPathRemoved,
  });

  const fileInputRef = useRef(null);
  const uploadTarget = useRef(null);
  const pickFiles = useCallback(target => {
    uploadTarget.current = target;
    if (!fileInputRef.current) return;
    fileInputRef.current.multiple = !target?.file;
    fileInputRef.current.click();
  }, []);
  const onAddFiles = useCallback(() => pickFiles(null), [pickFiles]);
  const onFilesPicked = useCallback(
    event => {
      const picked = Array.from(event.target.files || []);
      event.target.value = '';
      if (picked.length) uploadFiles(picked, uploadTarget.current);
    },
    [uploadFiles],
  );

  const [pendingAction, setPendingAction] = useState(null);
  const closePendingAction = useCallback(() => setPendingAction(null), []);

  const onFileAction = useCallback(
    (action, rawPath) => {
      const path = FOLDER_ACTIONS.includes(action) ? rawPath.replace(/\/$/, '') : rawPath;
      if (action === SKILL_FILE_ACTIONS.download) downloadPath(path);
      else if (action === SKILL_FILE_ACTIONS.copyPath) copyPath(path);
      else if (action === SKILL_FILE_ACTIONS.replace) pickFiles({ file: path });
      else if (action === SKILL_FILE_ACTIONS.uploadHere) pickFiles({ folder: path });
      else if (RENAME_ACTIONS.includes(action) || DELETE_ACTIONS.includes(action))
        setPendingAction({ action, path, isFolder: FOLDER_ACTIONS.includes(action) });
    },
    [copyPath, downloadPath, pickFiles],
  );

  const onConfirmRename = useCallback(
    async newPath => {
      await renamePath(pendingAction.path, newPath, pendingAction.isFolder);
      setPendingAction(null);
    },
    [pendingAction, renamePath],
  );
  const onConfirmDelete = useCallback(async () => {
    await deletePath(pendingAction.path, pendingAction.isFolder);
    setPendingAction(null);
  }, [deletePath, pendingAction]);

  const takenPaths = useMemo(() => files.map(file => file.path), [files]);
  const pendingFolderFileCount = useMemo(
    () =>
      pendingAction?.isFolder
        ? files.filter(file => isPathInFolder(file.path, pendingAction.path)).length
        : 0,
    [files, pendingAction],
  );

  return {
    isBusy,
    downloadPath,
    copyPath,
    fileInputRef,
    onAddFiles,
    onFilesPicked,
    onFileAction,
    pendingAction,
    isRenameOpen: RENAME_ACTIONS.includes(pendingAction?.action),
    isDeleteOpen: DELETE_ACTIONS.includes(pendingAction?.action),
    closePendingAction,
    onConfirmRename,
    onConfirmDelete,
    takenPaths,
    pendingFolderFileCount,
  };
};
