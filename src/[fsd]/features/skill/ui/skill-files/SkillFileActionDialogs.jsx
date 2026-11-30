import { memo } from 'react';

import SkillFileDeleteDialog from './SkillFileDeleteDialog';
import SkillFileRenameDialog from './SkillFileRenameDialog';

/**
 * The file picker and the rename and delete dialogs that the file tree's actions open.
 */
const SkillFileActionDialogs = memo(props => {
  const { treeActions } = props;
  const {
    isBusy,
    fileInputRef,
    onFilesPicked,
    pendingAction,
    isRenameOpen,
    isDeleteOpen,
    closePendingAction,
    onConfirmRename,
    onConfirmDelete,
    takenPaths,
    pendingFolderFileCount,
  } = treeActions;

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        hidden
        onChange={onFilesPicked}
        data-testid="skill-files-input"
      />
      <SkillFileRenameDialog
        open={isRenameOpen}
        path={pendingAction?.path}
        isFolder={pendingAction?.isFolder}
        takenPaths={takenPaths}
        isLoading={isBusy}
        onClose={closePendingAction}
        onConfirm={onConfirmRename}
      />
      <SkillFileDeleteDialog
        open={isDeleteOpen}
        path={pendingAction?.path}
        isFolder={pendingAction?.isFolder}
        fileCount={pendingFolderFileCount}
        isLoading={isBusy}
        onClose={closePendingAction}
        onConfirm={onConfirmDelete}
      />
    </>
  );
});

SkillFileActionDialogs.displayName = 'SkillFileActionDialogs';

export default SkillFileActionDialogs;
