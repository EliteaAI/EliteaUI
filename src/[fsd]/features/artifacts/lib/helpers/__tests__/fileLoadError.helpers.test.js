import { describe, expect, it } from 'vitest';

import { getFileLoadErrorMessage, readFileLoadServerError } from '../fileLoadError.helpers';

describe('getFileLoadErrorMessage', () => {
  it('says the file was deleted for a missing file', () => {
    expect(getFileLoadErrorMessage(404)).toBe('The file has been deleted, it is unavailable anymore.');
  });

  it('says the file was deleted for the API answer HTTP 400 "File was not found"', () => {
    expect(getFileLoadErrorMessage(400, 'File was not found')).toBe(
      'The file has been deleted, it is unavailable anymore.',
    );
  });

  it('keeps the generic message for other 400 errors', () => {
    expect(getFileLoadErrorMessage(400, 'Error accessing s3: x')).toBe(
      'The file could not be loaded. Please try again later.',
    );
  });

  it('says there is no permission for a rejected or forbidden request', () => {
    expect(getFileLoadErrorMessage(403)).toBe('You do not have permission to open this file.');
    expect(getFileLoadErrorMessage(401)).toBe('You do not have permission to open this file.');
  });

  it('gives a plain message instead of the raw status for anything else', () => {
    const message = getFileLoadErrorMessage(500);
    expect(message).toBe('The file could not be loaded. Please try again later.');
    expect(message).not.toMatch(/500|fetch/i);
  });
});

describe('readFileLoadServerError', () => {
  it('returns the error text of a JSON body', async () => {
    const response = new Response(JSON.stringify({ error: 'File was not found' }), { status: 400 });
    expect(await readFileLoadServerError(response)).toBe('File was not found');
  });

  it('returns an empty string when the body is not JSON', async () => {
    expect(await readFileLoadServerError(new Response('oops', { status: 500 }))).toBe('');
  });
});
