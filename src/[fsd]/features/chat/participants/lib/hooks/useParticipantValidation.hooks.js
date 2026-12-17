import { useMemo } from 'react';

import { parseValidationRefusal } from '@/[fsd]/features/chat/lib/helpers/refusal.helpers';
import { ValidationErrorHelpers } from '@/[fsd]/shared/lib/helpers';
import { ChatParticipantType } from '@/common/constants';
import useValidateApplicationVersion, {
  useToolsValidationInfo,
} from '@/hooks/application/useValidateApplicationVersion';
import useValidateToolkit, { useToolkitValidationInfo } from '@/hooks/application/useValidateToolkit';

// Stable reference: a fresh `[]` each render would invalidate every memo downstream
const EMPTY_TOOLS = [];

export const useParticipantValidation = ({
  participant,
  originalDetails,
  entity_meta,
  type,
  isToolkitParticipant,
  isPublishedParticipant,
}) => {
  useValidateApplicationVersion(
    !isPublishedParticipant &&
      (type === ChatParticipantType.Applications || type === ChatParticipantType.Pipelines) &&
      originalDetails?.version_details?.tools
      ? {
          applicationId: entity_meta?.id,
          projectId: entity_meta?.project_id,
          versionId: participant.entity_settings?.version_id,
        }
      : {},
  );

  useValidateToolkit(
    isToolkitParticipant
      ? { toolkitId: entity_meta?.id, projectId: entity_meta?.project_id, forceSkip: !isToolkitParticipant }
      : {},
  );

  const { totalValidationInfo } = useToolsValidationInfo({
    applicationId: isPublishedParticipant ? undefined : entity_meta?.id,
    projectId: entity_meta?.project_id,
    versionId: participant.entity_settings?.version_id,
    tools: isPublishedParticipant ? EMPTY_TOOLS : originalDetails?.version_details?.tools || EMPTY_TOOLS,
  });

  const { toolkitValidationInfoList } = useToolkitValidationInfo(
    isToolkitParticipant ? { projectId: entity_meta?.project_id, toolkitId: entity_meta?.id } : {},
  );

  // a governed refusal says what it is (#7281), instead of the generic misconfiguration notice
  const governedRefusal = useMemo(
    () =>
      [...(toolkitValidationInfoList || []), ...(totalValidationInfo || [])]
        .map(parseValidationRefusal)
        .find(Boolean),
    [toolkitValidationInfoList, totalValidationInfo],
  );

  const connectionNotice = useMemo(
    () =>
      ValidationErrorHelpers.connectionNoticeOf(toolkitValidationInfoList || [], totalValidationInfo || []),
    [toolkitValidationInfoList, totalValidationInfo],
  );

  // the credentials validation rejected a login of: a saved login on one of them is not a working one (#7494)
  const authorizationErrors = useMemo(
    () =>
      ValidationErrorHelpers.authorizationErrorsOf(
        toolkitValidationInfoList || [],
        totalValidationInfo || [],
      ),
    [toolkitValidationInfoList, totalValidationInfo],
  );

  return {
    hasMisconfigurationErrors: totalValidationInfo?.length > 0 || toolkitValidationInfoList?.length > 0,
    governedRefusal,
    connectionNotice,
    authorizationErrors,
    signInOnly: connectionNotice?.requiresAuthorization === true,
  };
};
