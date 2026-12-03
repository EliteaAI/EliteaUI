import { useCallback } from 'react';

import { useSelector } from 'react-redux';

import { ToolkitsHelpers } from '@/[fsd]/features/toolkits';
import { getToolkitSchema } from '@/[fsd]/shared/lib/helpers';

export const useGetToolkitNameFromSchema = () => {
  const schemaOfTools = useSelector(state => state.applications.toolkitSchemas || {});
  const mcpSchemas = useSelector(state => state.applications.mcpSchemas);

  const getToolkitNameFromSchema = useCallback(
    toolkit => ToolkitsHelpers.genToolkitName(toolkit, schemaOfTools, mcpSchemas),
    [schemaOfTools, mcpSchemas],
  );

  const getSchema = useCallback(
    (type, meta) => getToolkitSchema({ type, meta }, schemaOfTools, mcpSchemas) || {},
    [schemaOfTools, mcpSchemas],
  );

  const getToolkitNamePropFromSchema = useCallback(
    (type, meta) => {
      const schema = getSchema(type, meta);
      const [key] = Object.entries(schema.properties || {}).find(([, value]) => value.toolkit_name) || [];
      return key;
    },
    [getSchema],
  );

  const getRequiredProperties = useCallback(
    (type, meta) => {
      const schema = getSchema(type, meta);
      return schema.required || [];
    },
    [getSchema],
  );

  const getSelectedTools = useCallback(
    (type, meta) => {
      const schema = getSchema(type, meta);
      return Object.keys(schema.properties?.selected_tools?.args_schemas || {}) || [];
    },
    [getSchema],
  );

  const isNameRequired = useCallback(
    (type, meta) => {
      return getSchema(type, meta).name_required !== false;
    },
    [getSchema],
  );

  return {
    getToolkitNameFromSchema,
    getToolkitNamePropFromSchema,
    getRequiredProperties,
    getSchema,
    schemaOfTools,
    isNameRequired,
    getSelectedTools,
  };
};
