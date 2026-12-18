import { useMemo } from 'react';

import { useApplicationDetailsQuery } from '@/api/applications';
import useValidateApplicationVersion from '@/hooks/application/useValidateApplicationVersion';

/**
 * Validation of an agent or pipeline that is not attached yet (a suggestion). It would be attached with the
 * version its details show, so that version is validated, and the result is stored where
 * `useToolValidation` reads the errors of a sub-agent.
 *
 * @returns {object | null} the tool to pass to `useToolValidation`, or null when `applicationId` is empty
 */
export const useSuggestedApplicationValidation = ({ projectId, applicationId, entityType, item } = {}) => {
  const { data: details } = useApplicationDetailsQuery(
    { projectId, applicationId },
    { skip: !projectId || !applicationId },
  );
  const versionId = details?.version_details?.id;

  useValidateApplicationVersion({ projectId, applicationId, versionId, forceSkip: !applicationId });

  return useMemo(
    () =>
      applicationId
        ? {
            ...item,
            type: 'application',
            agent_type: entityType === 'pipeline' ? 'pipeline' : 'agent',
            id: null,
            settings: { application_id: applicationId, application_version_id: versionId },
          }
        : null,
    [applicationId, versionId, entityType, item],
  );
};
