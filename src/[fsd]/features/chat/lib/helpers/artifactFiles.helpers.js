import { format } from 'date-fns';

import {
  ARTIFACT_FILE_ICONS,
  DEFAULT_ARTIFACT_FILE_ICON,
} from '@/[fsd]/features/chat/lib/constants/artifactFileIcons.constants';
import { ToolActionStatus } from '@/common/constants';

// Native tool that lists artifact files as tiles or opens one in the Canvas (elitea_issues#7590)
export const ARTIFACT_FILES_TOOL_NAME = 'open_artifact_files';
export const ARTIFACT_FILES_PAYLOAD_TYPE = 'artifact_file_refs';

export const isArtifactFilesAction = action =>
  action?.name === ARTIFACT_FILES_TOOL_NAME || action?.original_name === ARTIFACT_FILES_TOOL_NAME;

export const findArtifactFilesActions = toolActions =>
  Array.isArray(toolActions) ? toolActions.filter(isArtifactFilesAction) : [];

export const isCompleteAction = action => action?.status === ToolActionStatus.complete;

/**
 * Reads the tool output into its payload. The output is a JSON string (live or reloaded trace) or an
 * already-parsed object; anything that is not an artifact reference payload gives `null`.
 */
export const parseArtifactFilesOutput = output => {
  let payload = output;
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload);
    } catch {
      return null;
    }
  }
  if (!payload || typeof payload !== 'object' || payload.type !== ARTIFACT_FILES_PAYLOAD_TYPE) return null;

  return {
    mode: payload.mode === 'open' ? 'open' : 'list',
    files: Array.isArray(payload.files) ? payload.files.filter(file => file?.bucket && file?.path) : [],
    total: Number.isFinite(payload.total) ? payload.total : 0,
    shown: Number.isFinite(payload.shown) ? payload.shown : 0,
    truncated: Boolean(payload.truncated),
    openCanvas: payload.open_canvas === true,
    error: typeof payload.error === 'string' ? payload.error : '',
    errorCode: typeof payload.error_code === 'string' ? payload.error_code : '',
    canvasTypes:
      payload.canvas_types && typeof payload.canvas_types === 'object' ? payload.canvas_types : null,
  };
};

/** The error of a tile: a file the tool could not open or list carries its own message and code. */
export const getFileError = file =>
  typeof file?.error === 'string' && file.error
    ? { message: file.error, code: typeof file.error_code === 'string' ? file.error_code : '' }
    : null;

/**
 * Errors the payload reports that no tile carries, shown above the tiles: a bucket the user may not list has no
 * file to attach the message to. An error already on a tile is shown there instead, not twice.
 */
export const getUntiledError = payload => {
  if (!payload?.error) return null;
  const tileCarriesIt = (payload.files || []).some(file => getFileError(file)?.message === payload.error);
  return tileCarriesIt ? null : { message: payload.error, code: payload.errorCode };
};

export const FILE_DELETED_MESSAGE = 'The file has been deleted, it is unavailable anymore.';
export const FILE_NO_ACCESS_MESSAGE = 'You do not have permission to open this file.';

const UNAVAILABLE_FILE_ERRORS = {
  not_found: { error: FILE_DELETED_MESSAGE, error_code: 'not_found' },
  forbidden: { error: FILE_NO_ACCESS_MESSAGE, error_code: 'permission_denied' },
};

/**
 * The file as its tile shows it once it can no longer be opened: in error and not clickable. `reason` is the
 * existence check's status (`not_found` or `forbidden`).
 */
export const markFileUnavailable = (file, reason) => ({
  ...file,
  canvas_compatible: false,
  download_only: false,
  ...(UNAVAILABLE_FILE_ERRORS[reason] || UNAVAILABLE_FILE_ERRORS.not_found),
});

/** Marks the files the existence check found unavailable (`bucket/path` -> reason); the others stay as returned. */
export const applyUnavailableFiles = (files, unavailable) => {
  if (!unavailable || !Object.keys(unavailable).length) return files;
  return files.map(file => {
    const reason = unavailable[`${file.bucket}/${file.path}`];
    return reason ? markFileUnavailable(file, reason) : file;
  });
};

/** Shape `onOpenArtifactPreview` (the Canvas) expects, built from a file reference of the tool payload. */
export const toArtifactPreviewFile = file => ({
  id: file.path,
  key: file.path,
  name: file.name || file.path.split('/').pop(),
  filepath: `/${file.bucket}/${file.path}`,
  bucket: file.bucket,
  size: file.size,
  modified: file.modified,
  isUploading: false,
});

/** A tile is clickable only when the Canvas can show the file; the rest are download-only. */
export const isTileOpenable = file => Boolean(file?.canvas_compatible) && !file?.download_only;

const UNSUPPORTED_TYPE_ERROR_CODE = 'unsupported_type';

/**
 * A file the Canvas cannot show is downloaded instead. The tool may report it as an `unsupported_type` error when
 * asked to open it, but the file is there and readable; any other error means the file cannot be reached at all.
 */
export const isTileDownloadable = file => {
  if (!file?.download_only) return false;
  const error = getFileError(file);
  return !error || error.code === UNSUPPORTED_TYPE_ERROR_CODE;
};

/** A tile is in error only when the file cannot be reached: a file that is merely download-only is not. */
export const isTileFailed = file => Boolean(getFileError(file)) && !isTileDownloadable(file);

/** The bucket to open on the Artifacts page for "view the rest": only when every shown file shares one. */
export const getSharedBucket = files => {
  const buckets = new Set((files || []).map(file => file.bucket));
  return buckets.size === 1 ? [...buckets][0] : '';
};

/** Compact "showing 4 of 12" text for a truncated list. */
export const getTruncationText = ({ shown, total }) => `Showing ${shown} of ${total} files`;

const TILE_DATE_FORMAT = 'dd-MM-yyyy, hh:mm a';

/** The file's modified time as shown in the Artifacts table; empty when missing or not a valid date. */
export const formatFileModified = modified => {
  if (!modified) return '';
  const date = new Date(modified);
  return Number.isNaN(date.getTime()) ? '' : format(date, TILE_DATE_FORMAT);
};

/** The icon for the file's type, by extension (the plain file icon when there is no specific one). */
export const getArtifactFileIcon = file =>
  ARTIFACT_FILE_ICONS[String(file?.extension || '').toLowerCase()] || DEFAULT_ARTIFACT_FILE_ICON;
