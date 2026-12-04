import { createElement, useMemo } from 'react';

import { useTheme } from '@mui/material';

import { ToolkitsHelpers, useGetCurrentToolkitSchemas } from '@/[fsd]/features/toolkits';
import { useSystemSenderName } from '@/[fsd]/shared/lib/hooks';
import { EntityTypeIcon } from '@/[fsd]/shared/ui/icon';
import { ChatParticipantType } from '@/common/constants';

export const useParticipantEntityIcon = participant => {
  const theme = useTheme();
  const systemSenderName = useSystemSenderName();
  const { toolkitSchemas, mcpSchemas } = useGetCurrentToolkitSchemas();

  const entityIcon = useMemo(() => {
    if (!participant?.entity_name)
      return {
        component: createElement(EntityTypeIcon, {
          type: ChatParticipantType.Dummy,
          isActive: true,
          systemSenderName,
        }),
      };

    if (
      participant?.entity_name !== ChatParticipantType.Toolkits &&
      participant?.participantType !== ChatParticipantType.Toolkits
    )
      return (
        participant?.entity_settings?.icon_meta ||
        participant?.icon_meta ||
        participant?.version_details?.icon_meta
      );

    const { iconComponent } = ToolkitsHelpers.getToolkitIcon(
      {
        type: participant?.entity_settings?.toolkit_type || participant?.type || '',
        meta: participant.meta,
      },
      theme,
      toolkitSchemas,
      participant.meta?.mcp,
      mcpSchemas,
    );

    return {
      ...(participant?.entity_settings?.icon_meta || {}),
      component: iconComponent,
    };
  }, [participant, systemSenderName, theme, toolkitSchemas, mcpSchemas]);

  return entityIcon;
};
