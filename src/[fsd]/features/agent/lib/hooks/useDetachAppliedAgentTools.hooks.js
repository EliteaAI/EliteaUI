import { useCallback, useRef } from 'react';

import { useFormikContext } from 'formik';
import { useDispatch, useStore } from 'react-redux';

import {
  agentAppliedAttachmentsActions,
  selectAppliedAttachmentsOfVersion,
} from '@/[fsd]/features/agent/model';
import { useDetachSkills } from '@/[fsd]/features/skill/lib/hooks/useDetachSkills.hooks';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import {
  useLazyGetApplicationVersionDetailQuery,
  useToolkitAssociateMutation,
  useUpdateApplicationRelationMutation,
} from '@/api';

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
  const { toastWarning } = useToast();
  const formik = useFormikContext();
  const [associateToolkit] = useToolkitAssociateMutation();
  const [updateApplicationRelation] = useUpdateApplicationRelationMutation();
  const [fetchVersionDetails] = useLazyGetApplicationVersionDetailQuery();
  const detachSkills = useDetachSkills();

  // The refresh runs after requests, so it must see the form as it is then, not as it was at the click
  const formikRef = useRef(formik);
  formikRef.current = formik;

  return useCallback(async () => {
    const versionId = formikRef.current.values?.version_details?.id;
    const entries = selectAppliedAttachmentsOfVersion(store.getState(), versionId);
    if (!versionId || !entries.length) return;
    // Forgotten first, so a second Discard does not detach twice
    dispatch(agentAppliedAttachmentsActions.removeAppliedAttachmentsOfVersion(versionId));

    const skills = entries.filter(entry => entry.kind === 'skill');
    const results = await Promise.allSettled([
      ...entries
        .filter(entry => entry.kind === 'toolkit')
        .map(entry =>
          associateToolkit({
            projectId,
            toolkitId: entry.toolkitId,
            entity_version_id: entry.versionId,
            entity_id: entry.entityId,
            entity_type: 'agent',
            has_relation: false,
          }).unwrap(),
        ),
      ...entries
        .filter(entry => entry.kind === 'application')
        .map(entry =>
          updateApplicationRelation({
            projectId: entry.applicationProjectId,
            selectedApplicationId: entry.applicationId,
            selectedVersionId: entry.applicationVersionId,
            application_id: entry.entityId,
            version_id: entry.versionId,
            has_relation: false,
          }).unwrap(),
        ),
    ]);
    const failedTools = results.filter(result => result.status === 'rejected').length;
    // Reports its own failures
    await detachSkills(skills);
    if (failedTools) {
      toastWarning(`${failedTools} tool(s) added by AI could not be detached. Remove them manually.`);
    }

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
  }, [
    associateToolkit,
    detachSkills,
    dispatch,
    fetchVersionDetails,
    projectId,
    store,
    toastWarning,
    updateApplicationRelation,
  ]);
};
