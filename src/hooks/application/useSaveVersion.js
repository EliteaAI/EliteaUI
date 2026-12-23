import { useCallback, useEffect } from 'react';

import { useFormikContext } from 'formik';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';

import { deepClone } from '@mui/x-data-grid/internals';

import { conversationStartersHelpers } from '@/[fsd]/features/agent/lib/helpers';
// Not the hooks barrel: it re-exports chat hooks that import back into this file
import { useRefetchConversationStartersLimit } from '@/[fsd]/features/agent/lib/hooks/useConversationStartersLimit.hooks';
import { agentAppliedAttachmentsActions } from '@/[fsd]/features/agent/model';
import { useSyncChatConfigParticipant } from '@/[fsd]/features/chat/participants/lib/hooks';
import { FlowEditorConstants } from '@/[fsd]/features/pipelines/flow-editor/lib/constants';
import { useApplyPipelineAttachments } from '@/[fsd]/features/pipelines/tool-picker/lib/hooks/useApplyPipelineAttachments.hooks';
import {
  useChangeNameInUrlSearchParams,
  useIsFrom,
  useSelectedProjectId,
  useStaleSaveGuard,
  useToast,
} from '@/[fsd]/shared/lib/hooks';
import { cleanLLMSettings } from '@/[fsd]/shared/lib/utils';
import { useApplicationEditMutation } from '@/api/applications';
import { useListModelsQuery } from '@/api/configurations';
import { eliteaApi } from '@/api/eliteaApi';
import clearTools, { filterEmptyStrings } from '@/common/applicationUtils';
import { buildErrorMessage } from '@/common/utils';
import useSavePipeline, { calculateNodesAndEdges } from '@/pages/Pipelines/useSavePipeline';
import RouteDefinitions from '@/routes';
import { actions as appActions } from '@/slices/applications';

import useSaveChangedTools from './useSaveChangedTools';

const { LAYOUT_VERSION } = FlowEditorConstants;

const useSaveVersion = ({ isAgent = false } = {}) => {
  const dispatch = useDispatch();
  const refetchLimit = useRefetchConversationStartersLimit();
  const handleChangeName = useChangeNameInUrlSearchParams();
  const projectId = useSelectedProjectId();
  const isFromChat = useIsFrom(RouteDefinitions.Chat);
  const { syncParticipant } = useSyncChatConfigParticipant({ projectId });
  const { toastError, toastSuccess } = useToast();
  const [saveFn, { isLoading: isSaving, reset }] = useApplicationEditMutation();
  const { onSaveTools, isSavingToolkit } = useSaveChangedTools();
  const { applyAttachments, isApplyingAttachments } = useApplyPipelineAttachments();
  const { nodes: flowNodes } = useSelector(state => state.pipelineEditor);

  // Fetch models to validate LLM settings against model capabilities
  const { data: modelsData = { items: [] } } = useListModelsQuery(
    { projectId, include_shared: true },
    { skip: !projectId },
  );

  // Get applicationId from URL params - this is always the application ID regardless of version
  // Prefer applicationId from useParams, fallback to Formik state
  const { values, resetForm, initialValues } = useFormikContext();
  const { agentId } = useParams();
  const applicationId = values?.id || parseInt(agentId, 10);

  const {
    values: { version_details = { tools: [] }, name, description, owner_id, webhook_secret },
  } = useFormikContext();
  const {
    isFromPipeline: checkedFromPipelineViaPath,
    yamlCode,
    orientation,
    duplicateNodeError,
  } = useSavePipeline();
  const isFromPipeline = !isAgent && checkedFromPipelineViaPath;
  const { id: currentUserId } = useSelector(state => state.user);
  const { captureSaveTarget, isSaveTargetCurrent } = useStaleSaveGuard(values?.id);

  const onSave = useCallback(async () => {
    // The form must belong to the agent or pipeline in the URL, otherwise its data would land on another entity
    if (agentId && values?.id && String(values.id) !== String(agentId)) {
      toastError('This page is still loading another agent or pipeline. Reload the page and try again.');
      return false;
    }
    if (isFromPipeline && duplicateNodeError) {
      toastError(duplicateNodeError);
      return false;
    }
    const saveTarget = captureSaveTarget();

    let tools = version_details?.tools;
    if (isFromPipeline) {
      // Pipelines attach what their nodes pick only now, on Save
      const applied = await applyAttachments({
        applicationId,
        versionId: version_details?.id,
        initialTools: initialValues?.version_details?.tools,
        tools,
      });
      if (!applied) return false;
      tools = applied.tools;
    } else if ((await onSaveTools()) === false) {
      return false; // Stop if toolkit save failed
    }
    const { nodes, edges } = isFromPipeline ? calculateNodesAndEdges(yamlCode, orientation, flowNodes) : {};

    // Clean LLM settings based on model capabilities
    const llmSettings = version_details.llm_settings;
    let cleanedLlmSettings = llmSettings;

    if (llmSettings?.model_name) {
      // Find the model based on the llm_settings
      const model =
        modelsData.items.find(
          m => m.name === llmSettings.model_name && m.project_id === llmSettings.model_project_id,
        ) || modelsData.items.find(m => m.name === llmSettings.model_name);

      // Clean the LLM settings to remove reasoning_effort if model doesn't support it
      cleanedLlmSettings = cleanLLMSettings(llmSettings, model);
    }

    const { error, data } = await saveFn({
      // A name the form did not change is left out, so the backend keeps its own: in Chat the form carries the
      // participant's older name, and sending it would undo a name applied by Edit with AI
      name: name === initialValues?.name ? undefined : name?.trim() || '',
      description,
      id: applicationId,
      projectId,
      owner_id,
      webhook_secret: webhook_secret || null,
      version: {
        ...version_details,
        llm_settings: cleanedLlmSettings,
        tags:
          version_details.tags?.filter(
            (tag, index, self) => self.findIndex(t => t.name === tag.name) === index,
          ) ?? [],
        tools: clearTools(tools, currentUserId),
        conversation_starters: filterEmptyStrings(version_details?.conversation_starters),
        instructions: !isFromPipeline ? version_details.instructions : yamlCode,
        pipeline_settings: isFromPipeline
          ? {
              nodes,
              edges,
              orientation,
              layout_version: LAYOUT_VERSION,
            }
          : undefined,
        meta: {
          ...(version_details?.meta || {}),
          step_limit: version_details?.meta?.step_limit || 25,
        },
      },
    });
    reset();

    if (error) {
      toastError(buildErrorMessage(error));
      // The limit may have been lowered since the editor opened; show the one the backend applied
      if (conversationStartersHelpers.isConversationStartersLimitError(error)) refetchLimit();
      if (isFromPipeline) {
        // Undo the relations applied above, so Discard leaves the backend as it was
        await applyAttachments({
          applicationId,
          versionId: version_details?.id,
          initialTools: tools,
          tools: initialValues?.version_details?.tools,
        });
      }
      return false;
    }

    // Saved: what Edit with AI attached straight away is part of the agent now, Discard must not detach it
    // Only this version's records: other agents open in Chat may still have pending attachments of their own
    dispatch(agentAppliedAttachmentsActions.removeAppliedAttachmentsOfVersion(version_details?.id));

    const cloneData = deepClone(data);
    toastSuccess(`The ${isFromPipeline ? 'pipeline' : 'agent'} has been updated`);
    // savedVersionDetails uses cleanedLlmSettings so downstream callers (e.g. entity_settings PUT)
    // send llm_settings that exactly match what was stored in DB, avoiding the validation mismatch.
    const savedVersionDetails = {
      ...version_details,
      tools,
      llm_settings: cleanedLlmSettings,
      conversation_starters: filterEmptyStrings(version_details?.conversation_starters),
      instructions: !isFromPipeline ? version_details.instructions : yamlCode,
      ...(isFromPipeline && {
        pipeline_settings: {
          nodes,
          edges,
          orientation,
          layout_version: LAYOUT_VERSION,
        },
      }),
    };
    // The update application API always returns the base version details,
    // so we must override version_details with the currently selected version's data.
    const mergedData = {
      ...cloneData,
      version_details: savedVersionDetails,
    };
    dispatch(
      eliteaApi.util.updateQueryData('applicationDetails', { applicationId, projectId }, () => {
        return mergedData;
      }),
    );
    dispatch(
      eliteaApi.util.updateQueryData(
        'getApplicationVersionDetail',
        { applicationId, projectId, versionId: version_details?.id },
        () => {
          return {
            ...savedVersionDetails, // Please note that update application API always returns the base version details, so we need to use the version details from the form which is the selected one.
          };
        },
      ),
    );
    syncParticipant({
      applicationId,
      newName: data?.name ?? (name?.trim() || ''),
      newAgentType: savedVersionDetails.agent_type,
    });

    // The user moved to another agent or pipeline while this save was in flight. The caches above are
    // keyed by the saved entity, but the form and URL now belong to the other one and must stay untouched.
    if (!isSaveTargetCurrent(saveTarget)) {
      return false;
    }

    // Only update URL name if NOT in chat (name should remain conversation name in chat)
    if (!isFromChat) {
      handleChangeName(name);
    }
    resetForm?.({
      values: mergedData,
    });

    return savedVersionDetails;
  }, [
    onSaveTools,
    applyAttachments,
    refetchLimit,
    initialValues?.version_details?.tools,
    initialValues?.name,
    isFromPipeline,
    yamlCode,
    duplicateNodeError,
    orientation,
    flowNodes,
    version_details,
    saveFn,
    name,
    description,
    applicationId,
    projectId,
    owner_id,
    webhook_secret,
    currentUserId,
    isFromChat,
    reset,
    resetForm,
    modelsData.items,
    toastError,
    toastSuccess,
    dispatch,
    handleChangeName,
    syncParticipant,
    agentId,
    values?.id,
    captureSaveTarget,
    isSaveTargetCurrent,
  ]);

  useEffect(() => {
    dispatch(appActions.setIsSaving(isSaving));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSaving]);

  return { onSave, isSaving: isSaving || isSavingToolkit || isApplyingAttachments };
};

export default useSaveVersion;
