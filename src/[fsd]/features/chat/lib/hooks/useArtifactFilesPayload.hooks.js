import { useEffect, useMemo, useState } from 'react';

import { useLazyMessageTraceQuery } from '@/[fsd]/features/chat/api';
import { parseArtifactFilesOutput } from '@/[fsd]/features/chat/lib/helpers/artifactFiles.helpers';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';

/**
 * The artifact file references of one `open_artifact_files` tool action.
 * A live action carries its output; a reloaded one only a trace pointer, so the output is fetched once.
 */
export const useArtifactFilesPayload = action => {
  const projectId = useSelectedProjectId();
  const [getMessageTrace] = useLazyMessageTraceQuery();
  const [fetchedOutput, setFetchedOutput] = useState(null);

  const inlineOutput = action?.toolOutputs || action?.content;
  const needsFetch = Boolean(action && !inlineOutput && action.traceStepId && projectId);

  useEffect(() => {
    if (!needsFetch) return;
    let isCancelled = false;
    getMessageTrace({
      projectId,
      stepId: action.traceStepId,
      messageGroupId: action.traceMessageGroupId,
    })
      .then(response => {
        if (!isCancelled && response?.data) setFetchedOutput(response.data.tool_output ?? null);
      })
      .catch(() => {});
    return () => {
      isCancelled = true;
    };
  }, [needsFetch, projectId, action?.traceStepId, action?.traceMessageGroupId, getMessageTrace]);

  const payload = useMemo(
    () => parseArtifactFilesOutput(fetchedOutput ?? inlineOutput),
    [fetchedOutput, inlineOutput],
  );

  return { payload, isLoading: needsFetch && fetchedOutput === null };
};
