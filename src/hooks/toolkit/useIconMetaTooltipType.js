import { useMemo } from 'react';

import { useTheme } from '@mui/material';

import { useGetCurrentToolkitSchemas } from '@/[fsd]/features/toolkits/lib/hooks';
import { getToolkitSchema } from '@/[fsd]/shared/lib/helpers';
import { getToolIconByType } from '@/common/toolkitUtils.jsx';

export const useIconMetaTooltipType = (type, isMCP, meta) => {
  const theme = useTheme();
  const { toolkitSchemas, mcpSchemas } = useGetCurrentToolkitSchemas();

  const typeInfo = useMemo(
    () => getToolkitSchema({ type, meta }, toolkitSchemas, mcpSchemas),
    [toolkitSchemas, mcpSchemas, type, meta],
  );
  // const iconComponent = getToolIconByType(type, theme, typeInfo);

  const iconComponent = useMemo(() => {
    return typeInfo ? getToolIconByType(type, theme, { toolSchema: typeInfo, isMCP }) : null;
  }, [type, theme, typeInfo, isMCP]);

  return {
    component: iconComponent,
    alt: `${type} icon`,
    type: 'component', // Indicate we're using a component instead of URL
  };
};
