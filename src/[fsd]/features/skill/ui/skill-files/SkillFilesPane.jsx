import { memo } from 'react';

import { Box, CircularProgress, Typography, useTheme } from '@mui/material';

import { findSkillFile } from '@/[fsd]/features/skill/lib/helpers';
import { useSkillFileTreeActions } from '@/[fsd]/features/skill/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import { buildErrorMessage } from '@/common/utils';
import PlusIcon from '@/components/Icons/PlusIcon';

import SkillFileActionDialogs from './SkillFileActionDialogs';
import SkillFileHeader from './SkillFileHeader';
import SkillFileTree from './SkillFileTree';
import SkillFileViewer from './SkillFileViewer';
import SkillFilesEmpty from './SkillFilesEmpty';
import SkillPaneHeader from './SkillPaneHeader';

const NO_FILES = [];

/**
 * The files of one skill version beside its editor elsewhere than the skill page (the chat's edit panel): the
 * tree and the open file side by side, stacked when the panel is narrow. The editor around it keeps the chosen file
 * (a link in the instructions can choose it too); the first file opens when none is chosen or the chosen one is not
 * in this version. When the files
 * cannot be read (no access to the project that holds them) it says so, and while they load it waits, instead of
 * showing an empty skill.
 */
const SkillFilesPane = memo(props => {
  const { files = NO_FILES, scope, readOnly, error, isLoading = false, selectedPath, onSelectPath } = props;

  const theme = useTheme();
  const styles = skillFilesPaneStyles();
  const openFile = findSkillFile(files, selectedPath) || files[0] || null;
  const openPath = openFile?.path ?? null;

  const treeActions = useSkillFileTreeActions({
    scope,
    files,
    openPath,
    onOpenPathChange: onSelectPath,
  });
  const { isBusy, downloadPath, copyPath, onAddFiles, onFileAction } = treeActions;

  const renderEmpty = () => {
    if (isLoading)
      return (
        <Box
          sx={styles.loading}
          data-testid="skill-files-loading"
        >
          <CircularProgress size="1.5rem" />
        </Box>
      );
    return error ? (
      <Typography
        variant="bodySmall"
        sx={styles.error}
        data-testid="skill-files-error"
      >
        {`The files of this skill could not be loaded: ${buildErrorMessage(error)}`}
      </Typography>
    ) : (
      <SkillFilesEmpty
        readOnly={readOnly}
        onAdd={onAddFiles}
      />
    );
  };

  return (
    <Box
      sx={styles.root}
      data-testid="skill-files-pane"
    >
      {files.length ? (
        <Box sx={styles.layout}>
          <Box sx={styles.tree}>
            <SkillPaneHeader title="Files">
              {!readOnly && (
                <Button.BaseBtn
                  variant={BUTTON_VARIANTS.secondary}
                  startIcon={<PlusIcon fill={theme.palette.icon.secondary} />}
                  onClick={onAddFiles}
                  disabled={isBusy}
                  aria-label="Add files"
                  title="Add files"
                  data-testid="skill-files-add"
                />
              )}
            </SkillPaneHeader>
            <SkillFileTree
              files={files}
              selectedPath={openPath}
              readOnly={readOnly}
              onSelect={onSelectPath}
              onAction={onFileAction}
            />
          </Box>
          <Box
            sx={styles.fileColumn}
            data-testid="skill-file-column"
          >
            <SkillFileHeader
              file={openFile}
              onCopyPath={copyPath}
            />
            <Box sx={styles.fileBody}>
              <SkillFileViewer
                file={openFile}
                scope={scope}
                onDownload={downloadPath}
              />
            </Box>
          </Box>
        </Box>
      ) : (
        renderEmpty()
      )}
      <SkillFileActionDialogs treeActions={treeActions} />
    </Box>
  );
});

SkillFilesPane.displayName = 'SkillFilesPane';

/** @type {MuiSx} */
const skillFilesPaneStyles = () => {
  const stacked = '@container (max-width: 40rem)';
  const column = ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    minHeight: 0,
    backgroundColor: palette.background.default.tertiary,
  });
  return {
    root: {
      display: 'flex',
      flexDirection: 'column',
      flex: 1,
      width: '100%',
      minHeight: 0,
      containerType: 'inline-size',
    },
    layout: {
      display: 'flex',
      flex: 1,
      minHeight: 0,
      [stacked]: { flexDirection: 'column' },
    },
    tree: theme => ({
      ...column(theme),
      flex: '0 0 18.75rem',
      borderRight: `0.0625rem solid ${theme.palette.border.default}`,
      [stacked]: {
        flex: '0 1 auto',
        maxHeight: '40%',
        borderRight: 'none',
        borderBottom: `0.0625rem solid ${theme.palette.border.default}`,
      },
    }),
    fileColumn: theme => ({
      ...column(theme),
      flex: 1,
      backgroundColor: theme.palette.background.surface.secondary,
    }),
    loading: {
      display: 'flex',
      justifyContent: 'center',
      paddingTop: '5rem',
    },
    error: ({ palette }) => ({
      padding: '5rem 1.5rem 0',
      textAlign: 'center',
      color: palette.text.primary,
    }),
    fileBody: {
      flex: 1,
      minHeight: 0,
      display: 'flex',
      flexDirection: 'column',
      overflowY: 'auto',
    },
  };
};

export default SkillFilesPane;
