export const FILE_DELETED_MESSAGE = 'The file has been deleted, it is unavailable anymore.';
export const NO_PERMISSION_MESSAGE = 'You do not have permission to open this file.';
const GENERIC_MESSAGE = 'The file could not be loaded. Please try again later.';

/** The artifacts API answers a missing file with HTTP 400 and `{ "error": "File was not found" }`. */
const isFileNotFound = (status, serverError) => status === 404 || /not\s+found/i.test(serverError || '');

/** What the user is told when the artifact content request fails, by HTTP status and the API error text. */
export const getFileLoadErrorMessage = (status, serverError = '') => {
  if (isFileNotFound(status, serverError)) return FILE_DELETED_MESSAGE;
  if (status === 401 || status === 403) return NO_PERMISSION_MESSAGE;
  return GENERIC_MESSAGE;
};

/** Reads the `error` text of a failed artifact response; empty when the body is not the expected JSON. */
export const readFileLoadServerError = async response => {
  try {
    const body = await response.json();
    return typeof body?.error === 'string' ? body.error : '';
  } catch {
    return '';
  }
};
