import { useEffect } from 'react';

import {
  findArtifactFilesActions,
  isCompleteAction,
  parseArtifactFilesOutput,
  toArtifactPreviewFile,
} from '@/[fsd]/features/chat/lib/helpers/artifactFiles.helpers';

// Tool runs that already opened the Canvas. Module scope, so a remounted message (scrolling, re-render of
// the list) never opens it a second time.
const openedActionIds = new Set();

/**
 * Opens the Canvas on its own when the agent called `open_artifact_files` in open mode (elitea_issues#7590).
 *
 * It reads the tool actions themselves, so it fires the moment the tool finishes, even while the agent has not
 * written any answer text yet (the answer block is not on screen until it has something to show).
 *
 * Only a run seen while it streams opens it: a reloaded conversation shows the tile and leaves the Canvas
 * closed, so history never takes over the screen.
 */
export const useAutoOpenCanvasFile = ({ toolActions, isStreaming, onOpen }) => {
  useEffect(() => {
    if (!isStreaming || !onOpen) return;

    findArtifactFilesActions(toolActions)
      .filter(isCompleteAction)
      .forEach(action => {
        if (!action.id || openedActionIds.has(action.id)) return;
        const payload = parseArtifactFilesOutput(action.toolOutputs || action.content);
        if (!payload?.openCanvas) return;
        const [file] = payload.files;
        if (!file) return;

        openedActionIds.add(action.id);
        onOpen(toArtifactPreviewFile(file));
      });
  }, [toolActions, isStreaming, onOpen]);
};
