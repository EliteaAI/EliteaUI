import { memo, useCallback, useMemo } from 'react';

import { Box, Typography } from '@mui/material';

import {
  applyUnavailableFiles,
  getSharedBucket,
  getTruncationText,
  getUntiledError,
  isTileDownloadable,
  toArtifactPreviewFile,
} from '@/[fsd]/features/chat/lib/helpers/artifactFiles.helpers';
import { useArtifactFilesAvailability } from '@/[fsd]/features/chat/lib/hooks/useArtifactFilesAvailability.hooks';
import { useArtifactFilesPayload } from '@/[fsd]/features/chat/lib/hooks/useArtifactFilesPayload.hooks';
import { buildArtifactViewerUrl } from '@/[fsd]/shared/lib/helpers/link.helpers';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { SearchParams } from '@/common/constants';
import { downloadFileFromArtifact } from '@/common/utils';
import RouteDefinitions, { getBasename } from '@/routes';

import ArtifactFileTile from './ArtifactFileTile';
import ArtifactFilesMoreTile from './ArtifactFilesMoreTile';

const ArtifactFileTiles = memo(props => {
  const { action, onOpenArtifactPreview } = props;

  const { payload } = useArtifactFilesPayload(action);
  const projectId = useSelectedProjectId();
  const { toastError } = useToast();
  const unavailable = useArtifactFilesAvailability({ projectId, files: payload?.files });
  const files = useMemo(
    () => applyUnavailableFiles(payload?.files || [], unavailable),
    [payload?.files, unavailable],
  );
  const styles = artifactFileTilesStyles();

  const handleOpen = useCallback(
    file => {
      // The Canvas cannot show this file type or size: download it instead
      if (isTileDownloadable(file)) {
        downloadFileFromArtifact({
          projectId,
          bucket: file.bucket,
          filename: file.path,
          handleError: err => toastError(`Download file error: ${err?.message || err}`),
        });
        return;
      }
      // A chat without a Canvas (agent test chat, skill and pipeline panels) opens the file on the Artifacts page
      if (!onOpenArtifactPreview) {
        window.open(buildArtifactViewerUrl({ bucket: file.bucket, file: file.path }), '_blank', 'noopener');
        return;
      }
      onOpenArtifactPreview(toArtifactPreviewFile(file));
    },
    [onOpenArtifactPreview, projectId, toastError],
  );

  if (!payload) return null;

  const { truncated } = payload;
  const untiledError = getUntiledError(payload);
  const sharedBucket = getSharedBucket(files);
  const artifactsUrl = sharedBucket
    ? `${getBasename()}${RouteDefinitions.Artifacts}?${SearchParams.Bucket}=${encodeURIComponent(sharedBucket)}`
    : `${getBasename()}${RouteDefinitions.Artifacts}`;

  // Nothing to show and nothing wrong: the model's own text already says no files matched
  if (!files.length && !untiledError) return null;

  return (
    <Box
      sx={styles.root}
      data-testid="artifact-file-tiles"
    >
      {untiledError && (
        <Typography
          variant="bodySmall"
          sx={styles.error}
          role="alert"
          data-testid="artifact-file-tiles-error"
          data-error-code={untiledError.code}
        >
          {untiledError.message}
        </Typography>
      )}
      {files.length > 0 && (
        <Box sx={styles.tiles}>
          {files.map(file => (
            <ArtifactFileTile
              key={`${file.bucket}/${file.path}`}
              file={file}
              onOpen={handleOpen}
            />
          ))}
          {truncated && (
            <ArtifactFilesMoreTile
              href={artifactsUrl}
              text={getTruncationText(payload)}
            />
          )}
        </Box>
      )}
    </Box>
  );
});

ArtifactFileTiles.displayName = 'ArtifactFileTiles';

/** @type {MuiSx} */
const artifactFileTilesStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    marginTop: '0.5rem',
  },
  tiles: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem',
  },
  error: ({ palette }) => ({
    color: palette.alert.error.text,
  }),
});

export default ArtifactFileTiles;
