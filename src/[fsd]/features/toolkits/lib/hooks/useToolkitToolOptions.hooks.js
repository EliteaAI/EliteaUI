import { useMemo } from 'react';

import { useFormikContext } from 'formik';

import { useGetCurrentToolkitSchemas } from '@/[fsd]/features/toolkits/lib/hooks/useGetCurrentToolkitSchemas.hooks';
import { getToolkitSchema } from '@/[fsd]/shared/lib/helpers';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { useToolkitAvailableToolsQuery } from '@/api/toolkits.js';

export const useToolkitToolOptions = ({ toolkitId }) => {
  const { values } = useFormikContext();
  const projectId = useSelectedProjectId();
  const { toolkitSchemas, mcpSchemas } = useGetCurrentToolkitSchemas();
  const selectedToolsSchema = getToolkitSchema(values, toolkitSchemas, mcpSchemas)?.properties
    ?.selected_tools;

  const schemaToolNames = useMemo(() => {
    const argsSchemasKeys = Object.keys(selectedToolsSchema?.args_schemas || {});
    if (argsSchemasKeys.length) return argsSchemasKeys;
    return [...(selectedToolsSchema?.items?.enum || [])];
  }, [selectedToolsSchema?.args_schemas, selectedToolsSchema?.items?.enum]);

  const shouldFetchDynamicTools = useMemo(() => {
    if (!projectId || !toolkitId) return false;
    if (schemaToolNames.length) return false;
    return true;
  }, [projectId, schemaToolNames.length, toolkitId]);

  const { data: toolkitAvailableToolsData } = useToolkitAvailableToolsQuery(
    { projectId, toolkitId },
    { skip: !shouldFetchDynamicTools },
  );

  const dynamicToolNames = useMemo(() => {
    const tools = toolkitAvailableToolsData?.tools || [];
    return tools.map(t => t?.name).filter(name => typeof name === 'string' && name.trim());
  }, [toolkitAvailableToolsData?.tools]);

  const dynamicOrSchemaToolNames = useMemo(
    () => (dynamicToolNames.length ? dynamicToolNames : schemaToolNames),
    [dynamicToolNames, schemaToolNames],
  );

  const allToolsOptions = useMemo(() => {
    const explicitSelectedTools = values?.settings?.selected_tools || [];
    const hasExplicitSelection = Array.isArray(explicitSelectedTools) && explicitSelectedTools.length > 0;
    const availableTools = hasExplicitSelection ? explicitSelectedTools : dynamicOrSchemaToolNames;

    return (availableTools || [])
      .map(tool => ({
        label:
          typeof tool === 'string'
            ? (tool.charAt(0).toUpperCase() + tool.slice(1)).replaceAll('_', ' ')
            : tool?.name,
        value: tool,
      }))
      .sort((a, b) => (a.label || '').toLowerCase().localeCompare((b.label || '').toLowerCase()));
  }, [dynamicOrSchemaToolNames, values?.settings?.selected_tools]);

  return { allToolsOptions };
};
