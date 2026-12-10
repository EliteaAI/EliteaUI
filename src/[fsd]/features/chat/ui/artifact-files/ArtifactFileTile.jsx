import { memo, useCallback } from 'react';

import { Box, ButtonBase, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';

import {
  formatFileModified,
  getArtifactFileIcon,
  getFileError,
  isTileDownloadable,
  isTileFailed,
  isTileOpenable,
} from '@/[fsd]/features/chat/lib/helpers/artifactFiles.helpers';
import { Text } from '@/[fsd]/shared/ui';
import { formatFileSize } from '@/utils/filePreview';

const getAriaLabel = (file, isOpenable, isDownloadable) => {
  if (isOpenable) return `Open ${file.name} in canvas`;
  return isDownloadable ? `Download ${file.name}` : file.name;
};

const ArtifactFileTile = memo(props => {
  const { file, onOpen } = props;

  const theme = useTheme();
  const FileTypeIcon = getArtifactFileIcon(file);
  const fileError = getFileError(file);
  const isFailed = isTileFailed(file);
  const isOpenable = isTileOpenable(file);
  const isDownloadable = isTileDownloadable(file);
  const isClickable = isOpenable || isDownloadable;
  const styles = artifactFileTileStyles(isClickable, isFailed);

  const handleClick = useCallback(() => {
    onOpen?.(file);
  }, [onOpen, file]);

  const details = [
    file.extension ? file.extension.toUpperCase() : '',
    file.size ? formatFileSize(file.size) : '',
    formatFileModified(file.modified),
    file.bucket,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <ButtonBase
      data-testid="artifact-file-tile"
      sx={styles.root}
      disabled={!isClickable}
      onClick={handleClick}
      aria-label={getAriaLabel(file, isOpenable, isDownloadable)}
    >
      <Box sx={styles.icon}>
        <FileTypeIcon color={theme.palette.icon.default} />
      </Box>
      <Box sx={styles.text}>
        <Text.EllipsisTypography
          color="text.secondary"
          variant="bodyMedium"
        >
          {file.name}
        </Text.EllipsisTypography>
        <Typography
          noWrap
          color="text.primary"
          variant="bodySmall"
        >
          {details}
        </Typography>
        {isFailed && (
          <Typography
            variant="bodySmall"
            sx={styles.reason}
            role="alert"
            data-testid="artifact-file-tile-error"
            data-error-code={fileError.code}
          >
            {fileError.message}
          </Typography>
        )}
        {!isFailed && !isOpenable && (file.unsupported_reason || fileError?.message) && (
          <Typography
            variant="bodySmall2"
            sx={styles.reason}
            data-testid="artifact-file-tile-reason"
          >
            {file.unsupported_reason || fileError.message}
          </Typography>
        )}
      </Box>
    </ButtonBase>
  );
});

ArtifactFileTile.displayName = 'ArtifactFileTile';

/** @type {MuiSx} */
const artifactFileTileStyles = (isClickable, hasError) => ({
  root: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: '0.75rem',
    width: '22rem',
    maxWidth: '100%',
    padding: '0.375rem 0.75rem',
    borderRadius: '0.5rem',
    border: `0.0625rem solid ${hasError ? palette.border.error : 'transparent'}`,
    // The same look as a normal chat attachment
    backgroundColor: palette.background.interactiveItem.hover,
    cursor: isClickable ? 'pointer' : 'default',
  }),
  icon: {
    width: '1rem',
    height: '1rem',
    flexShrink: 0,
  },
  text: {
    flex: 1,
    minWidth: 0,
    textAlign: 'left',
  },
  reason: ({ palette }) => ({
    display: 'block',
    color: palette.alert.error.text,
  }),
});

export default ArtifactFileTile;
