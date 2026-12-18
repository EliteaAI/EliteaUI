import { useCallback, useRef } from 'react';

import { useFormikContext } from 'formik';
import { useDispatch, useStore } from 'react-redux';

import {
  agentAppliedAttachmentsActions,
  selectAppliedAttachmentsOfVersion,
} from '@/[fsd]/features/agent/model';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { useLazyGetApplicationVersionDetailQuery } from '@/api';

import { useDetachAgentAttachments } from './useDetachAgentAttachments.hooks';

/**
 * Undoes the tools and skills "Apply without Saving" of Edit with AI attached to the open agent version straight
 * away. For Discard: it detaches them, then loads the version again so the form shows what the agent has now.
 * Resolves with nothing to do when no Apply attached anything to this version. A failure is reported as one
 * warning and never thrown, so the Discard carries on.
 */
export const useDetachAppliedAgentTools = () => {
  const dispatch = useDispatch();
  const store = useStore();
  const projectId = useSelectedProjectId();
  const formik = useFormikContext();
  const [fetchVersionDetails] = useLazyGetApplicationVersionDetailQuery();
  const detachAgentAttachments = useDetachAgentAttachments();

  // The refresh runs after requests, so it must see the form as it is then, not as it was at the click
  const formikRef = useRef(formik);
  formikRef.current = formik;

  return useCallback(async () => {
    const versionId = formikRef.current.values?.version_details?.id;
    const entries = selectAppliedAttachmentsOfVersion(store.getState(), versionId);
    if (!versionId || !entries.length) return;
    // Forgotten first, so a second Discard does not detach twice
    dispatch(agentAppliedAttachmentsActions.removeAppliedAttachmentsOfVersion(versionId));

    await detachAgentAttachments(entries);

    const { data: freshVersion } = await fetchVersionDetails({
      projectId,
      applicationId: formikRef.current.values?.id,
      versionId,
    });
    if (!freshVersion) return;
    const { initialValues, resetForm } = formikRef.current;
    resetForm({
      values: {
        ...initialValues,
        version_details: { ...initialValues.version_details, tools: freshVersion.tools },
      },
    });
  }, [detachAgentAttachments, dispatch, fetchVersionDetails, projectId, store]);
};
