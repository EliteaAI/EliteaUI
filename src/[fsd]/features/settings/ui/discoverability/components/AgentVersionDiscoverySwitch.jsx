import { memo } from 'react';

import { useViewMode } from '@/[fsd]/shared/lib/hooks';
import { PERMISSIONS, ViewMode } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';

import DiscoverySwitch from './DiscoverySwitch';

const AgentVersionDiscoverySwitch = memo(props => {
  const { projectId, applicationId, versionId } = props;

  const viewMode = useViewMode();
  const { checkPermission } = useCheckPermission();

  const isAgentOfSelectedProject = viewMode === ViewMode.Owner;

  if (!isAgentOfSelectedProject) return null;

  return (
    <DiscoverySwitch
      projectId={projectId}
      applicationId={applicationId}
      versionId={versionId}
      disabled={!checkPermission(PERMISSIONS.versions.update)}
    />
  );
});

AgentVersionDiscoverySwitch.displayName = 'AgentVersionDiscoverySwitch';

export default AgentVersionDiscoverySwitch;
