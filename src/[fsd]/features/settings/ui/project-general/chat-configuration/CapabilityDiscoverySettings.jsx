import { memo, useCallback } from 'react';

import { Box, Typography } from '@mui/material';

import {
  useCapabilityDiscoverySettingsQuery,
  useSetCapabilityDiscoveryEnabledMutation,
} from '@/[fsd]/features/settings/api';
import { useCanManageProjectSettings } from '@/[fsd]/features/settings/lib/hooks';
import { projectConfigCardStyles as styles } from '@/[fsd]/features/settings/ui/project-general/chat-configuration/projectConfigCard.styles';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { AppLink, Switch } from '@/[fsd]/shared/ui';
import InfoTooltip from '@/[fsd]/shared/ui/tooltip/InfoTooltip';
import { PERMISSIONS } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';
import RouteDefinitions from '@/routes';

const CAPABILITY_DISCOVERY_TOOLTIP =
  "Lets chats use every skill in this project, not only the skills added to the chat. In chats with no agent selected, the model can also find and use this project's agents, pipelines and toolkits on its own, without adding them to the conversation.";

const CapabilityDiscoverySettings = memo(() => {
  const projectId = useSelectedProjectId();
  const { checkPermission } = useCheckPermission();
  const { canManageSettings } = useCanManageProjectSettings();
  const { toastError } = useToast();
  const { data: settings } = useCapabilityDiscoverySettingsQuery({ projectId }, { skip: !projectId });
  const [setEnabled, { isLoading: saving }] = useSetCapabilityDiscoveryEnabledMutation();
  const linkStyles = capabilityDiscoverySettingsStyles();

  const saveEnabled = useCallback(
    async enabled => {
      try {
        await setEnabled({ projectId, enabled }).unwrap();
      } catch (error) {
        toastError(error?.data?.error || 'Unable to update capability discovery in chat');
      }
    },
    [setEnabled, projectId, toastError],
  );

  if (!settings) return null;

  const isAvailable = settings.available === true;
  const isEnabled = isAvailable && settings.enabled !== false;
  const disabled =
    !isAvailable || !checkPermission(PERMISSIONS.configuration.update) || !canManageSettings || saving;

  return (
    <Box
      sx={styles.card}
      data-testid="capability-discovery-settings-card"
    >
      <Box sx={styles.text}>
        <Box sx={styles.titleGroup}>
          <Typography
            variant="headingSmall"
            color="text.secondary"
          >
            Capability discovery in chat
          </Typography>
          <InfoTooltip
            infoTooltip={CAPABILITY_DISCOVERY_TOOLTIP}
            testId="capability-discovery-info-tooltip"
          />
        </Box>
        <Typography
          variant="bodySmall"
          sx={styles.description}
        >
          Let chats use every skill in this project, and let the model find and use its agents, pipelines and
          toolkits on its own.
        </Typography>
        {!isAvailable && (
          <Typography
            variant="bodySmall"
            color="text.secondary"
            data-testid="capability-discovery-platform-off-hint"
          >
            Turned off for the whole environment by platform administrators.
          </Typography>
        )}
        {isEnabled && (
          <AppLink
            to={`${RouteDefinitions.ProjectQuality}?tab=discoverability`}
            sx={linkStyles.link}
            data-testid="capability-discovery-rework-link"
          >
            <Typography variant="bodySmall">See which entities need rework</Typography>
          </AppLink>
        )}
      </Box>
      <Switch.BaseSwitch
        value={isEnabled}
        onChange={saveEnabled}
        disabled={disabled}
      />
    </Box>
  );
});

CapabilityDiscoverySettings.displayName = 'CapabilityDiscoverySettings';

/** @type {MuiSx} */
const capabilityDiscoverySettingsStyles = () => ({
  link: ({ palette }) => ({
    alignSelf: 'flex-start',
    color: palette.primary.main,
    textDecoration: 'underline',
  }),
});

export default CapabilityDiscoverySettings;
