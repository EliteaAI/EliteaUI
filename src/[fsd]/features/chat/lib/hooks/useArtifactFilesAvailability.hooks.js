import { useEffect, useMemo, useState } from 'react';

import { useCheckArtifactsExistMutation } from '@/api/artifacts';

// What the existence check can say about a file the user can no longer open
const UNAVAILABLE_STATUSES = ['not_found', 'forbidden'];

/**
 * The tiles show what the tool listed at the time; a file deleted or made unreadable afterwards is found here.
 * One request asks the server about exactly the files shown, so the cost does not depend on the bucket size.
 * Returns the `bucket/path` of each such file with why: `not_found` or `forbidden`. A failed check, or one the
 * storage could not answer, reports nothing: it does not say the files are gone.
 */
export const useArtifactFilesAvailability = ({ projectId, files }) => {
  const [checkArtifactsExist] = useCheckArtifactsExistMutation();
  const [unavailable, setUnavailable] = useState({});

  const filesSignature = useMemo(
    () => (files || []).map(file => `${file.bucket}/${file.path}`).join('\n'),
    [files],
  );

  useEffect(() => {
    if (!projectId || !files?.length) return undefined;
    let cancelled = false;

    checkArtifactsExist({ projectId, files: files.map(({ bucket, path }) => ({ bucket, path })) })
      .unwrap()
      .then(response => {
        if (cancelled) return;
        const found = {};
        (response?.results || []).forEach(({ bucket, path, status }) => {
          if (UNAVAILABLE_STATUSES.includes(status)) found[`${bucket}/${path}`] = status;
        });
        setUnavailable(found);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
    // `files` is tracked through its signature: the payload array is a new object on every parse
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, filesSignature, checkArtifactsExist]);

  return unavailable;
};
