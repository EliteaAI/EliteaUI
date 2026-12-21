import { useSelector } from 'react-redux';

import {
  selectAppliedAttachmentsOfVersion,
  selectRemovedAttachmentsOfVersion,
} from '@/[fsd]/features/agent/model';
import { selectAttachedSkills } from '@/[fsd]/features/pipelines/model';

/**
 * True while Edit with AI has attached tools or skills to the open agent version (or removed from it, or skills attached to the
 * open pipeline) that no Save has made part of it yet. They are relations the backend stores straight away, so the form stays
 * clean, yet leaving the page would detach them: they count as unsaved changes, which enables Save and Discard
 * and makes leaving ask first.
 */
export const useHasPendingAiAttachments = versionId =>
  useSelector(state => {
    const pendingOfAgent = versionId
      ? selectAppliedAttachmentsOfVersion(state, versionId).length > 0 ||
        selectRemovedAttachmentsOfVersion(state, versionId).length > 0
      : false;
    return pendingOfAgent || selectAttachedSkills(state).length > 0;
  });
