import { memo, useCallback } from 'react';

import {
  useSetToolkitDiscoverySwitchMutation,
  useSetVersionDiscoverySwitchMutation,
  useToolkitDiscoverySwitchQuery,
  useVersionDiscoverySwitchQuery,
} from '@/[fsd]/features/settings/api/discoveryCheckApi';
import { DiscoverabilityConstants } from '@/[fsd]/features/settings/lib/constants';
import { useToast } from '@/[fsd]/shared/lib/hooks';
import { Switch } from '@/[fsd]/shared/ui';

const {
  DISCOVERY_SWITCH_ERROR,
  DISCOVERY_SWITCH_FROZEN_TOOLTIP,
  DISCOVERY_SWITCH_LABEL,
  DISCOVERY_SWITCH_TOOLKIT_TOOLTIP,
  DISCOVERY_SWITCH_VERSION_TOOLTIP,
} = DiscoverabilityConstants;

const EDITOR_SLOT_PROPS = {
  switch: { 'data-testid': 'discovery-switch' },
  formControlLabel: { sx: { marginLeft: 0 } },
};

const DiscoverySwitch = memo(props => {
  const { projectId, toolkitId, applicationId, versionId, listedState, disabled = false } = props;

  const { toastError } = useToast();
  const isToolkit = Boolean(toolkitId);
  const isListed = listedState !== undefined;
  const { currentData: toolkitState } = useToolkitDiscoverySwitchQuery(
    { projectId, toolkitId },
    { skip: isListed || !projectId || !isToolkit, refetchOnMountOrArgChange: true },
  );
  const { currentData: versionState } = useVersionDiscoverySwitchQuery(
    { projectId, applicationId, versionId },
    {
      skip: isListed || !projectId || isToolkit || !applicationId || !versionId,
      refetchOnMountOrArgChange: true,
    },
  );
  const [setToolkitSwitch, { isLoading: isSavingToolkit }] = useSetToolkitDiscoverySwitchMutation();
  const [setVersionSwitch, { isLoading: isSavingVersion }] = useSetVersionDiscoverySwitchMutation();

  const editedState = isToolkit ? toolkitState : versionState;
  const switchState = isListed ? listedState : editedState;

  const saveSwitch = useCallback(
    async isOn => {
      const request = isToolkit
        ? setToolkitSwitch({ projectId, toolkitId, off: !isOn })
        : setVersionSwitch({ projectId, applicationId, versionId, off: !isOn });
      try {
        await request.unwrap();
      } catch (error) {
        toastError(error?.data?.error || DISCOVERY_SWITCH_ERROR);
      }
    },
    [
      isToolkit,
      setToolkitSwitch,
      setVersionSwitch,
      projectId,
      toolkitId,
      applicationId,
      versionId,
      toastError,
    ],
  );

  if (!switchState) return null;

  const isFrozen = switchState.frozen === true;
  const activeTooltip = isToolkit ? DISCOVERY_SWITCH_TOOLKIT_TOOLTIP : DISCOVERY_SWITCH_VERSION_TOOLTIP;
  const switchTooltip = isFrozen ? DISCOVERY_SWITCH_FROZEN_TOOLTIP : activeTooltip;

  return (
    <Switch.BaseSwitch
      label={isListed ? undefined : DISCOVERY_SWITCH_LABEL}
      infoTooltip={isListed ? undefined : switchTooltip}
      value={switchState.discovery_off !== true}
      onChange={saveSwitch}
      disabled={disabled || isFrozen || isSavingToolkit || isSavingVersion}
      slotProps={EDITOR_SLOT_PROPS}
    />
  );
});

DiscoverySwitch.displayName = 'DiscoverySwitch';

export default DiscoverySwitch;
