import { useCallback } from 'react';

import { useCreateFromDraftNavigation } from '@/[fsd]/entities/edit-entity-with-ai/lib/hooks/useCreateFromDraftNavigation.hooks';
import { LATEST_VERSION_NAME } from '@/[fsd]/entities/version';
import { conversationStartersHelpers } from '@/[fsd]/features/agent/lib/helpers';
import { AutoRoutingConstants } from '@/[fsd]/shared/lib/constants';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { defaultModelForSurface, generateLLMSettings } from '@/[fsd]/shared/lib/utils';
import {
  useApplicationCreateMutation,
  useLazyApplicationDetailsQuery,
  useListModelsQuery,
  useToolkitAssociateMutation,
  useUpdateApplicationRelationMutation,
} from '@/api';
import { filterEmptyStrings } from '@/common/applicationUtils';
import { buildErrorMessage, contextResolver } from '@/common/utils';
import { mapAssociationError } from '@/hooks/application/useAgentPipelineAssociation';
import RouteDefinitions from '@/routes';

import { useAttachSuggestedSkills } from './useAttachSuggestedSkills.hooks';
import { useRefetchConversationStartersLimit } from './useConversationStartersLimit.hooks';

const { MODEL_SURFACES } = AutoRoutingConstants;

/**
 * Creates the agent of a Build with AI draft: the agent itself, then the selected toolkits, agents,
 * pipelines and skills, then either hands the new agent to `onAgentCreated` (chat editor) or opens it.
 *
 * `onAgentCreated` stays the last step: in the chat editor it switches the editor to the new agent and
 * unmounts the caller.
 */
export const useCreateAgentFromDraft = ({ onAgentCreated } = {}) => {
  const projectId = useSelectedProjectId();
  const { toastWarning } = useToast();
  const { releaseCreateForm, redirectToEntity } = useCreateFromDraftNavigation();

  const [createApplication] = useApplicationCreateMutation();
  const refetchStartersLimit = useRefetchConversationStartersLimit();
  const [associateToolkit] = useToolkitAssociateMutation();
  const [updateApplicationRelation] = useUpdateApplicationRelationMutation();
  const [fetchApplicationDetails] = useLazyApplicationDetailsQuery();
  const attachSkills = useAttachSuggestedSkills();

  const { data: modelsData = { items: [] } } = useListModelsQuery(
    { projectId, include_shared: true },
    { skip: !projectId },
  );
  const defaultModel = defaultModelForSurface(modelsData, MODEL_SURFACES.agent);

  const associateToolkits = useCallback(
    async (versionId, entityId, toolkits) => {
      if (!versionId || !toolkits.length) return;
      await Promise.allSettled(
        toolkits.map(t =>
          associateToolkit({
            projectId,
            toolkitId: t.id,
            entity_version_id: versionId,
            entity_id: entityId,
            entity_type: 'agent',
            has_relation: true,
          }).unwrap(),
        ),
      );
    },
    [associateToolkit, projectId],
  );

  const associateApplications = useCallback(
    async (versionId, entityId, apps) => {
      if (!versionId || !apps.length) return;
      const results = await Promise.allSettled(
        apps.map(async a => {
          const appProjectId = a.project_id ?? projectId;
          const { data: appDetails } = await fetchApplicationDetails({
            projectId: appProjectId,
            applicationId: a.id,
          });
          if (!appDetails?.version_details?.id) return;
          try {
            return await updateApplicationRelation({
              projectId: appProjectId,
              selectedApplicationId: a.id,
              selectedVersionId: appDetails.version_details.id,
              application_id: entityId,
              version_id: versionId,
              has_relation: true,
            }).unwrap();
          } catch (error) {
            // Re-throw with the entity name attached so the aggregate handler can name it.
            throw { name: a.name, entityLabel: a.agent_type === 'pipeline' ? 'pipeline' : 'agent', error };
          }
        }),
      );
      // A suggested container/circular agent is rejected by the backend while the parent agent is still
      // created with the tools that did bind, so warn (non-fatal) instead of failing.
      results
        .filter(r => r.status === 'rejected')
        .forEach(r => {
          const { name, entityLabel, error } = r.reason || {};
          const rawMsg = error?.data?.error || buildErrorMessage(error);
          toastWarning(mapAssociationError(rawMsg, name || 'agent', { action: 'add', entityLabel }));
        });
    },
    [fetchApplicationDetails, updateApplicationRelation, projectId, toastWarning],
  );

  return useCallback(
    async ({ values, formValues, selected }) => {
      // What the user already set on the create page (tags, icon, step limit, model) is kept
      const formDetails = formValues?.version_details || {};
      let result;
      try {
        result = await createApplication({
          projectId,
          name: (values.name || '').trim(),
          description: values.description || '',
          type: 'interface',
          versions: [
            {
              name: LATEST_VERSION_NAME,
              instructions: values.instructions || '',
              // The values the user set on the create page stay; a variable no longer in the instructions is dropped
              variables: contextResolver(values.instructions).map(name => ({
                name,
                value: formDetails.variables?.find(variable => variable.name === name)?.value ?? '',
              })),
              tools: [],
              tags: formDetails.tags || [],
              llm_settings: formDetails.llm_settings?.model_name
                ? formDetails.llm_settings
                : generateLLMSettings(defaultModel, {}, { includeModelInfo: true }),
              conversation_starters: filterEmptyStrings(values.conversation_starters),
              agent_type: 'openai',
              welcome_message: values.welcome_message || '',
              meta: {
                icon_meta: formDetails.meta?.icon_meta,
                step_limit: formDetails.meta?.step_limit || 25,
              },
            },
          ],
        }).unwrap();
      } catch (error) {
        // The limit may have changed since the modal opened; the review step picks up the new one
        if (conversationStartersHelpers.isConversationStartersLimitError(error)) refetchStartersLimit();
        throw error;
      }

      const entityId = result.id;
      const versionId = result.version_details?.id;

      await associateToolkits(versionId, entityId, selected.toolkits);
      await associateApplications(versionId, entityId, selected.applications);
      await attachSkills(selected.skills, versionId);

      if (onAgentCreated) {
        onAgentCreated(result);
        return;
      }

      releaseCreateForm();
      redirectToEntity(RouteDefinitions.Applications, entityId, result.name);
    },
    [
      createApplication,
      projectId,
      defaultModel,
      refetchStartersLimit,
      associateToolkits,
      associateApplications,
      attachSkills,
      onAgentCreated,
      releaseCreateForm,
      redirectToEntity,
    ],
  );
};
