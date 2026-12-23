import { useSelector } from 'react-redux';

import {
  selectAppliedAttachmentsOfVersion,
  selectRemovedAttachmentsOfVersion,
} from '@/[fsd]/features/agent/model';
import { selectAttachedSkillsOfVersion } from '@/[fsd]/features/pipelines/model';

/**
 * True while Edit with AI has attached tools or skills to the open version (agent tools and skills, or pipeline skills)
 * or removed from it, and no Save has made part of it yet. They are relations the backend stores straight away, so the
 * form stays clean, yet leaving the page would detach them: they count as unsaved changes, which enables Save and Discard
 * and makes leaving ask first. Only the given version counts, so other entities open in Chat do not mark this one dirty.
 */
export const useHasPendingAiAttachments = versionId =>
  useSelector(state => {
    if (!versionId) return false;
    return (
      selectAppliedAttachmentsOfVersion(state, versionId).length > 0 ||
      selectRemovedAttachmentsOfVersion(state, versionId).length > 0 ||
      selectAttachedSkillsOfVersion(state, versionId).length > 0
    );
  });
