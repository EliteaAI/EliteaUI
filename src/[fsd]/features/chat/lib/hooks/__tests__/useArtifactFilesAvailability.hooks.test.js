// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook, waitFor } from '@testing-library/react';

// (elitea_issues#7590) a tile whose file was deleted after the tool listed it is found by one existence check

const check = vi.hoisted(() => vi.fn());
vi.mock('@/api/artifacts', () => ({ useCheckArtifactsExistMutation: () => [check] }));

const { useArtifactFilesAvailability } = await import('../useArtifactFilesAvailability.hooks');

const file = path => ({ bucket: 'docs', path, name: path, size: 5 });
const answer = results => ({ unwrap: () => Promise.resolve({ results }) });
const result = (path, status) => ({ bucket: 'docs', path, status });

describe('useArtifactFilesAvailability', () => {
  beforeEach(() => vi.clearAllMocks());

  it('asks once about exactly the files shown, whatever the size of their buckets', async () => {
    check.mockReturnValue(answer([]));
    const files = [file('a.html'), file('b.html')];

    renderHook(() => useArtifactFilesAvailability({ projectId: 8, files }));

    await waitFor(() => expect(check).toHaveBeenCalledTimes(1));
    expect(check).toHaveBeenCalledWith({
      projectId: 8,
      files: [
        { bucket: 'docs', path: 'a.html' },
        { bucket: 'docs', path: 'b.html' },
      ],
    });
  });

  it('reports the deleted and the no longer readable files, with why', async () => {
    check.mockReturnValue(
      answer([result('a.html', 'exists'), result('b.html', 'not_found'), result('c.html', 'forbidden')]),
    );
    const files = [file('a.html'), file('b.html'), file('c.html')];

    const { result: hook } = renderHook(() => useArtifactFilesAvailability({ projectId: 8, files }));

    await waitFor(() =>
      expect(hook.current).toEqual({ 'docs/b.html': 'not_found', 'docs/c.html': 'forbidden' }),
    );
  });

  it('reports nothing for a file the storage could not be asked about', async () => {
    check.mockReturnValue(answer([result('a.html', 'unknown')]));

    const { result: hook } = renderHook(() =>
      useArtifactFilesAvailability({ projectId: 8, files: [file('a.html')] }),
    );

    await waitFor(() => expect(check).toHaveBeenCalled());
    expect(hook.current).toEqual({});
  });

  it('reports nothing when the check request fails, since a failure does not say the files are gone', async () => {
    check.mockReturnValue({ unwrap: () => Promise.reject(new Error('403')) });

    const { result: hook } = renderHook(() =>
      useArtifactFilesAvailability({ projectId: 8, files: [file('a.html')] }),
    );

    await waitFor(() => expect(check).toHaveBeenCalled());
    expect(hook.current).toEqual({});
  });

  it('does not ask when there are no files', () => {
    renderHook(() => useArtifactFilesAvailability({ projectId: 8, files: [] }));

    expect(check).not.toHaveBeenCalled();
  });
});
