import { useCallback } from 'react';

import { useDispatch } from 'react-redux';

import { useCreateFromDraftNavigation } from '@/[fsd]/entities/edit-entity-with-ai/lib/hooks/useCreateFromDraftNavigation.hooks';
import { conversationStartersHelpers } from '@/[fsd]/features/agent/lib/helpers';
import { useRefetchConversationStartersLimit } from '@/[fsd]/features/agent/lib/hooks/useConversationStartersLimit.hooks';
import { FlowEditorConstants } from '@/[fsd]/features/pipelines/flow-editor/lib/constants';
import { buildApplicationCreatePayload } from '@/[fsd]/features/pipelines/lib/helpers/applicationCreatePayload.helpers';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { useApplicationCreateMutation } from '@/api/applications';
import { useCreateApplicationInitialValues } from '@/pages/Applications/useApplicationInitialValues';
import RouteDefinitions from '@/routes';
import { actions as pipelineActions } from '@/slices/pipeline';

import { useAttachSkills } from './useAttachSkills.hooks';

/**
 * Creates the pipeline of a Build with AI draft, attaches the skills it suggested (the create request has no
 * skills field, so they need the new version) and opens the new pipeline.
 *
 * Starts from the create page's own initial values (model, step limit, internal tools) and, when the window was
 * opened on the create page, from what the user already set there (`formValues`: tags, icon, step limit, notes),
 * so a pipeline built here is the same as one created there.
 */
export const useCreatePipelineFromDraft = () => {
  const dispatch = useDispatch();
  const projectId = useSelectedProjectId();
  const { releaseCreateForm, redirectToEntity } = useCreateFromDraftNavigation();
  const { initialValues } = useCreateApplicationInitialValues(true);
  const [createApplication] = useApplicationCreateMutation();
  const refetchStartersLimit = useRefetchConversationStartersLimit();
  const attachSkills = useAttachSkills();

  return useCallback(
    async ({ values, formValues, tools = [], skills = [] }) => {
      // What the user already set on the create page (tags, icon, step limit, notes, model) is kept; only the
      // fields the draft decides are replaced
      const payloadValues = {
        ...initialValues,
        ...formValues,
        name: values.name,
        description: values.description,
        version_details: {
          ...initialValues.version_details,
          ...formValues?.version_details,
          instructions: values.pipeline_yaml,
          tools,
          welcome_message: values.welcome_message,
          conversation_starters: values.conversation_starters,
        },
      };

      let result;
      try {
        result = await createApplication({
          projectId,
          ...buildApplicationCreatePayload({
            values: payloadValues,
            isPipeline: true,
            yamlCode: values.pipeline_yaml,
            orientation: FlowEditorConstants.ORIENTATION.vertical,
          }),
        }).unwrap();
      } catch (error) {
        // The limit may have changed since the modal opened; the review step picks up the new one
        if (conversationStartersHelpers.isConversationStartersLimitError(error)) refetchStartersLimit();
        throw error;
      }

      await attachSkills(skills, result.version_details?.id);

      // The create page's YAML and canvas count as saved, or the tab bar would block the redirect again once the
      // form is clean (its unsaved-changes check also looks at the pipeline state)
      dispatch(pipelineActions.markPipelineSaved());
      releaseCreateForm();
      redirectToEntity(RouteDefinitions.Pipelines, result.id, result.name);
    },
    [
      attachSkills,
      createApplication,
      dispatch,
      initialValues,
      projectId,
      redirectToEntity,
      refetchStartersLimit,
      releaseCreateForm,
    ],
  );
};
