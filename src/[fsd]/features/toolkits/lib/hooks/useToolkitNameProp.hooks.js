import { useMemo } from 'react';

import { useGetToolkitNameFromSchema } from '@/[fsd]/features/pipelines';

export const useToolkitNameProp = (type, meta) => {
  const { getToolkitNamePropFromSchema, isNameRequired, getRequiredProperties, getSchema, schemaOfTools } =
    useGetToolkitNameFromSchema();

  const toolkitNameProp = useMemo(
    () => getToolkitNamePropFromSchema(type, meta),
    [getToolkitNamePropFromSchema, type, meta],
  );
  const requiredName = useMemo(() => isNameRequired(type, meta), [isNameRequired, type, meta]);
  const requiredDescription = useMemo(() => {
    const requiredProperties = getRequiredProperties(type, meta);
    return requiredProperties?.includes('description');
  }, [getRequiredProperties, type, meta]);

  return {
    toolkitNameProp,
    nameIsRequired: requiredName,
    descriptionIsRequired: requiredDescription,
    schemaOfTools,
    getSchema,
  };
};
