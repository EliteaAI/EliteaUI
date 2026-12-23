import { useCallback, useEffect, useRef } from 'react';

import { useDispatch, useStore } from 'react-redux';

import {
  pipelineSkillAttachmentsActions,
  selectAttachedSkillsOfVersion,
} from '@/[fsd]/features/pipelines/model';
import { useDetachSkills } from '@/[fsd]/features/skill/lib/hooks/useDetachSkills.hooks';

/**
 * Undoes the skills "Apply without Saving" of Edit with AI attached straight away.
 * - `detachAppliedSkills`: for Discard. Detaches them and forgets them.
 * - `clearAppliedSkills`: for Save, which makes the attachment part of the saved version. Only this version's skills.
 * Leaving the page without saving (the "Leave" of the unsaved-changes prompt, or opening another pipeline) runs
 * the same detach when the component using this hook unmounts. Moving to another version of the same pipeline does
 * not unmount the page, so when `versionId` changes the skills of the version that was open before are detached
 * (an empty `versionId`, while the pipeline loads again, is not a change). Closing or reloading the browser tab
 * cannot be covered: the page cannot wait for requests there.
 */
export const useDetachAppliedSkills = versionId => {
  const dispatch = useDispatch();
  const store = useStore();
  const detachSkills = useDetachSkills();

  // The unmount cleanup must use the detach of the latest render, not the one from when it was registered
  const detachSkillsRef = useRef(detachSkills);
  detachSkillsRef.current = detachSkills;
  // Read by the stable detach below, so a version change does not re-run the unmount cleanup
  const versionIdRef = useRef(versionId);
  versionIdRef.current = versionId;

  // Only the skills of the open version: several pipelines can be open in Chat at once, and each one must only
  // forget and undo its own. Without a version there is nothing to act on.
  const clearAppliedSkills = useCallback(() => {
    const currentVersionId = versionIdRef.current;
    if (!currentVersionId) return;
    dispatch(pipelineSkillAttachmentsActions.removeAttachedSkillsOfVersion(currentVersionId));
  }, [dispatch]);

  const detachAppliedSkills = useCallback(async () => {
    const currentVersionId = versionIdRef.current;
    if (!currentVersionId) return;
    const entries = selectAttachedSkillsOfVersion(store.getState(), currentVersionId);
    if (!entries.length) return;
    // Forgotten first, so a Discard followed by the unmount does not detach twice
    dispatch(pipelineSkillAttachmentsActions.removeAttachedSkillsOfVersion(currentVersionId));
    await detachSkillsRef.current(entries);
  }, [dispatch, store]);

  const openVersionRef = useRef(null);

  useEffect(() => {
    if (!versionId) return;
    const previousVersionId = openVersionRef.current;
    openVersionRef.current = versionId;
    if (!previousVersionId || previousVersionId === versionId) return;
    const entries = selectAttachedSkillsOfVersion(store.getState(), previousVersionId);
    if (!entries.length) return;
    // Forgotten first, so leaving right after does not detach them twice
    dispatch(pipelineSkillAttachmentsActions.removeAttachedSkillsOfVersion(previousVersionId));
    detachSkillsRef.current(entries);
  }, [dispatch, store, versionId]);

  useEffect(
    () => () => {
      detachAppliedSkills();
    },
    [detachAppliedSkills],
  );

  return { detachAppliedSkills, clearAppliedSkills };
};
