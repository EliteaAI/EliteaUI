import { useCallback, useEffect, useRef } from 'react';

import { useDispatch, useStore } from 'react-redux';

import {
  agentAppliedAttachmentsActions,
  selectAppliedAttachmentsOfVersion,
  selectRemovedAttachmentsOfVersion,
} from '@/[fsd]/features/agent/model';

import { useDetachAgentAttachments } from './useDetachAgentAttachments.hooks';
import { useReattachAgentAttachments } from './useReattachAgentAttachments.hooks';

/**
 * Undoes the tools and skills "Apply without Saving" of Edit with AI attached to, or removed from, an agent version when the page
 * is left without saving: the "Leave" of the unsaved-changes prompt, or opening another agent or version. It runs
 * when the component using it unmounts, or when `versionId` changes to another version, for the version that was
 * open before. An empty `versionId` (the agent is loading again) is not a change. A Save or Save as Version has
 * cleared the record by then, so saved agents are not touched. Closing or reloading the browser tab cannot be
 * covered: the page cannot wait for requests there.
 */
export const useDetachAppliedAgentToolsOnLeave = versionId => {
  const dispatch = useDispatch();
  const store = useStore();
  const detachAgentAttachments = useDetachAgentAttachments();
  const reattachAgentAttachments = useReattachAgentAttachments();

  // Cleanups and later renders must see the latest detach and the version that was open last
  const detachRef = useRef(detachAgentAttachments);
  detachRef.current = detachAgentAttachments;
  const reattachRef = useRef(reattachAgentAttachments);
  reattachRef.current = reattachAgentAttachments;
  const openVersionRef = useRef(null);

  const detachVersion = useCallback(
    openVersionId => {
      if (!openVersionId) return;
      const entries = selectAppliedAttachmentsOfVersion(store.getState(), openVersionId);
      const removed = selectRemovedAttachmentsOfVersion(store.getState(), openVersionId);
      if (!entries.length && !removed.length) return;
      // Forgotten first, so a Discard right before leaving does not undo twice
      dispatch(agentAppliedAttachmentsActions.removeAppliedAttachmentsOfVersion(openVersionId));
      detachRef.current(entries);
      reattachRef.current(removed);
    },
    [dispatch, store],
  );

  useEffect(() => {
    if (!versionId) return;
    if (openVersionRef.current && openVersionRef.current !== versionId) {
      detachVersion(openVersionRef.current);
    }
    openVersionRef.current = versionId;
  }, [detachVersion, versionId]);

  useEffect(
    () => () => {
      detachVersion(openVersionRef.current);
    },
    [detachVersion],
  );
};
