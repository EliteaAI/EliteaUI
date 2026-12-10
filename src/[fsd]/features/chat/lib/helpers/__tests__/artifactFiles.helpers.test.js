import { describe, expect, it } from 'vitest';

import { FileLoadErrorHelpers } from '@/[fsd]/features/artifacts/lib/helpers';

import {
  ARTIFACT_FILES_PAYLOAD_TYPE,
  applyUnavailableFiles,
  findArtifactFilesActions,
  formatFileModified,
  getArtifactFileIcon,
  getFileError,
  getSharedBucket,
  getTruncationText,
  getUntiledError,
  isTileDownloadable,
  isTileFailed,
  isTileOpenable,
  markFileUnavailable,
  parseArtifactFilesOutput,
  toArtifactPreviewFile,
} from '../artifactFiles.helpers';

// (elitea_issues#7590) artifact files reach the chat as structured references the UI turns into tiles

const file = overrides => ({
  bucket: 'docs',
  path: 'reports/summary.html',
  name: 'summary.html',
  extension: 'html',
  size: 2048,
  modified: '2026-01-01T00:00:00Z',
  canvas_compatible: true,
  download_only: false,
  ...overrides,
});

const payload = overrides => ({
  type: ARTIFACT_FILES_PAYLOAD_TYPE,
  mode: 'list',
  files: [file()],
  total: 1,
  shown: 1,
  truncated: false,
  ...overrides,
});

describe('parseArtifactFilesOutput', () => {
  it('parses a JSON string output', () => {
    const result = parseArtifactFilesOutput(JSON.stringify(payload()));
    expect(result.files).toHaveLength(1);
    expect(result).toMatchObject({ mode: 'list', total: 1, shown: 1, truncated: false, openCanvas: false });
  });

  it('accepts an already parsed object', () => {
    expect(parseArtifactFilesOutput(payload()).files[0].name).toBe('summary.html');
  });

  it('reads the open flag and the error fields', () => {
    const result = parseArtifactFilesOutput(
      payload({ mode: 'open', open_canvas: true, error: 'nope', error_code: 'not_found' }),
    );
    expect(result).toMatchObject({ mode: 'open', openCanvas: true, error: 'nope', errorCode: 'not_found' });
  });

  it('only a literal true opens the canvas', () => {
    expect(parseArtifactFilesOutput(payload({ open_canvas: 'true' })).openCanvas).toBe(false);
  });

  it.each([
    ['not json', 'plain text'],
    ['a different payload type', JSON.stringify({ type: 'other', files: [] })],
    ['null', null],
    ['undefined', undefined],
    ['a json array', '[1, 2]'],
  ])('gives null for %s', (_label, output) => {
    expect(parseArtifactFilesOutput(output)).toBeNull();
  });

  it('drops file entries without a bucket or path', () => {
    const result = parseArtifactFilesOutput(
      payload({ files: [file(), { name: 'x' }, file({ bucket: '' })] }),
    );
    expect(result.files).toHaveLength(1);
  });

  it('keeps an error-only payload', () => {
    const result = parseArtifactFilesOutput({
      type: ARTIFACT_FILES_PAYLOAD_TYPE,
      error: 'You do not have permission',
      error_code: 'permission_denied',
    });
    expect(result.files).toEqual([]);
    expect(result.errorCode).toBe('permission_denied');
  });
});

describe('findArtifactFilesActions', () => {
  it('finds the tool by its name or its original name', () => {
    const actions = [
      { id: 1, name: 'open_artifact_files' },
      { id: 2, name: 'LazyLoading', original_name: 'open_artifact_files' },
      { id: 3, name: 'list_files' },
    ];
    expect(findArtifactFilesActions(actions).map(a => a.id)).toEqual([1, 2]);
  });

  it('tolerates a missing list', () => {
    expect(findArtifactFilesActions(undefined)).toEqual([]);
  });
});

describe('toArtifactPreviewFile', () => {
  it('builds the shape the canvas preview expects', () => {
    expect(toArtifactPreviewFile(file())).toMatchObject({
      key: 'reports/summary.html',
      name: 'summary.html',
      filepath: '/docs/reports/summary.html',
      bucket: 'docs',
      size: 2048,
    });
  });

  it('derives the name from the path when it is missing', () => {
    expect(toArtifactPreviewFile(file({ name: '' })).name).toBe('summary.html');
  });
});

describe('isTileOpenable', () => {
  it('opens compatible files only', () => {
    expect(isTileOpenable(file())).toBe(true);
    expect(isTileOpenable(file({ canvas_compatible: false, download_only: true }))).toBe(false);
    expect(isTileOpenable(file({ download_only: true }))).toBe(false);
    expect(isTileOpenable(undefined)).toBe(false);
  });
});

describe('getSharedBucket', () => {
  it('returns the bucket only when all files share one', () => {
    expect(getSharedBucket([file(), file({ path: 'b.md' })])).toBe('docs');
    expect(getSharedBucket([file(), file({ bucket: 'other' })])).toBe('');
    expect(getSharedBucket([])).toBe('');
  });
});

describe('getTruncationText', () => {
  it('says how many of the matches are shown', () => {
    expect(getTruncationText({ shown: 4, total: 12 })).toBe('Showing 4 of 12 files');
  });
});

describe('getFileError', () => {
  it('reads the message and code a tile carries', () => {
    expect(getFileError(file({ error: 'denied', error_code: 'permission_denied' }))).toEqual({
      message: 'denied',
      code: 'permission_denied',
    });
  });

  it.each([[file()], [file({ error: '' })], [null], [undefined]])('has none without an error: %j', input => {
    expect(getFileError(input)).toBeNull();
  });
});

describe('getUntiledError', () => {
  const parsed = overrides => parseArtifactFilesOutput(payload(overrides));

  it('is none without an error', () => {
    expect(getUntiledError(parsed())).toBeNull();
  });

  it('keeps an error no tile carries (a bucket the user may not list)', () => {
    const result = getUntiledError(
      parsed({ files: [], total: 0, shown: 0, error: 'no access', error_code: 'permission_denied' }),
    );
    expect(result).toEqual({ message: 'no access', code: 'permission_denied' });
  });

  it('leaves out an error that is already on a tile', () => {
    const result = getUntiledError(
      parsed({ error: 'denied', error_code: 'permission_denied', files: [file({ error: 'denied' })] }),
    );
    expect(result).toBeNull();
  });
});

describe('canvas types of the payload', () => {
  it('are passed through when the tool returns its definition of compatible', () => {
    const types = { extensions: ['md'], filenames: ['dockerfile'], max_bytes: 2097152 };
    expect(parseArtifactFilesOutput(payload({ canvas_types: types })).canvasTypes).toEqual(types);
  });

  it('are none when the tool sent none', () => {
    expect(parseArtifactFilesOutput(payload()).canvasTypes).toBeNull();
  });
});

describe('formatFileModified', () => {
  it('formats the modified time like the Artifacts table', () => {
    expect(formatFileModified('2026-03-04T15:30:00')).toBe('04-03-2026, 03:30 PM');
  });

  it('is empty when the time is missing or not a date', () => {
    expect(formatFileModified('')).toBe('');
    expect(formatFileModified(undefined)).toBe('');
    expect(formatFileModified('not a date')).toBe('');
  });
});

describe('getArtifactFileIcon', () => {
  it('picks the icon by extension, ignoring case', () => {
    expect(getArtifactFileIcon({ extension: 'json' })).toBe(getArtifactFileIcon({ extension: 'JSONL' }));
    expect(getArtifactFileIcon({ extension: 'json' })).not.toBe(getArtifactFileIcon({ extension: 'py' }));
  });

  it('falls back to one plain file icon for other or missing extensions', () => {
    expect(getArtifactFileIcon({ extension: 'zip' })).toBe(getArtifactFileIcon({}));
    expect(getArtifactFileIcon(undefined)).toBe(getArtifactFileIcon({ extension: 'xyz' }));
    expect(getArtifactFileIcon({ extension: 'zip' })).not.toBe(getArtifactFileIcon({ extension: 'json' }));
  });
});

describe('isTileDownloadable', () => {
  it('is for a file the Canvas cannot show', () => {
    expect(isTileDownloadable({ canvas_compatible: false, download_only: true })).toBe(true);
  });

  it('is for a file the tool reported as an unsupported type, since the file itself is readable', () => {
    const unsupported = {
      canvas_compatible: false,
      download_only: true,
      error: 'cannot be previewed',
      error_code: 'unsupported_type',
    };
    expect(isTileDownloadable(unsupported)).toBe(true);
    expect(isTileFailed(unsupported)).toBe(false);
  });

  it('is not for a file the Canvas opens, or one the tool could not reach', () => {
    expect(isTileDownloadable({ canvas_compatible: true, download_only: false })).toBe(false);
    expect(
      isTileDownloadable({
        canvas_compatible: false,
        download_only: true,
        error: 'not found',
        error_code: 'not_found',
      }),
    ).toBe(false);
    expect(isTileDownloadable(undefined)).toBe(false);
  });
});

describe('isTileFailed', () => {
  it('is for a file the tool could not reach', () => {
    const failed = { download_only: true, error: 'denied', error_code: 'permission_denied' };
    expect(isTileFailed(failed)).toBe(true);
    expect(isTileFailed({ download_only: true, error: 'x', error_code: 'not_found' })).toBe(true);
  });

  it('is not for a healthy or merely download-only file', () => {
    expect(isTileFailed({ canvas_compatible: true })).toBe(false);
    expect(isTileFailed({ download_only: true })).toBe(false);
  });
});

describe('applyUnavailableFiles', () => {
  it('marks a deleted file as in error and no longer clickable', () => {
    const kept = file({ path: 'a.html' });
    const gone = file({ path: 'b.html' });

    const [first, second] = applyUnavailableFiles([kept, gone], { 'docs/b.html': 'not_found' });

    expect(first).toBe(kept);
    expect(second).toMatchObject({
      error: FileLoadErrorHelpers.FILE_DELETED_MESSAGE,
      error_code: 'not_found',
    });
    expect(isTileFailed(second)).toBe(true);
    expect(isTileOpenable(second)).toBe(false);
    expect(isTileDownloadable(second)).toBe(false);
  });

  it('marks a file the user can no longer read with the permission message', () => {
    const [tile] = applyUnavailableFiles([file()], { 'docs/reports/summary.html': 'forbidden' });

    expect(tile).toMatchObject({
      error: FileLoadErrorHelpers.NO_PERMISSION_MESSAGE,
      error_code: 'permission_denied',
    });
    expect(isTileFailed(tile)).toBe(true);
  });

  it('returns the same files when nothing is unavailable', () => {
    const files = [file()];
    expect(applyUnavailableFiles(files, {})).toBe(files);
  });

  it('keeps a deleted download-only file in error, not downloadable', () => {
    expect(
      isTileFailed(markFileUnavailable(file({ canvas_compatible: false, download_only: true }), 'not_found')),
    ).toBe(true);
  });
});
