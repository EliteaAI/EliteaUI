import { LATEST_VERSION_NAME } from '@/[fsd]/entities/version/lib/constants';
import { FlowEditorConstants } from '@/[fsd]/features/pipelines/flow-editor/lib/constants';
import { filterEmptyStrings } from '@/common/applicationUtils';
import { calculateNodesAndEdges } from '@/pages/Pipelines/useSavePipeline';

const { LAYOUT_VERSION } = FlowEditorConstants;

/**
 * The body of the create request for an agent or a pipeline, without the project id.
 * For a pipeline the instructions are the YAML and the canvas layout (`pipeline_settings`) is computed from it,
 * so the graph opens laid out; `flowNodes` keeps the positions the canvas already has.
 */
export const buildApplicationCreatePayload = ({ values, isPipeline, yamlCode, orientation, flowNodes }) => {
  const { nodes, edges } = isPipeline ? calculateNodesAndEdges(yamlCode, orientation, flowNodes) : {};
  const details = values?.version_details;

  return {
    name: values?.name?.trim() || '',
    description: values?.description,
    type: 'interface',
    webhook_secret: values?.webhook_secret || null,
    versions: [
      {
        name: LATEST_VERSION_NAME,
        tags: details?.tags || [],
        instructions: !isPipeline ? details?.instructions || '' : yamlCode,
        variables: details?.variables || [],
        tools: details?.tools || [],
        llm_settings: details?.llm_settings || {},
        conversation_starters: filterEmptyStrings(details?.conversation_starters),
        agent_type: details?.agent_type || 'openai',
        welcome_message: details?.welcome_message || '',
        notes: isPipeline ? details?.notes || undefined : undefined,
        pipeline_settings: isPipeline
          ? {
              nodes,
              edges,
              orientation,
              layout_version: LAYOUT_VERSION,
            }
          : undefined,
        meta: {
          ...(isPipeline ? details?.meta : {}),
          icon_meta: details?.meta?.icon_meta,
          step_limit: details?.meta?.step_limit || 25,
        },
      },
    ],
  };
};
