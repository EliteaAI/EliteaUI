import { useEffect, useMemo, useRef } from 'react';

import YAML from 'js-yaml';
import { useDispatch } from 'react-redux';
import { useParams } from 'react-router-dom';

import { deepClone } from '@mui/x-data-grid/internals';

import { LATEST_VERSION_NAME } from '@/[fsd]/entities/version/lib/constants';
import { FlowEditorConstants } from '@/[fsd]/features/pipelines/flow-editor/lib/constants';
import {
  FlowEditorHelpers,
  LayoutHelpers,
  ParsePipelineHelpers,
} from '@/[fsd]/features/pipelines/flow-editor/lib/helpers';
import { DEFAULT_PIPELINE_KEY } from '@/[fsd]/features/pipelines/lib/constants';
import { AutoRoutingConstants, InternalToolsConstants } from '@/[fsd]/shared/lib/constants';
import { useSelectedProjectId, useViewMode } from '@/[fsd]/shared/lib/hooks';
import { cleanLLMSettings, defaultModelForSurface, generateLLMSettings } from '@/[fsd]/shared/lib/utils';
import {
  useApplicationDetailsQuery,
  usePublicApplicationDetailsQuery,
  useUpdateApplicationVersionMutation,
} from '@/api/applications.js';
import { useListModelsQuery } from '@/api/configurations';
import { useAuthorModuleSettingsQuery } from '@/api/social';
import { PUBLIC_PROJECT_ID, ViewMode } from '@/common/constants.js';
import { actions } from '@/slices/pipeline';
import { actions as editorActions } from '@/slices/pipelineEditor';

const { ORIENTATION, PIPELINE_STATE, PipelineNodeTypes } = FlowEditorConstants;

const { MODEL_SURFACES } = AutoRoutingConstants;

export const useCreateApplicationInitialValues = forPipeline => {
  const selectedProjectId = useSelectedProjectId();
  // #6285: module toggles are scoped per project, not sourced from the global user redux state.
  const { data: moduleSettingsData } = useAuthorModuleSettingsQuery(selectedProjectId, {
    skip: !selectedProjectId,
  });
  const defaultAgentInternalTools = useMemo(
    () => InternalToolsConstants.getEnabledAgentInternalToolNames(moduleSettingsData ?? {}),
    [moduleSettingsData],
  );
  const { data: modelsData = { items: [], total: 0 } } = useListModelsQuery(
    {
      projectId: selectedProjectId,
      include_shared: true,
    },
    { skip: !selectedProjectId },
  );
  const defaultModel = useMemo(() => {
    return defaultModelForSurface(modelsData, forPipeline ? MODEL_SURFACES.pipeline : MODEL_SURFACES.agent);
  }, [modelsData, forPipeline]);
  const initialValues = useMemo(
    () => ({
      name: '',
      description: '',
      type: 'interface',
      versions: [
        {
          name: LATEST_VERSION_NAME,
          tags: [],
        },
      ],
      version_details: {
        conversation_starters: [],
        llm_settings: generateLLMSettings(defaultModel, {}, { includeModelInfo: true }),
        instructions: '',
        welcome_message: '',
        pipeline_settings: forPipeline
          ? {
              nodes: [],
              edges: [],
            }
          : undefined,
        variables: [],
        tools: [],
        agent_type: forPipeline ? 'pipeline' : undefined,
        meta: {
          step_limit: 25,
          internal_tools: defaultAgentInternalTools,
        },
        notes: '',
      },
      yamlJsonObject: undefined,
    }),
    [defaultAgentInternalTools, defaultModel, forPipeline],
  );

  return {
    modelsData,
    initialValues,
  };
};

// Stable empty object to prevent infinite re-renders
const EMPTY_APPLICATION_DATA = {};

const useApplicationInitialValues = forPipeline => {
  const dispatch = useDispatch();
  const currentProjectId = useSelectedProjectId();
  const viewMode = useViewMode();
  const projectId = useMemo(
    () => (viewMode === ViewMode.Public ? PUBLIC_PROJECT_ID : currentProjectId),
    [currentProjectId, viewMode],
  );
  const { agentId } = useParams();
  const applicationId = useMemo(() => {
    return agentId ? parseInt(agentId, 10) : null;
  }, [agentId]);

  // Fetch models to clean LLM settings based on capabilities
  const { data: modelsData = { items: [] } } = useListModelsQuery(
    { projectId: currentProjectId, include_shared: true },
    { skip: !currentProjectId },
  );

  const [updateApplicationVersion] = useUpdateApplicationVersionMutation();
  const savedVersionsRef = useRef(new Set());
  const {
    data: privateApplicationData,
    isFetching: isFetchingPrivate,
    isError: isPrivateError,
    error: privateError,
  } = useApplicationDetailsQuery(
    { projectId, applicationId },
    { skip: !projectId || !applicationId || viewMode === ViewMode.Public },
  );
  const {
    data: publicApplicationData,
    isFetching: isFetchingPublic,
    isError: isPublicError,
    error: publicError,
  } = usePublicApplicationDetailsQuery(
    { projectId, applicationId },
    { skip: !projectId || !applicationId || projectId != PUBLIC_PROJECT_ID || viewMode !== ViewMode.Public },
  );
  const applicationData = useMemo(
    () =>
      viewMode === ViewMode.Owner
        ? privateApplicationData || EMPTY_APPLICATION_DATA
        : publicApplicationData || EMPTY_APPLICATION_DATA,
    [privateApplicationData, publicApplicationData, viewMode],
  );

  const isFetching = useMemo(
    () => (viewMode === ViewMode.Owner ? isFetchingPrivate : isFetchingPublic),
    [isFetchingPrivate, isFetchingPublic, viewMode],
  );
  const isError = useMemo(
    () => (viewMode === ViewMode.Owner ? isPrivateError : isPublicError),
    [isPrivateError, isPublicError, viewMode],
  );
  const error = useMemo(
    () => (viewMode === ViewMode.Owner ? privateError : publicError),
    [viewMode, privateError, publicError],
  );

  const { initialValues, initialPipeline } = useMemo(() => {
    if (!forPipeline) {
      if (!applicationData?.version_details) {
        return { initialValues: applicationData };
      }
      return {
        initialValues: {
          ...applicationData,
          version_details: {
            ...applicationData.version_details,
            notes: applicationData.version_details.notes ?? '',
          },
        },
      };
    } else {
      let parsedYamlJson = undefined;
      try {
        parsedYamlJson = YAML.load(applicationData?.version_details?.instructions);
      } catch {
        // YAML parsing failed, parsedYamlJson remains undefined
      }
      const savedOrientation =
        applicationData.version_details?.pipeline_settings?.orientation || ORIENTATION.vertical;
      if (
        !applicationData.version_details?.pipeline_settings?.nodes?.length ||
        !applicationData.version_details?.pipeline_settings?.edges?.length ||
        !applicationData.version_details?.pipeline_settings?.nodes.find(
          node => node.type === PipelineNodeTypes.End,
        )
      ) {
        const { nodes: parsedNodes, edges: parsedEdges } = ParsePipelineHelpers.parseYaml(
          parsedYamlJson,
          savedOrientation,
        );
        const { nodes, edges } = LayoutHelpers.doLayout({
          nodes: parsedNodes,
          edges: parsedEdges,
          orientation: savedOrientation,
          flowNodes: applicationData.version_details?.pipeline_settings?.nodes || [],
        });
        return {
          initialValues: {
            ...applicationData,
            version_details: {
              ...applicationData.version_details,
              notes: applicationData.version_details?.notes ?? '',
              pipeline_settings: {
                nodes: nodes.map(node =>
                  FlowEditorHelpers.convertNode(
                    node,
                    applicationData.version_details?.pipeline_settings?.layout_version,
                  ),
                ),
                edges,
                orientation: savedOrientation,
                layout_version: applicationData.version_details?.pipeline_settings?.layout_version,
              },
            },
          },
          initialPipeline: {
            nodes: nodes.map(node =>
              FlowEditorHelpers.convertNode(
                node,
                applicationData.version_details?.pipeline_settings?.layout_version,
              ),
            ),
            edges,
            yamlJsonObject: parsedYamlJson,
            yamlCode: applicationData?.version_details?.instructions,
            layout_version: applicationData.version_details?.pipeline_settings?.layout_version,
            orientation: savedOrientation,
          },
        };
      } else {
        const cloneNodes = applicationData.version_details.pipeline_settings.nodes
          .map(node =>
            FlowEditorHelpers.convertNode(
              deepClone(node),
              applicationData.version_details?.pipeline_settings?.layout_version,
            ),
          )
          .filter(node => node.type !== PIPELINE_STATE);
        return {
          initialValues: {
            ...applicationData,
            version_details: {
              ...applicationData.version_details,
              notes: applicationData.version_details?.notes ?? '',
              pipeline_settings: {
                ...applicationData.version_details?.pipeline_settings,
                nodes: [...cloneNodes],
              },
            },
          },
          initialPipeline: {
            nodes: cloneNodes,
            edges: applicationData.version_details.pipeline_settings.edges,
            yamlJsonObject: parsedYamlJson,
            yamlCode: applicationData?.version_details?.instructions,
            layout_version: applicationData.version_details?.pipeline_settings?.layout_version,
            orientation: savedOrientation,
          },
        };
      }
    }
  }, [applicationData, forPipeline]);

  // Tracks the (versionId, yamlCode) pair last dispatched via this effect so that a cache
  // update from fetchApplicationDetails (e.g. after AI apply) returning the same stale server
  // YAML does not overwrite a newer pipeline state applied directly to Redux.
  // Keyed on version id + YAML so switching to another version with the same YAML content
  // (e.g. two empty versions) still triggers re-initialization.
  const lastInitYamlRef = useRef(undefined);

  // The page clears the pipeline slot on unmount; a StrictMode remount keeps refs, so without this
  // reset the guard would skip re-initialising the cleared slot and leave the flow and YAML empty
  useEffect(
    () => () => {
      lastInitYamlRef.current = undefined;
    },
    [],
  );

  useEffect(() => {
    if (forPipeline && Object.keys(applicationData).length && initialPipeline) {
      // Skip if the server returned the exact (versionId, yamlCode) pair we already initialized from.
      const currentYaml = initialPipeline.yamlCode ?? '';
      const currentVersionId = applicationData?.version_details?.id;
      const cacheKey = `${currentVersionId}|${currentYaml}`;
      if (lastInitYamlRef.current !== undefined && cacheKey === lastInitYamlRef.current) {
        return;
      }
      lastInitYamlRef.current = cacheKey;
      // Claim the default key before writing pipeline data so selectActivePipeline
      // always reads from the correct slot even when navigating from a Canvas tab
      // that left activePipelineKey pointing at a per-tab key.
      dispatch(actions.setActivePipelineKey(DEFAULT_PIPELINE_KEY));
      dispatch(
        actions.initThePipeline({
          ...initialPipeline,
        }),
      );
      dispatch(editorActions.resetPipelineEditor());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPipeline]);

  // Save generated pipeline_settings back to backend for old imported versions
  useEffect(() => {
    const versionId = applicationData?.version_details?.id;
    const hasPipelineSettings =
      Object.keys(applicationData?.version_details?.pipeline_settings || {}).length > 0;
    const hasGeneratedPipeline = initialPipeline?.nodes?.length > 0 && initialPipeline?.edges?.length > 0;

    // Only save if:
    // 1. This is a pipeline
    // 2. Backend doesn't have pipeline_settings
    // 3. We successfully generated them
    // 4. We haven't already saved this version
    // 5. We're not in public view mode (can't update public versions)
    if (
      forPipeline &&
      versionId &&
      !hasPipelineSettings &&
      hasGeneratedPipeline &&
      !savedVersionsRef.current.has(versionId) &&
      viewMode === ViewMode.Owner &&
      projectId &&
      applicationId
    ) {
      savedVersionsRef.current.add(versionId);

      // Save the generated pipeline_settings to the backend with complete version details
      const versionDetails = applicationData.version_details;
      const pipelineSettings = initialValues?.version_details?.pipeline_settings;

      if (pipelineSettings && versionDetails) {
        // Find the model based on the llm_settings to clean the payload
        const modelName = versionDetails.llm_settings?.model_name;
        const modelProjectId = versionDetails.llm_settings?.model_project_id;
        const model =
          modelsData.items.find(m => m.name === modelName && m.project_id === modelProjectId) ||
          modelsData.items.find(m => m.name === modelName);

        // Clean LLM settings to remove reasoning_effort if model doesn't support it
        const cleanedLlmSettings = cleanLLMSettings(versionDetails.llm_settings, model);

        updateApplicationVersion({
          projectId,
          applicationId,
          versionId,
          // Complete payload structure required by API
          name: versionDetails.name,
          tags: versionDetails.tags || [],
          instructions: versionDetails.instructions,
          llm_settings: cleanedLlmSettings,
          variables: versionDetails.variables || [],
          tools: versionDetails.tools || [],
          conversation_starters: versionDetails.conversation_starters || [],
          agent_type: versionDetails.agent_type,
          welcome_message: versionDetails.welcome_message || '',
          meta: versionDetails.meta || {},
          notes: versionDetails.notes,
          pipeline_settings: pipelineSettings,
        })
          .unwrap()
          .then(() => {
            // Successfully saved generated pipeline_settings
          })
          .catch(() => {
            // Failed to save pipeline_settings, remove from saved set to retry
          });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialValues]);

  return {
    isFetching,
    initialValues,
    applicationId,
    isError,
    error,
    modelsData,
  };
};

export default useApplicationInitialValues;
