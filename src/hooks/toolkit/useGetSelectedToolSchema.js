import { useMemo } from 'react';

import { useGetCurrentToolkitSchemas } from '@/[fsd]/features/toolkits/lib/hooks';
import { getToolkitSchema } from '@/[fsd]/shared/lib/helpers';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { useToolkitAvailableToolsQuery } from '@/api/toolkits.js';

export const useGetSelectedToolSchema = ({
  toolkitType,
  toolkitMeta,
  toolOptionType,
  toolkitId,
  availableMcpTools,
}) => {
  const { toolkitSchemas, mcpSchemas } = useGetCurrentToolkitSchemas();
  const projectId = useSelectedProjectId();

  const toolkitTypeSchema = getToolkitSchema(
    { type: toolkitType, meta: toolkitMeta },
    toolkitSchemas,
    mcpSchemas,
  );
  const hasToolkitTypeSchema = !!toolkitTypeSchema;
  const staticToolSchema = toolkitTypeSchema?.properties?.selected_tools?.args_schemas?.[toolOptionType];

  // MCP tools have schemas pre-loaded in settings
  const mcpToolSchema = availableMcpTools?.find(it => it.value === toolOptionType)?.args_schema;

  // Only fetch dynamically for OpenAPI-like toolkits that don't have static or MCP schemas
  const shouldFetchDynamic =
    !!toolOptionType &&
    hasToolkitTypeSchema &&
    !staticToolSchema &&
    !mcpToolSchema &&
    !!projectId &&
    !!toolkitId;

  const { data: dynamicToolsData } = useToolkitAvailableToolsQuery(
    { projectId, toolkitId },
    { skip: !shouldFetchDynamic },
  );

  // Priority: static schema > MCP schema > dynamic fetched schema
  const toolSchema =
    !toolOptionType || !hasToolkitTypeSchema
      ? null
      : staticToolSchema || mcpToolSchema || dynamicToolsData?.args_schemas?.[toolOptionType] || null;

  // Flattening inputSchema inline would hand consumers a new object every render, defeating their
  // memos and re-rendering the whole parameter form on each streamed chunk of a running test.
  return useMemo(() => {
    if (!toolSchema) return null;
    if (!toolSchema.inputSchema) return toolSchema;

    return {
      properties: toolSchema.inputSchema.properties || {},
      required: toolSchema.inputSchema.required || [],
      title: toolSchema.title || toolSchema.name,
      description: toolSchema.description,
      type: 'object',
    };
  }, [toolSchema]);
};
